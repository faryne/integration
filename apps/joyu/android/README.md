# joyu Android 版

用 Capacitor 包裝的手機介面，把 joyu.fyi 的女優與影片資料放在同一個 App，資料來自正式站 `https://neko.maid.tw/api`。
結構跟 `apps/nekomaid/android` 相同，只做 Android。

- `src/`：手機介面（`@app/`）。API hook、型別、helper 直接 import `static_site/src`（`@/`），不複製。
  - `features/shelf/`：DVD 片架；`features/video/`：立體外盒與作品資料；`features/sheet/`：半開／全開的抽屜；`features/swipe/`：找配菜的卡片手勢；`features/lists/`：片單分頁、整理、放進片單。
  - `features/shelf/DisplayRack.tsx` 是展示架（前三部露出封面，其餘按了才展開書背），只管畫面，影片與分批載入由呼叫端給，其他頁面要用時直接放。
  - `lib/`：設定（存在手機的 localStorage）、帳號、導覽與查詢。
- 追蹤（女優、發售商、品牌、系列、監督、標籤）與片單：存在帳號裡，跟網站共用 `/joyu/me/*`，登入後才能用。片單有想看、看過（擇一）和自己建的（可以同時放好幾個），順序與前三部由後端決定，一次載入 24 部。沒登入時按鈕是灰的，按下去由 `lib/loginGate.ts` 提示，再帶到設定的登入按鈕。
- 找配菜：登入後由後端 `/joyu/me/deck` 照口味發牌並附理由（規則在 `service/av/joyu_deck*.go`、`joyu_taste.go`）；沒登入或失敗時從近半年的片隨機挑。發牌與文案在 `static_site/src/helpers/joyuDeck.ts`，網站之後可以共用。
- 行為紀錄：`lib/signals.ts` 記下跳過、點開、播放，攢 10 筆、換一輪、離開找配菜或退到背景時整批送到 `/joyu/me/signals`；沒登入不記。暫存與送出的規則在 `static_site/src/helpers/joyuSignalQueue.ts`，網站之後可以共用。
- 下拉重新整理：`components/PullToRefresh.tsx` 取代頁面的捲動區，首頁、即將發售、搜尋結果、片單與追蹤都用它；重抓哪些資料由各頁決定（`lib/refresh.ts`）。找配菜往上滑是播放、一輪有固定的牌，所以沒有下拉。
- `android/`：原生專案。App 圖示取自 `static_site/public/joyu-icon-256.png`。
- `BrowserPlugin`：用 Custom Tabs 開瀏覽器。MissAV 的 `X-Frame-Options` 不允許嵌進網頁，Google 不允許在 WebView 裡登入，所以都交給瀏覽器。
- 登入：打開網站的 `/app-login`，登入 Google 後把加密的 ID token 用 `fyi.joyu.app://login` 交回來，App 再用它登入 joyu-firebase，之後由 Firebase SDK 自動換新 token。格式見 `static_site/src/helpers/joyuAppLogin.ts`。
- 檢查更新：`lib/update.ts` 在打開 App 時查一次（一天最多一次），有新版本就在首頁提示，設定頁也能下載。
- `.env`：API、CDN 網址與 joyu-firebase 的網頁設定（本來就公開在網站上），沒有機密。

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
簽章每次編譯都不同，安裝新的測試版之前要先移除舊的（要重新登入；追蹤與片單在帳號裡，不會不見）。

版本號只改 `package.json` 的 `version`。

測試版和正式版共用登入後跳回來的網址，兩個都裝著時手機會問要用哪一個打開，請選剛剛按登入的那個。

## 正式發佈

正式版的 applicationId 是 `fyi.joyu.app`，不上 Google Play，APK 放在 GitHub Releases。
App 的更新提示與網站的版本發布頁 `https://joyu.fyi/app` 都從 `GET /api/joyu/app/releases` 取得版本（後端快取 10 分鐘，程式在 `service/apprelease`，跟 nekomaid 共用）。

金鑰在 1.0.0 發佈前已經產生，存在 `~/joyu-android-signing`，同時寫進 repo secrets。**這個資料夾一定要另外備份**：遺失後無法再發佈更新，使用者只能移除重裝。

repo secrets 不見了要重設時，在放金鑰的電腦執行（需要 JDK 與登入過的 `gh`）：

```sh
scripts/sync-signing-key.sh
```

`scripts/signing-cert.sha256` 是已發佈 APK 的憑證指紋。腳本找不到金鑰或指紋不同時會停下來，不會產生新金鑰，也不會動 secrets；發佈的 workflow 簽完章也會再比對一次。
真的要更換金鑰時，已安裝的使用者都要移除重裝，所以沒有做成腳本：要手動產生金鑰，並在 PR 裡改掉這個指紋。
套件名稱 `fyi.joyu.app` 與同一個指紋登記在 [Android Developer Console](https://android.google.com/developerconsole/developers)（不是 Play Console）。
Google 要求證明金鑰所有權時，複製頁面上的代碼，在放金鑰的電腦執行（需要登入過的 `gh` 與 Android SDK Build-Tools），再把產生的 `joyu-ownership.apk` 上傳回 Android Developer Console：

```sh
pbpaste | scripts/create-ownership-apk.sh
```

每次發佈：

1. 改 `package.json` 的 `version`（minor 與 patch 都不能超過 99），把 `RELEASE_NOTES.md` 換成這一版的更新內容，合併到 main。
2. 在 main 上推 tag：`git tag joyu-android-v1.0.0 && git push origin joyu-android-v1.0.0`。

workflow 會在模擬器測試通過後簽章並建立 Release。
