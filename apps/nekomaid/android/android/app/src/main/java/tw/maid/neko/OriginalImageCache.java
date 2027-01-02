package tw.maid.neko;

import java.io.File;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Comparator;

/**
 * 看過的原圖，一張一個檔案；滿了從最久沒看的開始刪。最後看的時間記在檔案的修改時間。
 * 不依賴 Android 的類別，可以直接跑單元測試。
 */
class OriginalImageCache {

    private static final String PARTIAL_SUFFIX = ".part";

    private final File directory;
    private long limit;
    /** 下載中的檔案全部存完會佔的量，跟已存好的一起算在上限內 */
    private long reserved;
    /** 清除，或上限改小到放不下下載中的檔案時加一；之前開始的下載就不再存 */
    private int generation;

    OriginalImageCache(File directory, long limit) {
        this.directory = directory;
        this.limit = limit;
        // 上次下載到一半就關掉 App 留下的檔案
        for (File file : files()) if (isPartial(file)) file.delete();
    }

    /** 原圖網址的簽名每次都不同，所以只用網域和路徑辨識同一張圖 */
    static String keyOf(String host, String path) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest((host + path).getBytes(StandardCharsets.UTF_8));
            StringBuilder key = new StringBuilder();
            for (byte value : hash) key.append(String.format("%02x", value));
            return key.toString();
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    /** 找不到時回 null；找到就算剛看過 */
    synchronized File find(String key) {
        File file = new File(directory, key);
        if (!file.isFile()) return null;
        file.setLastModified(System.currentTimeMillis());
        return file;
    }

    /**
     * 邊讀邊存：回傳的串流讀完 length 個位元組才會存進快取，中途關閉就丟掉。
     * 不知道長度、放不進上限，或存檔失敗（例如空間不足）時只是不存，不影響讀取。
     */
    synchronized InputStream store(String key, InputStream source, long length) {
        if (length <= 0 || reserved + length > limit) return source;
        File partial;
        OutputStream output;
        try {
            directory.mkdirs();
            partial = File.createTempFile("image", PARTIAL_SUFFIX, directory);
            output = new FileOutputStream(partial);
        } catch (IOException error) {
            return source;
        }
        reserved += length;
        trim();
        return new StoringStream(source, length, partial, output, key);
    }

    synchronized long size() {
        long bytes = 0;
        for (File file : files()) if (!isPartial(file)) bytes += file.length();
        return bytes;
    }

    synchronized long limit() {
        return limit;
    }

    /** 改小時馬上刪到剩下的量 */
    synchronized void setLimit(long limit) {
        this.limit = limit;
        if (reserved > limit) generation++;
        trim();
    }

    /** 下載中的不存了，檔案由各自的串流刪掉 */
    synchronized void clear() {
        generation++;
        for (File file : files()) if (!isPartial(file)) file.delete();
    }

    private synchronized boolean isCurrent(int started) {
        return started == generation;
    }

    /** 下載結束：沒有讀完，或開始之後清除過，就丟掉 */
    private synchronized void finish(File partial, String key, long length, int started, boolean complete) {
        reserved -= length;
        if (complete && started == generation) {
            partial.setLastModified(System.currentTimeMillis());
            if (partial.renameTo(new File(directory, key))) return;
        }
        partial.delete();
    }

    private void trim() {
        long bytes = size() + reserved;
        if (bytes <= limit) return;
        File[] files = files();
        // 先記下時間再排序，排序途中時間變了會出錯
        long[] usedAt = new long[files.length];
        Integer[] order = new Integer[files.length];
        for (int i = 0; i < files.length; i++) {
            usedAt[i] = files[i].lastModified();
            order[i] = i;
        }
        Arrays.sort(order, Comparator.comparingLong((i) -> usedAt[i]));
        for (int i : order) {
            if (bytes <= limit) return;
            if (isPartial(files[i])) continue;
            long length = files[i].length();
            if (files[i].delete()) bytes -= length;
        }
    }

    private File[] files() {
        File[] files = directory.listFiles();
        return files == null ? new File[0] : files;
    }

    private static boolean isPartial(File file) {
        return file.getName().endsWith(PARTIAL_SUFFIX);
    }

    private class StoringStream extends FilterInputStream {

        private final long length;
        private final File partial;
        private final String key;
        private final int started = generation;
        /** 存完或放棄之後是 null */
        private OutputStream output;
        private long stored;

        StoringStream(InputStream source, long length, File partial, OutputStream output, String key) {
            super(source);
            this.length = length;
            this.partial = partial;
            this.output = output;
            this.key = key;
        }

        @Override
        public int read() throws IOException {
            byte[] single = new byte[1];
            return read(single, 0, 1) == -1 ? -1 : single[0] & 0xff;
        }

        @Override
        public int read(byte[] buffer, int offset, int count) throws IOException {
            int read = super.read(buffer, offset, count);
            if (read > 0) write(buffer, offset, read);
            return read;
        }

        /** 跳過的部分也要存，所以改成讀掉 */
        @Override
        public long skip(long count) throws IOException {
            int read = read(new byte[(int) Math.min(Math.max(count, 0), 64 * 1024)]);
            return Math.max(read, 0);
        }

        @Override
        public boolean markSupported() {
            return false;
        }

        @Override
        public void close() throws IOException {
            finish(false);
            super.close();
        }

        private void write(byte[] buffer, int offset, int count) {
            if (output == null) return;
            if (stored + count > length || !isCurrent(started)) {
                finish(false);
                return;
            }
            try {
                output.write(buffer, offset, count);
                stored += count;
                // WebView 不一定會讀到 -1，所以用長度判斷讀完了
                if (stored == length) finish(true);
            } catch (IOException error) {
                finish(false);
            }
        }

        private void finish(boolean complete) {
            if (output == null) return;
            try {
                output.close();
            } catch (IOException error) {
                complete = false;
            }
            output = null;
            OriginalImageCache.this.finish(partial, key, length, started, complete);
        }
    }
}
