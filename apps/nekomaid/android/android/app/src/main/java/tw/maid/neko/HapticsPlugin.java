package tw.maid.neko;

import android.view.HapticFeedbackConstants;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 長按時的輕震；用系統的觸覺回饋，會跟著手機的設定，也不需要震動權限 */
@CapacitorPlugin(name = "Haptics")
public class HapticsPlugin extends Plugin {

    @PluginMethod
    public void longPress(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            getBridge().getWebView().performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
            call.resolve();
        });
    }
}
