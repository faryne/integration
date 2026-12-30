import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Stack, Typography } from "@mui/material";
import GoogleIcon from "@mui/icons-material/Google";

import { CustomSnackbar } from "@/components/common/CustomSnackbar.tsx";
import { loginErrorMessage } from "@/components/joyu/auth/loginError.ts";
import { buildLoginCallback, isLoginKey } from "@/helpers/joyuAppLogin.ts";
import { useTitle } from "@/helpers/title.tsx";
import { joyuFirebaseReady, requestGoogleIdToken } from "@/lib/joyuFirebase.ts";

/**
 * Android 版登入時在瀏覽器打開的頁面（/app-login?key=）：登入 Google 後把加密的 ID token 交回 App。
 * App 的 WebView 不能登入 Google，所以借用網站；交接格式見 helpers/joyuAppLogin.ts
 */
export function JoyuAppLogin() {
  useTitle("登入 joyu app", { robots: "noindex, nofollow" });
  const [params] = useSearchParams();
  const publicKey = params.get("key") ?? "";
  const [valid, setValid] = useState<boolean>();
  const [pending, setPending] = useState(false);
  const [callback, setCallback] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void isLoginKey(publicKey).then(setValid);
  }, [publicKey]);

  const login = async () => {
    setPending(true);
    try {
      const url = await buildLoginCallback(
        publicKey,
        await requestGoogleIdToken(),
      );
      setCallback(url);
      // 有些瀏覽器不讓網頁自己跳到 App，留著下面的按鈕讓使用者按
      window.location.href = url;
    } catch (e) {
      setError(loginErrorMessage(e));
    } finally {
      setPending(false);
    }
  };

  if (valid === undefined) return null;
  return (
    <Stack spacing={2} sx={{ alignItems: "center", py: 6 }}>
      <Typography component="h1" sx={{ fontSize: 22, fontWeight: 800 }}>
        登入 joyu app
      </Typography>
      {!valid || !joyuFirebaseReady ? (
        <Typography color="text.secondary">
          請從 joyu app 的「我的」裡按登入，再打開這個頁面。
        </Typography>
      ) : callback ? (
        <>
          <Typography color="text.secondary">
            登入完成，如果沒有自動回到 app，請按下面的按鈕。
          </Typography>
          <Button href={callback} variant="contained">
            回到 joyu app
          </Button>
        </>
      ) : (
        <>
          <Typography color="text.secondary">
            只有剛剛在 joyu app 裡按了登入才需要繼續。
          </Typography>
          <Button
            disabled={pending}
            onClick={() => void login()}
            startIcon={<GoogleIcon />}
            variant="contained"
          >
            用 Google 登入
          </Button>
        </>
      )}
      <CustomSnackbar
        message={error}
        onClose={() => setError("")}
        open={!!error}
        severity="error"
      />
    </Stack>
  );
}
