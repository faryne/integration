package tw.maid.neko;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * 原圖的快取與容量設定。原圖的簽名網址會一直換，WebView 會當成不同的圖重新下載，所以由 App 自己存。
 * 縮圖網址固定，仍由 WebView 的快取處理；動圖要能拖曳播放進度，這裡不處理。
 */
@CapacitorPlugin(name = "ImageCache")
public class ImageCachePlugin extends Plugin {

    private static final String LIMIT = "limit";
    private static final long DEFAULT_LIMIT = 1024L * 1024 * 1024;
    private static final int TIMEOUT_MS = 30_000;

    /** 本站的圖片網域，跟後端 service/nekomaid/nekomaid.go 的 domains、legacyDomains 一致 */
    private static final Set<String> IMAGE_HOSTS = new HashSet<>(
        Arrays.asList("pcdn1.ha2.tw", "pcdn2.ha2.tw", "cdn-pixiv.maid.tw", "cdn-pixiv.maid.im", "cdn-pixiv.lolita.tw")
    );

    private OriginalImageCache cache;

    @Override
    public void load() {
        // 放在系統認得的快取目錄：手機空間不足時系統會自己清掉
        File directory = new File(getContext().getCacheDir(), "originals");
        cache = new OriginalImageCache(directory, preferences().getLong(LIMIT, DEFAULT_LIMIT));
        getBridge().setWebViewClient(
            new BridgeWebViewClient(getBridge()) {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    WebResourceResponse response = isOriginalImage(request) ? open(request.getUrl()) : null;
                    return response != null ? response : super.shouldInterceptRequest(view, request);
                }
            }
        );
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(new JSObject().put("bytes", cache.size()).put(LIMIT, cache.limit()));
    }

    @PluginMethod
    public void setLimit(PluginCall call) {
        long limit = call.getData().optLong(LIMIT);
        if (limit <= 0) {
            call.reject("容量上限不正確");
            return;
        }
        preferences().edit().putLong(LIMIT, limit).apply();
        cache.setLimit(limit);
        status(call);
    }

    /** 連 WebView 存的縮圖一起清 */
    @PluginMethod
    public void clear(PluginCall call) {
        cache.clear();
        getBridge().executeOnMainThread(() -> {
            getBridge().getWebView().clearCache(true);
            call.resolve();
        });
    }

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences("image_cache", Context.MODE_PRIVATE);
    }

    /** 本站圖片網域上，只有原圖的網址帶 CloudFront 簽名 */
    private static boolean isOriginalImage(WebResourceRequest request) {
        Uri url = request.getUrl();
        String mimeType = mimeTypeOf(url);
        return (
            "GET".equals(request.getMethod()) &&
            "https".equals(url.getScheme()) &&
            url.getHost() != null &&
            IMAGE_HOSTS.contains(url.getHost()) &&
            url.getQueryParameter("Key-Pair-Id") != null &&
            mimeType != null &&
            mimeType.startsWith("image/")
        );
    }

    private static String mimeTypeOf(Uri url) {
        String name = url.getLastPathSegment();
        if (name == null) return null;
        String extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
    }

    /** 下載失敗（包含簽名過期的 403）回 null，讓 WebView 自己載入並回報錯誤 */
    private WebResourceResponse open(Uri url) {
        String key = OriginalImageCache.keyOf(url.getHost(), url.getPath());
        try {
            File file = cache.find(key);
            InputStream image = file != null ? new FileInputStream(file) : download(url, key);
            return image == null ? null : new WebResourceResponse(mimeTypeOf(url), null, image);
        } catch (IOException error) {
            return null;
        }
    }

    private InputStream download(Uri url, String key) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(url.toString()).openConnection();
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        // 不跟著轉址離開本站的圖片網域；轉址時讓 WebView 自己載入
        connection.setInstanceFollowRedirects(false);
        // 預設會自動解壓縮，就拿不到檔案長度
        connection.setRequestProperty("Accept-Encoding", "identity");
        try {
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
                connection.disconnect();
                return null;
            }
            InputStream body = new FilterInputStream(connection.getInputStream()) {
                /** 滑走時 WebView 會提早關閉，連線也要中斷，不然會在背景下載完 */
                @Override
                public void close() throws IOException {
                    connection.disconnect();
                    super.close();
                }
            };
            return cache.store(key, body, connection.getContentLengthLong());
        } catch (IOException error) {
            connection.disconnect();
            throw error;
        }
    }
}
