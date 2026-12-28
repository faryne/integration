package tw.maid.neko;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 清除 WebView 的 HTTP 快取（看過的圖片）；網頁本身沒有對應的 API。設定存在 localStorage，不受影響。 */
@CapacitorPlugin(name = "ImageCache")
public class ImageCachePlugin extends Plugin {

    @PluginMethod
    public void clear(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            getBridge().getWebView().clearCache(true);
            call.resolve();
        });
    }
}
