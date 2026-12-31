import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  type Auth,
} from "firebase/auth";

// joyu.fyi 的 Firebase（joyu-firebase 專案，Google＋匿名登入），跟主站的 lib/firebase.ts 完全分開：
// 用具名的 Firebase app，登入狀態、token 都不會跟主站混在一起。後端只收這個專案簽發的 ID token（middleware/joyuauth）

const config = {
  apiKey: import.meta.env.VITE_JOYU_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_JOYU_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_JOYU_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_JOYU_FIREBASE_APP_ID,
};

export const joyuFirebaseReady = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);

let app: FirebaseApp | null = null;
let appLoginAuth: Auth | null = null;
let auth: Auth | null = null;
let ready: Promise<void> | null = null;

/** 具名的 Firebase app；Android 版也用這個，自己決定登入狀態存在哪裡 */
export function joyuFirebaseApp() {
  app ??= initializeApp(config, "joyu");
  return app;
}

/**
 * Android 版啟動時交進來，讓 joyuApi 用同一個登入狀態。
 * 不交的話 getJoyuAuth 會把登入狀態改存到 localStorage，App 下次啟動就讀不到
 */
export function setJoyuAuth(appAuth: Auth) {
  auth = appAuth;
  ready = Promise.resolve();
}

/** joyu 的 Firebase Auth；設定不齊時回 null（登入相關的 UI 不顯示） */
export function getJoyuAuth() {
  if (!joyuFirebaseReady) return null;
  if (!auth) {
    auth = getAuth(joyuFirebaseApp());
    ready = setPersistence(auth, browserLocalPersistence);
  }
  return { auth, ready: ready! };
}

export function joyuGoogleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

/**
 * 給 Android 版用的 Google 登入（/app-login）：只拿 Google 的 ID token，不影響網站自己的登入狀態，
 * 所以另開一個只存在記憶體的 Firebase app；匿名帳號的追蹤與片單才不會因此看不到
 */
export async function requestGoogleIdToken() {
  appLoginAuth ??= initializeAuth(initializeApp(config, "joyu-app-login"), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const result = await signInWithPopup(appLoginAuth, joyuGoogleProvider());
  const idToken = GoogleAuthProvider.credentialFromResult(result)?.idToken;
  if (!idToken) throw new Error("Google 沒有回傳 ID token");
  return idToken;
}
