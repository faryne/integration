package tw.maid.neko;

import android.os.Bundle;
import android.view.KeyEvent;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // App 自己的外掛要在 super.onCreate 之前註冊
        registerPlugin(BackupFilePlugin.class);
        registerPlugin(DatabasePlugin.class);
        registerPlugin(GalleryPlugin.class);
        registerPlugin(HapticsPlugin.class);
        registerPlugin(ImageCachePlugin.class);
        registerPlugin(ShareTextPlugin.class);
        registerPlugin(VolumeKeysPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        PluginHandle handle = getBridge() == null ? null : getBridge().getPlugin("VolumeKeys");
        if (handle != null && ((VolumeKeysPlugin) handle.getInstance()).handleKeyEvent(event)) return true;
        return super.dispatchKeyEvent(event);
    }
}
