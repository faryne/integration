package tw.maid.neko;

import android.view.KeyEvent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 看漫畫時用音量鍵翻頁。網頁收不到音量鍵，由 MainActivity 轉交；只有網頁要求攔截時才會擋掉調音量。 */
@CapacitorPlugin(name = "VolumeKeys")
public class VolumeKeysPlugin extends Plugin {

    // 網頁從外掛執行緒寫入、主執行緒讀取
    private volatile boolean capturing = false;

    @PluginMethod
    public void setCapturing(PluginCall call) {
        capturing = Boolean.TRUE.equals(call.getBoolean("capturing"));
        call.resolve();
    }

    /** 回傳 true 表示已經處理，系統不會再調音量 */
    boolean handleKeyEvent(KeyEvent event) {
        int keyCode = event.getKeyCode();
        boolean isVolumeKey = keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_VOLUME_UP;
        if (!capturing || !isVolumeKey) return false;
        // 按住不放只翻一頁；放開的事件也要擋，否則系統仍會有反應
        if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
            notifyListeners("pressed", new JSObject().put("key", keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ? "down" : "up"));
        }
        return true;
    }
}
