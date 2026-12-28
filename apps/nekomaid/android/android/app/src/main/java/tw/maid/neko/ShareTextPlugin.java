package tw.maid.neko;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 跟其他 App 互相分享文字：接收 Pixiv、瀏覽器等分享來的作品網址，以及把作品連結分享出去。 */
@CapacitorPlugin(name = "ShareText")
public class ShareTextPlugin extends Plugin {

    private static final String TEXT_TYPE = "text/plain";

    /** App 還沒開（onCreate 後 Capacitor 會補送啟動用的 intent）和已經在背景，都會走到這裡 */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        // 從「最近使用的 App」重新打開時系統會再給一次舊的 intent，不能重複抓
        boolean fromHistory = (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (!Intent.ACTION_SEND.equals(intent.getAction()) || text == null || fromHistory) return;
        // 畫面重建時會再處理同一個 intent，拿掉內容就不會重複
        intent.removeExtra(Intent.EXTRA_TEXT);
        // 網頁可能還沒載入完，保留到有人監聽為止
        notifyListeners("received", new JSObject().put("text", text), true);
    }

    @PluginMethod
    public void send(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_SEND)
            .setType(TEXT_TYPE)
            .putExtra(Intent.EXTRA_SUBJECT, call.getString("title"))
            .putExtra(Intent.EXTRA_TEXT, call.getString("text"));
        getActivity().startActivity(Intent.createChooser(intent, null));
        call.resolve();
    }
}
