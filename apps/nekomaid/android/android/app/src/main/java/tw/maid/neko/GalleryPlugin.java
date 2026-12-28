package tw.maid.neko;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import androidx.annotation.RequiresApi;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 下載圖片或動圖並存到相簿。由原生端下載：網頁的 fetch 會被圖片網域的 CORS 擋住，大檔也不用先塞進記憶體。 */
@CapacitorPlugin(
    name = "Gallery",
    // 只有 Android 9 以前寫入相簿要權限，之後的版本不用問
    permissions = @Permission(alias = GalleryPlugin.STORAGE, strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
)
public class GalleryPlugin extends Plugin {

    static final String STORAGE = "storage";
    private static final String ALBUM = "難以名狀的抓圖器";
    private static final int TIMEOUT_MS = 30_000;

    // 下載可能很久，不佔用 Capacitor 處理其他外掛的執行緒
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void save(PluginCall call) {
        boolean needsPermission = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q;
        if (needsPermission && getPermissionState(STORAGE) != PermissionState.GRANTED) {
            requestPermissionForAlias(STORAGE, call, "afterPermission");
            return;
        }
        executor.execute(() -> download(call));
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState(STORAGE) == PermissionState.GRANTED) executor.execute(() -> download(call));
        else call.reject("沒有存檔權限", "DENIED");
    }

    private void download(PluginCall call) {
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType");
        try {
            HttpURLConnection connection = (HttpURLConnection) new URL(call.getString("url")).openConnection();
            connection.setConnectTimeout(TIMEOUT_MS);
            connection.setReadTimeout(TIMEOUT_MS);
            try {
                int status = connection.getResponseCode();
                if (status != HttpURLConnection.HTTP_OK) {
                    // 網頁靠 HTTP_403 判斷簽名網址過期，換新網址再試
                    call.reject("下載失敗", "HTTP_" + status);
                    return;
                }
                try (InputStream input = connection.getInputStream()) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) saveToMediaStore(input, fileName, mimeType);
                    else saveToFile(input, fileName, mimeType);
                }
            } finally {
                connection.disconnect();
            }
            call.resolve();
        } catch (IOException | RuntimeException error) {
            call.reject("存檔失敗", "FAILED", error);
        }
    }

    @RequiresApi(Build.VERSION_CODES.Q)
    private void saveToMediaStore(InputStream input, String fileName, String mimeType) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        Uri collection = isVideo(mimeType)
            ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
            : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, publicDirectory(mimeType) + "/" + ALBUM);
        // 寫完才讓其他 App 看到，相簿不會出現存到一半的檔案
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(collection, values);
        if (uri == null) throw new IOException("MediaStore insert failed");
        try {
            try (OutputStream output = resolver.openOutputStream(uri)) {
                copy(input, output);
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
        } catch (IOException | RuntimeException error) {
            resolver.delete(uri, null, null);
            throw error;
        }
    }

    /** Android 9 以前：直接寫檔，再通知相簿掃描 */
    private void saveToFile(InputStream input, String fileName, String mimeType) throws IOException {
        File directory = new File(Environment.getExternalStoragePublicDirectory(publicDirectory(mimeType)), ALBUM);
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("mkdirs failed");
        File file = new File(directory, fileName);
        try (OutputStream output = new FileOutputStream(file)) {
            copy(input, output);
        } catch (IOException error) {
            file.delete();
            throw error;
        }
        MediaScannerConnection.scanFile(getContext(), new String[] { file.getPath() }, new String[] { mimeType }, null);
    }

    private static boolean isVideo(String mimeType) {
        return mimeType.startsWith("video/");
    }

    private static String publicDirectory(String mimeType) {
        return isVideo(mimeType) ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES;
    }

    private static void copy(InputStream input, OutputStream output) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        int length;
        while ((length = input.read(buffer)) != -1) output.write(buffer, 0, length);
    }
}
