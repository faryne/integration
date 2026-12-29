package tw.maid.neko;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** 用系統的檔案畫面存或選備份檔，不需要儲存權限；使用者取消時 saved 是 false、text 不存在。 */
@CapacitorPlugin(name = "BackupFile")
public class BackupFilePlugin extends Plugin {

    // 一萬件收藏約 5 MB；選錯檔案（影片之類）時不要整個讀進記憶體
    private static final int MAX_BYTES = 50 * 1024 * 1024;

    private String pendingText;

    @PluginMethod
    public void save(PluginCall call) {
        // 打開檔案畫面時 Capacitor 會把呼叫的參數存進 savedInstanceState，內容超過 1 MB 會讓 App 閃退，所以先拿出來
        pendingText = (String) call.getData().remove("text");
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("fileName"));
        startActivityForResult(call, intent, "afterSave");
    }

    @PluginMethod
    public void open(PluginCall call) {
        // 有些檔案管理程式把 .json 當成其他格式，限制類型會選不到
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        startActivityForResult(call, intent, "afterOpen");
    }

    @ActivityCallback
    private void afterSave(PluginCall call, ActivityResult result) {
        if (call == null) return;
        String text = pendingText;
        pendingText = null;
        Uri uri = pickedFile(result);
        if (uri == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        // "wt"：覆蓋既有檔案時先清空，不然舊檔比較長會留下尾巴
        try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            output.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException error) {
            call.reject("匯出失敗", "FAILED", error);
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }

    @ActivityCallback
    private void afterOpen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = pickedFile(result);
        if (uri == null) {
            call.resolve();
            return;
        }
        try (InputStream input = getContext().getContentResolver().openInputStream(uri)) {
            call.resolve(new JSObject().put("text", readText(input)).put("name", fileName(uri)));
        } catch (IOException | RuntimeException error) {
            call.reject("無法讀取檔案", "FAILED", error);
        }
    }

    private static Uri pickedFile(ActivityResult result) {
        Intent data = result.getData();
        return result.getResultCode() == Activity.RESULT_OK && data != null ? data.getData() : null;
    }

    private String fileName(Uri uri) {
        String[] columns = { OpenableColumns.DISPLAY_NAME };
        try (Cursor cursor = getContext().getContentResolver().query(uri, columns, null, null, null)) {
            return cursor != null && cursor.moveToFirst() ? cursor.getString(0) : null;
        }
    }

    private static String readText(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[64 * 1024];
        int length;
        while ((length = input.read(buffer)) != -1) {
            output.write(buffer, 0, length);
            if (output.size() > MAX_BYTES) throw new IOException("file too large");
        }
        return new String(output.toByteArray(), StandardCharsets.UTF_8);
    }
}
