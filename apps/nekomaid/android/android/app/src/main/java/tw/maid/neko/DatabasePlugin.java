package tw.maid.neko;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * 收藏與抓圖紀錄的 SQLite。這裡只負責執行 SQL，資料表與查詢都在網頁端（src/lib/library），才能用 Vitest 測。
 * Android 8 內建的 SQLite 是 3.18，不能用 UPSERT（ON CONFLICT DO UPDATE）與 window function。
 */
@CapacitorPlugin(name = "Database")
public class DatabasePlugin extends Plugin {

    private SQLiteDatabase database;

    @Override
    public void load() {
        database = getContext().openOrCreateDatabase("library.db", Context.MODE_PRIVATE, null);
    }

    @Override
    protected void handleOnDestroy() {
        database.close();
    }

    /** 參數一律以文字綁定（rawQuery 的限制），跟數字欄位比較時 SQLite 會自動轉型 */
    @PluginMethod
    public void query(PluginCall call) {
        try {
            JSONArray args = call.getArray("args", new JSArray());
            String[] values = new String[args.length()];
            for (int i = 0; i < values.length; i++) values[i] = args.getString(i);
            JSArray rows = new JSArray();
            try (Cursor cursor = database.rawQuery(call.getString("sql"), values)) {
                while (cursor.moveToNext()) rows.put(readRow(cursor));
            }
            call.resolve(new JSObject().put("rows", rows));
        } catch (JSONException | RuntimeException error) {
            call.reject("讀取資料失敗", "FAILED", error);
        }
    }

    /** 在同一個交易裡依序執行，其中一句失敗就全部不算 */
    @PluginMethod
    public void batch(PluginCall call) {
        database.beginTransaction();
        try {
            JSONArray statements = call.getArray("statements");
            for (int i = 0; i < statements.length(); i++) {
                JSONObject statement = statements.getJSONObject(i);
                JSONArray args = statement.getJSONArray("args");
                Object[] values = new Object[args.length()];
                for (int j = 0; j < values.length; j++) values[j] = args.isNull(j) ? null : args.get(j);
                database.execSQL(statement.getString("sql"), values);
            }
            database.setTransactionSuccessful();
        } catch (JSONException | RuntimeException error) {
            call.reject("儲存資料失敗", "FAILED", error);
            return;
        } finally {
            database.endTransaction();
        }
        call.resolve();
    }

    private static JSObject readRow(Cursor cursor) {
        JSObject row = new JSObject();
        for (int i = 0; i < cursor.getColumnCount(); i++) {
            String name = cursor.getColumnName(i);
            switch (cursor.getType(i)) {
                case Cursor.FIELD_TYPE_NULL -> row.put(name, JSONObject.NULL);
                case Cursor.FIELD_TYPE_INTEGER -> row.put(name, cursor.getLong(i));
                case Cursor.FIELD_TYPE_FLOAT -> row.put(name, cursor.getDouble(i));
                default -> row.put(name, cursor.getString(i));
            }
        }
        return row;
    }
}
