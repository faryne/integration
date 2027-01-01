import {
  downloadUpdate,
  openReleasesPage,
  useUpdate,
} from "@app/lib/update.ts";

/** 設定最下面的版本：有新版本時可以直接下載，也能看每一版的更新內容 */
export function Version() {
  const { update, isTest } = useUpdate();
  return (
    <section>
      <div className="section-head">
        <h2>版本</h2>
        <button
          className="btn-text"
          onClick={() => void openReleasesPage()}
          type="button"
        >
          版本紀錄
        </button>
      </div>
      <p className="note">
        目前是 {__APP_VERSION__}
        {update && `，有新版本 ${update.version}`}
      </p>
      {isTest && (
        <p className="note">
          這是測試版，不會提示更新。正式版是另一個
          App，要從版本紀錄下載安裝，這裡的登入和設定不會帶過去。
        </p>
      )}
      {update && (
        <div className="clear-signals">
          <button
            className="btn btn-fill"
            onClick={() => void downloadUpdate(update)}
            type="button"
          >
            下載 {update.version}
          </button>
        </div>
      )}
    </section>
  );
}
