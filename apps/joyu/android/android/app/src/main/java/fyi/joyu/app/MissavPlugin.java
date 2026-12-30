package fyi.joyu.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 開啟 MissAV 的影片頁。對方禁止嵌進別的網頁（X-Frame-Options），
 * 所以用 Custom Tabs 從下方滑出一頁瀏覽器；手機的瀏覽器不支援時改用一般方式開啟。
 */
@CapacitorPlugin(name = "Missav")
public class MissavPlugin extends Plugin {

    /** 一開始佔畫面的比例，使用者可以再往上拉到全螢幕 */
    private static final double INITIAL_HEIGHT = 0.62;
    private static final int CORNER_RADIUS_DP = 16;

    private ActivityResultLauncher<Intent> launcher;

    @Override
    public void load() {
        // 半高的 Custom Tab 一定要用 startActivityForResult 開，否則會變全螢幕；不需要回傳的結果
        launcher = getActivity().registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {}
        );
    }

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (url == null) {
            call.reject("缺少網址");
            return;
        }
        Uri uri = Uri.parse(url);
        String browser = CustomTabsClient.getPackageName(getContext(), null);
        boolean sheet = Boolean.TRUE.equals(call.getBoolean("sheet", true)) && browser != null;
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            try {
                if (sheet) launcher.launch(sheetIntent(uri, browser, dark));
                else getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri));
                call.resolve();
            } catch (ActivityNotFoundException e) {
                call.reject("沒有可以開啟的瀏覽器", e);
            }
        });
    }

    private Intent sheetIntent(Uri uri, String browser, boolean dark) {
        int height = (int) (getActivity().getWindow().getDecorView().getHeight() * INITIAL_HEIGHT);
        CustomTabsIntent tab = new CustomTabsIntent.Builder()
            .setInitialActivityHeightPx(height, CustomTabsIntent.ACTIVITY_HEIGHT_ADJUSTABLE)
            .setToolbarCornerRadiusDp(CORNER_RADIUS_DP)
            .setColorScheme(dark ? CustomTabsIntent.COLOR_SCHEME_DARK : CustomTabsIntent.COLOR_SCHEME_LIGHT)
            .build();
        return tab.intent.setPackage(browser).setData(uri);
    }
}
