package tw.maid.neko;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/**
 * WebView 的 HTTP 快取（看過的圖片）；網頁本身沒有對應的 API。設定存在 localStorage，不受影響。
 * 上限由 WebView 依系統給 App 的快取額度決定（20 到 320 MB），滿了會自己清掉舊的。
 */
@CapacitorPlugin(name = "ImageCache")
public class ImageCachePlugin extends Plugin {

    /** WebView 沒有查用量的 API，直接加總快取目錄裡的檔案 */
    @PluginMethod
    public void size(PluginCall call) {
        call.resolve(new JSObject().put("bytes", httpCacheBytes(getContext().getCacheDir(), false)));
    }

    @PluginMethod
    public void clear(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            getBridge().getWebView().clearCache(true);
            call.resolve();
        });
    }

    /** 目錄在不同版本的 WebView 不一樣，只認「HTTP Cache」這個名稱；inside 表示已經在裡面 */
    private static long httpCacheBytes(File directory, boolean inside) {
        File[] files = directory.listFiles();
        if (files == null) return 0;
        long bytes = 0;
        for (File file : files) {
            if (file.isDirectory()) bytes += httpCacheBytes(file, inside || file.getName().equals("HTTP Cache"));
            else if (inside) bytes += file.length();
        }
        return bytes;
    }
}
