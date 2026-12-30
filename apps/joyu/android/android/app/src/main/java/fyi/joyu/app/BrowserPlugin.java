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
 * 用 Custom Tabs 在 App 上面開一頁瀏覽器，手機的瀏覽器不支援時改用一般方式開啟。
 * MissAV 禁止嵌進別的網頁（X-Frame-Options），Google 不允許在 WebView 裡登入，都只能交給瀏覽器。
 */
@CapacitorPlugin(name = "Browser")
public class BrowserPlugin extends Plugin {

    /** 從下方滑出時，一開始佔畫面的比例，使用者可以再往上拉到全螢幕 */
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
        // sheet 從下方滑出、tab 蓋滿 App、external 跳到手機的瀏覽器
        String mode = browser == null ? "external" : call.getString("mode", "tab");
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            try {
                if ("external".equals(mode)) getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri));
                else launcher.launch(tabIntent(uri, browser, dark, "sheet".equals(mode)));
                call.resolve();
            } catch (ActivityNotFoundException e) {
                call.reject("沒有可以開啟的瀏覽器", e);
            }
        });
    }

    private Intent tabIntent(Uri uri, String browser, boolean dark, boolean sheet) {
        CustomTabsIntent.Builder tab = new CustomTabsIntent.Builder()
            .setColorScheme(dark ? CustomTabsIntent.COLOR_SCHEME_DARK : CustomTabsIntent.COLOR_SCHEME_LIGHT);
        if (sheet) {
            int height = (int) (getActivity().getWindow().getDecorView().getHeight() * INITIAL_HEIGHT);
            tab.setInitialActivityHeightPx(height, CustomTabsIntent.ACTIVITY_HEIGHT_ADJUSTABLE)
                .setToolbarCornerRadiusDp(CORNER_RADIUS_DP);
        }
        return tab.build().intent.setPackage(browser).setData(uri);
    }
}
