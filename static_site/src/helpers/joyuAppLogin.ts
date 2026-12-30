// joyu Android 版（apps/joyu/android）借用網站登入的交接格式，網站的 /app-login 與 App 共用。
// App 產生一次性的金鑰，把公鑰放在網址打開 /app-login；網頁登入 Google 後，用那把公鑰加密
// Google 的 ID token，再用自訂網址跳回 App。自訂網址別的 App 也能註冊，所以不能放明文；
// 私鑰只在 App 裡，別人攔到也解不開，不是這次登入產生的內容也一樣解不開。

const APP_CALLBACK = "fyi.joyu.app://login";

const ecdh = { name: "ECDH", namedCurve: "P-256" } as const;

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

const fromBase64Url = (text: string) =>
  Uint8Array.from(
    atob(text.replaceAll("-", "+").replaceAll("_", "/")),
    (char) => char.charCodeAt(0),
  );

async function exportPublicKey(key: CryptoKey) {
  return toBase64Url(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
}

const importPublicKey = (text: string) =>
  crypto.subtle.importKey("raw", fromBase64Url(text), ecdh, false, []);

/** 兩邊各用自己的私鑰和對方的公鑰，算出同一把加密金鑰 */
async function sharedKey(
  privateKey: CryptoKey,
  publicKey: CryptoKey,
  usage: "encrypt" | "decrypt",
) {
  const secret = await crypto.subtle.deriveBits(
    { name: "ECDH", public: publicKey },
    privateKey,
    256,
  );
  const material = await crypto.subtle.importKey("raw", secret, "HKDF", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(),
      info: new TextEncoder().encode("joyu-app-login"),
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

/** App：開始登入前產生；privateKey 自己留著，publicKey 放進 /app-login 的網址 */
export async function createLoginKey() {
  const pair = await crypto.subtle.generateKey(ecdh, true, ["deriveBits"]);
  return {
    privateKey: await crypto.subtle.exportKey("jwk", pair.privateKey),
    publicKey: await exportPublicKey(pair.publicKey),
  };
}

/** 網站：網址上的公鑰能不能用（不能用代表不是從 App 打開的） */
export const isLoginKey = (publicKey: string) =>
  importPublicKey(publicKey).then(
    () => true,
    () => false,
  );

/** 網站：把 Google 的 ID token 加密，做成跳回 App 的網址 */
export async function buildLoginCallback(publicKey: string, idToken: string) {
  const pair = await crypto.subtle.generateKey(ecdh, false, ["deriveBits"]);
  const key = await sharedKey(
    pair.privateKey,
    await importPublicKey(publicKey),
    "encrypt",
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(idToken),
  );
  const params = new URLSearchParams({
    key: await exportPublicKey(pair.publicKey),
    iv: toBase64Url(iv),
    data: toBase64Url(new Uint8Array(data)),
  });
  return `${APP_CALLBACK}?${params}`;
}

export const isLoginCallback = (url: string) =>
  url.startsWith(`${APP_CALLBACK}?`);

/** App：解出 Google 的 ID token；內容不對或不是這次登入的就丟錯誤 */
export async function readLoginCallback(url: string, privateKey: JsonWebKey) {
  const params = new URLSearchParams(url.slice(url.indexOf("?")));
  const part = (name: string) => params.get(name) ?? "";
  const key = await sharedKey(
    await crypto.subtle.importKey("jwk", privateKey, ecdh, false, [
      "deriveBits",
    ]),
    await importPublicKey(part("key")),
    "decrypt",
  );
  const idToken = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64Url(part("iv")) },
    key,
    fromBase64Url(part("data")),
  );
  return new TextDecoder().decode(idToken);
}
