import {
  downloadUpdate,
  openReleasesPage,
  useUpdate,
} from "@app/lib/update.ts";

/** 設定最下面的版本：有新版本時可以直接下載，也能看每一版的更新內容 */
export function Version() {
  const { update } = useUpdate();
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
