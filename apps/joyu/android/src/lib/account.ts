import { App } from "@capacitor/app";
import {
  type Auth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithCredential,
  signOut,
} from "firebase/auth";

import {
  createLoginKey,
  isLoginCallback,
  readLoginCallback,
} from "@/helpers/joyuAppLogin.ts";
import {
  joyuFirebaseApp,
  joyuFirebaseReady,
  setJoyuAuth,
} from "@/lib/joyuFirebase.ts";

import { openBrowser } from "@app/lib/browser.ts";
import { showSaveError, showSnack } from "@app/lib/snack.ts";
import { createStore } from "@app/lib/store.ts";

export interface Account {
  uid: string;
  name: string;
  email: string;
}

const LOGIN_PAGE = "https://joyu.fyi/app-login";
// 登入中的一次性私鑰。要存起來：使用者在瀏覽器登入時，系統可能會先關掉 App
const LOGIN_KEY = "joyu.loginKey";

/** undefined 是還在讀取登入狀態，null 是沒登入 */
const store = createStore<Account | null | undefined>(undefined);
export const useAccount = store.use;
export const getAccount = store.get;

let auth: Auth | undefined;

/** App 啟動時呼叫一次：讀回上次的登入，並等瀏覽器登入完跳回來 */
export async function startAccount() {
  if (joyuFirebaseReady) {
    // 不用 getAuth：它會準備 WebView 裡用不到的彈出視窗登入
    auth = initializeAuth(joyuFirebaseApp(), {
      persistence: indexedDBLocalPersistence,
    });
    setJoyuAuth(auth);
    onAuthStateChanged(auth, (user) =>
      store.set(
        user && {
          uid: user.uid,
          name: user.displayName ?? "",
          email: user.email ?? "",
        },
      ),
    );
  } else store.set(null);
  await App.addListener("appUrlOpen", ({ url }) => void finishLogin(url));
  // App 在登入時被系統關掉的話，跳回來是重新啟動，不會觸發 appUrlOpen
  const launch = await App.getLaunchUrl();
  if (launch?.url) await finishLogin(launch.url);
}

/** 在瀏覽器打開網站的登入頁；結果由 finishLogin 接手 */
export async function startLogin() {
  const { privateKey, publicKey } = await createLoginKey();
  try {
    localStorage.setItem(LOGIN_KEY, JSON.stringify(privateKey));
  } catch {
    showSaveError();
    return;
  }
  try {
    await openBrowser(`${LOGIN_PAGE}?key=${publicKey}`, "tab");
  } catch {
    showSnack("打不開登入頁，請確認手機有安裝瀏覽器");
  }
}

/** 處理登入頁跳回來的網址；私鑰只用一次，不是正在登入時收到的一律忽略 */
export async function finishLogin(url: string) {
  const privateKey = localStorage.getItem(LOGIN_KEY);
  if (!privateKey || !isLoginCallback(url)) return;
  localStorage.removeItem(LOGIN_KEY);
  try {
    const idToken = await readLoginCallback(url, JSON.parse(privateKey));
    if (!auth) throw new Error("joyu Firebase 尚未設定");
    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    showSnack("已登入，追蹤和片單都可以用了");
  } catch (e) {
    console.warn("login failed", e);
    showSnack("登入沒有完成，請再試一次");
  }
}

export async function logout() {
  if (!auth) return;
  try {
    await signOut(auth);
    showSnack("已登出");
  } catch {
    showSnack("登出失敗，請再試一次");
  }
}
