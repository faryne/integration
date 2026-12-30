import "./SnackHost.css";

import { useEffect } from "react";

import { hideSnack, useSnack } from "@app/lib/snack.ts";

/** 全 App 共用的底部提示，三秒後消失 */
export function SnackHost() {
  const { message, key } = useSnack();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hideSnack, 3000);
    return () => clearTimeout(timer);
  }, [key, message]);
  return (
    <div aria-live="polite">
      {message && (
        <p className="snack" key={key}>
          {message}
        </p>
      )}
    </div>
  );
}
