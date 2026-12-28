package tw.maid.neko;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // App 自己的外掛要在 super.onCreate 之前註冊
        registerPlugin(GalleryPlugin.class);
        registerPlugin(ImageCachePlugin.class);
        registerPlugin(ShareTextPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
