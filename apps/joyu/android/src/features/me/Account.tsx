import "./Account.css";

import { useEffect, useRef } from "react";

import { joyuFirebaseReady } from "@/lib/joyuFirebase.ts";

import { logout, startLogin, useAccount } from "@app/lib/account.ts";
import { useLoginHint } from "@app/lib/navigation.ts";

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
        <Login />
      )}
    </section>
  );
}

function Login() {
  const hint = useLoginHint();
  const root = useRef<HTMLDivElement>(null);
  // 設定頁可能停在下面，要捲到看得見登入按鈕
  useEffect(() => {
    if (hint) root.current?.scrollIntoView({ block: "center" });
  }, [hint]);
  return (
    <div className="login" ref={root}>
      <p className="note">登入後，追蹤與片單會和 joyu.fyi 網站同步。</p>
      {hint && (
        <p className="login-hint" role="status">
          點這裡登入，就能{hint}
        </p>
      )}
      <button
        className={`btn ${hint ? "btn-fill" : "btn-line"}`}
        onClick={() => void startLogin()}
        type="button"
      >
        用 Google 登入
      </button>
    </div>
  );
}
