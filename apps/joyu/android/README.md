# joyu Android 版

用 Capacitor 包裝的手機介面，把 joyu.fyi 的女優與影片資料放在同一個 App，資料來自正式站 `https://neko.maid.tw/api`。
結構跟 `apps/nekomaid/android` 相同，只做 Android。

- `src/`：手機介面（`@app/`）。API hook、型別、helper 直接 import `static_site/src`（`@/`），不複製。
  - `features/shelf/`：DVD 片架；`features/video/`：立體外盒與作品資料；`features/sheet/`：半開／全開的抽屜；`features/swipe/`：找配菜的卡片手勢。
  - `lib/`：設定、追蹤、片單（存在手機的 localStorage）、導覽與查詢。
- `android/`：原生專案。App 圖示取自 `static_site/public/joyu-icon-256.png`。
- `MissavPlugin`：用 Custom Tabs 從下方滑出 MissAV。對方的 `X-Frame-Options` 不允許嵌進網頁，所以不用 iframe。
- `.env`：API 與 CDN 網址，沒有機密。

## 還沒有的功能

- 登入：追蹤與片單只存在手機，沒有跟 joyu.fyi 的帳號同步。WebView 裡不能用網站的 Google 彈出視窗登入，要另外接原生登入。
- 依偏好推薦：找配菜目前是從近半年的片隨機挑。
- 正式簽章與發佈。

## 開發

需要 Node 24 以上、pnpm；編譯 APK 另外需要 JDK 21 與 Android SDK。

```sh
pnpm install
pnpm dev                                  # 在瀏覽器開發，/api 會代理到正式站
pnpm test
pnpm run sync                             # 編譯網頁並複製到 android/
cd android && ./gradlew assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
```

## 測試版 APK

`.github/workflows/joyu-android.yml` 每次編譯都會附上 `joyu-android-debug`。測試版的 applicationId 是 `fyi.joyu.app.debug`，
簽章每次編譯都不同，安裝新的測試版之前要先移除舊的（片單與追蹤會一起刪掉）。

版本號只改 `package.json` 的 `version`。
