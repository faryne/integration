# 難以名狀的抓圖器 Android 版

用 Capacitor 包裝的手機介面，資料來自正式站 `https://neko.maid.tw/api`。

- `src/`：手機介面（`@app/`）。API hook、型別、neko helper 直接 import `static_site/src`（`@/`），不複製。
- `android/`：原生專案。App 圖示取自 `DevelopDocuments/mascot/site-icons/masters/nekomaid-icon.png`。
- `android/app/src/main/java/`：自己寫的原生外掛。`GalleryPlugin` 存圖到相簿、`ShareTextPlugin` 接收與送出分享、`VolumeKeysPlugin` 用音量鍵翻頁、`ImageCachePlugin` 存看過的原圖（`OriginalImageCache` 管檔案與容量上限）、`HapticsPlugin` 長按時輕震、`DatabasePlugin` 執行 SQLite、`BackupFilePlugin` 存取匯出的檔案。
- `src/lib/library/`：收藏、收藏集與抓圖紀錄，存在手機的 SQLite（`library.db`）。資料表在 `schema.ts`，匯出檔的格式在 `backup.ts`；SQL 要能在 Android 8 的 SQLite 3.18 執行。
- `.env`：API 與正式站網址，沒有機密。

## 開發

需要 Node 24 以上、pnpm；編譯 APK 另外需要 JDK 21 與 Android SDK。

```sh
pnpm install
pnpm dev                                  # 在瀏覽器開發介面
pnpm test
pnpm run sync                             # 編譯網頁並複製到 android/
cd android && ./gradlew assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
```

瀏覽器開發時的 origin 是 `http://localhost:5173`，正式站的 CORS 不放行；在 `.env.local` 把 `VITE_API_BASE` 改成本機後端（例如 `http://localhost:8080`）。
App 內的 origin 是 `https://localhost`，已列在 `config/cors.go`。

## 測試版 APK

`.github/workflows/nekomaid-android.yml` 每次編譯都會附上 `nekomaid-android-debug`。測試版的 applicationId 是 `tw.maid.neko.debug`，
簽章每次編譯都不同，安裝新的測試版之前要先移除舊的。

原生外掛的測試（`android/app/src/androidTest`）在同一個 workflow 用模擬器跑；本機接上裝置後用 `./gradlew connectedDebugAndroidTest`。

版本號只改 `package.json` 的 `version`。

## 正式發佈

正式版的 applicationId 是 `tw.maid.neko`，不上 Google Play，APK 放在 GitHub Releases。
App 與網站從 `GET /api/nekomaid/app/latest` 取得最新版本（後端快取 10 分鐘）。

第一次發佈前，在自己的電腦執行一次（需要 JDK 與登入過的 `gh`）：

```sh
scripts/create-signing-key.sh
```

金鑰存在 `~/nekomaid-android-signing`，同時寫進 repo secrets。**這個資料夾一定要另外備份**：遺失後無法再發佈更新，使用者只能移除重裝，收藏也會一起刪掉。
印出來的 SHA-256 指紋要拿到 [Android Developer Console](https://developer.android.com/developer-verification/guides/android-developer-console) 登記套件名稱。

每次發佈：

1. 改 `package.json` 的 `version`（minor 與 patch 都不能超過 99），把這一版的更新內容寫進 `RELEASE_NOTES.md`，合併到 main。
2. 在 main 上推 tag：`git tag nekomaid-android-v1.0.0 && git push origin nekomaid-android-v1.0.0`。

workflow 會在模擬器測試通過後簽章並建立 Release。
