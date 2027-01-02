package tw.maid.neko;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class OriginalImageCacheTest {

    @Rule
    public final TemporaryFolder folder = new TemporaryFolder();

    private File directory;
    private OriginalImageCache cache;

    @Before
    public void setUp() {
        directory = new File(folder.getRoot(), "originals");
        cache = new OriginalImageCache(directory, 300);
    }

    @Test
    public void storesImageAfterReadingAllBytes() throws IOException {
        byte[] image = bytes(100);
        // 剛好讀完長度就好，不用讀到 -1
        try (InputStream stream = cache.store("a", new ByteArrayInputStream(image), 100)) {
            assertEquals(60, stream.read(new byte[60]));
            assertNull(cache.find("a"));
            assertEquals(40, stream.read(new byte[40]));
        }
        assertArrayEquals(image, Files.readAllBytes(cache.find("a").toPath()));
        assertEquals(100, cache.size());
    }

    @Test
    public void keepsSkippedAndSingleBytes() throws IOException {
        byte[] image = bytes(100);
        try (InputStream stream = cache.store("a", new ByteArrayInputStream(image), 100)) {
            assertEquals(image[0], (byte) stream.read());
            long skipped = stream.skip(50);
            assertEquals(50, skipped);
            while (stream.read() != -1);
        }
        assertArrayEquals(image, Files.readAllBytes(cache.find("a").toPath()));
    }

    /** 滑走時中斷，或伺服器給的比說好的少 */
    @Test
    public void dropsIncompleteImage() throws IOException {
        try (InputStream stream = cache.store("a", new ByteArrayInputStream(bytes(100)), 100)) {
            stream.read(new byte[99]);
        }
        store("b", 50, 100);
        store("c", 50, -1);
        assertNull(cache.find("a"));
        assertNull(cache.find("b"));
        assertNull(cache.find("c"));
        assertEquals(0, directory.listFiles().length);
    }

    /** 沒地方存時照樣讀得到圖 */
    @Test
    public void readsImageWhenDirectoryIsUnavailable() throws IOException {
        File blocked = folder.newFile("blocked");
        OriginalImageCache broken = new OriginalImageCache(blocked, 300);
        try (InputStream stream = broken.store("a", new ByteArrayInputStream(bytes(10)), 10)) {
            assertEquals(10, stream.read(new byte[20]));
        }
        assertNull(broken.find("a"));
    }

    @Test
    public void removesLeastRecentlyViewedFirst() throws IOException {
        storeAt("a", 1_000);
        storeAt("b", 2_000);
        storeAt("c", 3_000);
        // 剛看過 a，所以先刪 b
        assertNotNull(cache.find("a"));
        store("d", 100, 100);
        assertNull(cache.find("b"));
        assertNotNull(cache.find("a"));
        assertNotNull(cache.find("c"));
        assertNotNull(cache.find("d"));
        assertEquals(300, cache.size());
    }

    @Test
    public void trimsWhenLimitIsLowered() throws IOException {
        storeAt("a", 1_000);
        storeAt("b", 2_000);
        cache.setLimit(150);
        assertEquals(100, cache.size());
        assertNull(cache.find("a"));
        assertNotNull(cache.find("b"));
    }

    @Test
    public void keepsImagesAfterRestartButNotPartialOnes() throws IOException {
        store("a", 100, 100);
        cache.store("b", new ByteArrayInputStream(bytes(100)), 100).read(new byte[10]);
        assertEquals(2, directory.listFiles().length);
        OriginalImageCache restarted = new OriginalImageCache(directory, 300);
        assertEquals(1, directory.listFiles().length);
        assertNotNull(restarted.find("a"));
        restarted.clear();
        assertEquals(0, restarted.size());
    }

    /** 清除前開始的下載，清除後不能再存進來 */
    @Test
    public void clearDropsDownloadsInProgress() throws IOException {
        byte[] image = bytes(100);
        try (InputStream stream = cache.store("a", new ByteArrayInputStream(image), 100)) {
            stream.read(new byte[50]);
            cache.clear();
            assertEquals(50, stream.read(new byte[50]));
        }
        assertNull(cache.find("a"));
        assertEquals(0, directory.listFiles().length);
        store("a", 100, 100);
        assertNotNull(cache.find("a"));
    }

    /** 下載中的也算在上限內；放不下的照樣讀得到，只是不存 */
    @Test
    public void downloadsInProgressCountTowardLimit() throws IOException {
        storeAt("old", 1_000);
        InputStream first = cache.store("a", new ByteArrayInputStream(bytes(200)), 200);
        InputStream second = cache.store("b", new ByteArrayInputStream(bytes(100)), 100);
        assertNull(cache.find("old"));
        InputStream third = cache.store("c", new ByteArrayInputStream(bytes(100)), 100);
        InputStream unknown = cache.store("d", new ByteArrayInputStream(bytes(100)), -1);
        assertEquals(2, directory.listFiles().length);
        assertEquals(100, third.read(new byte[100]));
        assertEquals(100, unknown.read(new byte[100]));
        second.close();
        // 改小到放不下時放棄下載中的
        first.read(new byte[50]);
        cache.setLimit(150);
        assertEquals(150, first.read(new byte[150]));
        assertEquals(0, directory.listFiles().length);
        // 釋放的額度可以再用
        store("e", 150, 150);
        assertEquals(150, cache.size());
    }

    @Test
    public void keyDependsOnHostAndPath() {
        assertEquals(OriginalImageCache.keyOf("a.tw", "/1.jpg"), OriginalImageCache.keyOf("a.tw", "/1.jpg"));
        assertNotEquals(OriginalImageCache.keyOf("a.tw", "/1.jpg"), OriginalImageCache.keyOf("a.tw", "/2.jpg"));
        assertNotEquals(OriginalImageCache.keyOf("a.tw", "/1.jpg"), OriginalImageCache.keyOf("b.tw", "/1.jpg"));
    }

    private void storeAt(String key, long time) throws IOException {
        store(key, 100, 100);
        new File(directory, key).setLastModified(time);
    }

    private void store(String key, int size, long length) throws IOException {
        try (InputStream stream = cache.store(key, new ByteArrayInputStream(bytes(size)), length)) {
            byte[] buffer = new byte[30];
            while (stream.read(buffer) != -1);
        }
    }

    private static byte[] bytes(int size) {
        byte[] bytes = new byte[size];
        for (int i = 0; i < size; i++) bytes[i] = (byte) (i * 7);
        return bytes;
    }
}
