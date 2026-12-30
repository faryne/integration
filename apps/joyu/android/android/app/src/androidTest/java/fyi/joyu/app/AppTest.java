package fyi.joyu.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;

import android.os.SystemClock;
import android.util.Log;
import android.webkit.WebView;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;

/** 只有在 Android 上才測得到的部分：App 內的網頁連得到正式站 API、MissAV 外掛打得開瀏覽器（需要網路） */
@RunWith(AndroidJUnit4.class)
public class AppTest {

    private static final String TAG = "JoyuTest";
    private static final long TIMEOUT_MS = 60_000;

    @Test
    public void loadsVideosAfterAgeConfirmation() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            confirmAge(scenario);
            waitFor(scenario, "document.querySelectorAll('.rack .disc').length > 0", "true");
            // 圖床與 CDN 不是我們能控制的，只留紀錄
            SystemClock.sleep(5_000);
            Log.i(TAG, "covers loaded: " + evaluate(scenario, "document.querySelectorAll('.cover img.ready').length"));
            Log.i(TAG, "topics loaded: " + evaluate(scenario, "document.body.innerText.includes('女優主題')"));
        }
    }

    @Test
    public void opensMissavInBrowserSheet() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            confirmAge(scenario);
            // 只測外掛，不連到對方網站
            evaluate(
                scenario,
                "Capacitor.nativePromise('Missav', 'open', { url: 'https://example.com', sheet: true, dark: false })" +
                ".then(() => { window.opened = 'yes' }, (e) => { window.opened = String(e) })"
            );
            waitFor(scenario, "window.opened", "\"yes\"");
            SystemClock.sleep(3_000);
            Lifecycle.State state = scenario.getState();
            // STARTED 代表只蓋住一部分，CREATED 代表整個蓋住（瀏覽器不支援半高，或第一次使用的歡迎頁）
            Log.i(TAG, "state behind browser: " + state);
            assertNotEquals(Lifecycle.State.RESUMED, state);
        }
    }

    /** 第一次打開要先按年齡確認；另一個測試可能已經按過 */
    private void confirmAge(ActivityScenario<MainActivity> scenario) throws Exception {
        waitFor(scenario, "Boolean(document.querySelector('.age-gate, nav'))", "true");
        evaluate(scenario, "document.querySelector('.age-gate .btn-fill')?.click()");
        waitFor(scenario, "Boolean(document.querySelector('nav'))", "true");
    }

    private void waitFor(ActivityScenario<MainActivity> scenario, String script, String expected) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + TIMEOUT_MS;
        String value = null;
        while (SystemClock.elapsedRealtime() < deadline) {
            value = evaluate(scenario, script);
            if (expected.equals(value)) return;
            SystemClock.sleep(300);
        }
        assertEquals(script, expected, value);
    }

    private String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(activity -> {
            WebView webView = activity.getBridge().getWebView();
            webView.evaluateJavascript(script, value -> {
                result.set(value);
                latch.countDown();
            });
        });
        latch.await(10, TimeUnit.SECONDS);
        return result.get();
    }
}
