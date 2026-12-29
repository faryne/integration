package tw.maid.neko;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.view.KeyEvent;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;

/** 原生外掛只能在 Android 上測：分享進來、存到相簿、音量鍵、圖片快取、SQLite（需要網路；模擬器要 Android 10 以上） */
@RunWith(AndroidJUnit4.class)
public class NativePluginsTest {

    private static final long TIMEOUT_MS = 60_000;
    private static final String IMAGE_URL = "https://neko.maid.tw/faryne-logo-256.png";

    private final Context context = ApplicationProvider.getApplicationContext();

    @Test
    public void sharedTextOpensRetrievePage() throws Exception {
        // 用畫師頁網址：會切到抓圖分頁並提示，但不會真的在正式站抓圖
        Intent intent = new Intent(context, MainActivity.class)
            .setAction(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_TEXT, "畫師 https://www.pixiv.net/users/1");
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(intent)) {
            waitFor(scenario, "location.pathname", "\"/retrieve\"");
            waitFor(scenario, "document.body.innerText.includes('這是畫師頁')", "true");
        }
    }

    @Test
    public void savesImageToGallery() throws Exception {
        String name = "nekomaid_test_" + System.currentTimeMillis() + ".png";
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            waitFor(scenario, "Boolean(window.Capacitor && document.querySelector('nav'))", "true");
            save(scenario, IMAGE_URL, name);
            waitFor(scenario, "window.saveResult", "\"saved\"");
            // 簽名網址過期時 CDN 回 403，網頁靠這個代碼換新網址
            save(scenario, "https://pcdn1.ha2.tw/", "expired.png");
            waitFor(scenario, "window.saveResult", "\"HTTP_403\"");
        }
        Uri images = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        String[] columns = { MediaStore.MediaColumns.RELATIVE_PATH, MediaStore.MediaColumns.SIZE };
        String where = MediaStore.MediaColumns.DISPLAY_NAME + " = ?";
        try (Cursor cursor = context.getContentResolver().query(images, columns, where, new String[] { name }, null)) {
            assertTrue(cursor.moveToFirst());
            assertEquals("Pictures/難以名狀的抓圖器/", cursor.getString(0));
            assertTrue(cursor.getLong(1) > 0);
        }
    }

    @Test
    public void volumeKeysAreCapturedOnlyWhenRequested() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            waitFor(scenario, "Boolean(window.Capacitor && document.querySelector('nav'))", "true");
            evaluate(
                scenario,
                "window.pressed = []; Capacitor.nativeCallback('VolumeKeys', 'addListener', { eventName: 'pressed' }, (e) => pressed.push(e.key));" +
                "Capacitor.nativePromise('VolumeKeys', 'setCapturing', { capturing: true }).then(() => { window.capturing = true })"
            );
            waitFor(scenario, "window.capturing", "true");
            pressVolume(KeyEvent.KEYCODE_VOLUME_DOWN);
            pressVolume(KeyEvent.KEYCODE_VOLUME_UP);
            waitFor(scenario, "pressed.join()", "\"down,up\"");
            evaluate(
                scenario,
                "Capacitor.nativePromise('VolumeKeys', 'setCapturing', { capturing: false }).then(() => { window.capturing = false })"
            );
            waitFor(scenario, "window.capturing", "false");
            pressVolume(KeyEvent.KEYCODE_VOLUME_DOWN);
            SystemClock.sleep(500);
            assertEquals("\"down,up\"", evaluate(scenario, "pressed.join()"));
        }
    }

    @Test
    public void imageCacheSizeFollowsLoadedImages() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            waitFor(scenario, "Boolean(window.Capacitor && document.querySelector('nav'))", "true");
            // 離開探索頁，清除後才不會又有縮圖進來
            evaluate(scenario, "document.querySelector('nav a[href=\"/settings\"]').click()");
            waitFor(scenario, "location.pathname", "\"/settings\"");
            evaluate(scenario, "new Image().src = '" + IMAGE_URL + "?' + Date.now()");
            // 快取在背景寫檔，等到量得到為止
            waitForCacheSize(scenario, "> 50000");
            evaluate(scenario, "Capacitor.nativePromise('ImageCache', 'clear', {})");
            waitForCacheSize(scenario, "< 50000");
        }
    }

    /** 資料表、寫入失敗時整批還原、畫面讀得到；測完刪掉測試資料 */
    @Test
    public void favoritesAreStoredInDatabase() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            waitFor(scenario, "Boolean(window.Capacitor && document.querySelector('nav'))", "true");
            // 第一次查詢時建立資料表
            evaluate(scenario, "document.querySelector('nav a[href=\"/favorites\"]').click()");
            waitFor(scenario, "document.body.innerText.includes('還沒有收藏')", "true");
            evaluate(
                scenario,
                "window.sql = (method, options) => Capacitor.nativePromise('Database', method, options);" +
                "window.insert = (id, title) => ({ sql: 'INSERT INTO favorites VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'," +
                " args: ['test', '1', id, title, 'a', null, 700, 1000, 1, 0, 0, 1798505271000, 1798505271000, null] });" +
                "sql('batch', { statements: [insert('1', '測試')] })" +
                ".then(() => sql('batch', { statements: [insert('2', '還原'), insert('1', '重複')] }))" +
                ".catch(({ code }) => { window.failure = code })" +
                ".then(() => sql('query', { sql: 'SELECT title, thumb, added_at FROM favorites WHERE site = ? LIMIT ?', args: ['test', 5] }))" +
                ".then(({ rows }) => { window.rows = JSON.stringify(rows).replaceAll('\"', '') })"
            );
            waitFor(scenario, "window.rows", "\"[{title:測試,thumb:null,added_at:1798505271000}]\"");
            assertEquals("\"FAILED\"", evaluate(scenario, "window.failure"));
        }
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            waitFor(scenario, "Boolean(window.Capacitor && document.querySelector('nav'))", "true");
            evaluate(scenario, "document.querySelector('nav a[href=\"/favorites\"]').click()");
            waitFor(scenario, "document.querySelectorAll('a[href=\"/test/1/1\"]').length", "1");
            evaluate(
                scenario,
                "Capacitor.nativePromise('Database', 'batch', { statements: [{ sql: 'DELETE FROM favorites WHERE site = ?', args: ['test'] }] })" +
                ".then(() => { window.cleaned = true })"
            );
            waitFor(scenario, "window.cleaned", "true");
        }
    }

    private static void waitForCacheSize(ActivityScenario<MainActivity> scenario, String condition) throws Exception {
        waitFor(
            scenario,
            "Capacitor.nativePromise('ImageCache', 'size', {}).then(({ bytes }) => { window.cacheBytes = bytes }); window.cacheBytes " + condition,
            "true"
        );
    }

    private static void pressVolume(int keyCode) {
        InstrumentationRegistry.getInstrumentation().sendKeyDownUpSync(keyCode);
    }

    private static void save(ActivityScenario<MainActivity> scenario, String url, String name) throws Exception {
        evaluate(
            scenario,
            "window.saveResult = null; Capacitor.nativePromise('Gallery', 'save', { url: '" +
            url +
            "', fileName: '" +
            name +
            "', mimeType: 'image/png' }).then(() => { window.saveResult = 'saved' }, (e) => { window.saveResult = e.code })"
        );
    }

    private static void waitFor(ActivityScenario<MainActivity> scenario, String script, String expected) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + TIMEOUT_MS;
        String actual;
        do {
            actual = evaluate(scenario, script);
            if (expected.equals(actual)) return;
            SystemClock.sleep(250);
        } while (SystemClock.elapsedRealtime() < deadline);
        assertEquals(script, expected, actual);
    }

    private static String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity((activity) -> {
            WebView webView = activity.getBridge().getWebView();
            webView.evaluateJavascript(script, (value) -> {
                result.set(value);
                latch.countDown();
            });
        });
        latch.await(10, TimeUnit.SECONDS);
        return result.get();
    }
}
