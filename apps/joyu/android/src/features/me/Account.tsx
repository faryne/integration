import { joyuFirebaseReady } from "@/lib/joyuFirebase.ts";

import { logout, startLogin, useAccount } from "@app/lib/account.ts";

/** 設定裡的帳號：跟 joyu.fyi 網站同一個 Google 帳號 */
export function Account() {
  const account = useAccount();
  if (!joyuFirebaseReady || account === undefined) return null;
  return (
    <section>
      <div className="section-head">
        <h2>帳號</h2>
      </div>
      {account ? (
        <div className="account">
          <span>
            <b className="ellipsis">{account.name || "已登入"}</b>
            <span className="note ellipsis">{account.email}</span>
          </span>
          <button
            className="btn btn-line"
            onClick={() => void logout()}
            type="button"
          >
            登出
          </button>
        </div>
      ) : (
        <button
          className="btn btn-fill"
          onClick={() => void startLogin()}
          type="button"
        >
          用 Google 登入
        </button>
      )}
    </section>
  );
}
