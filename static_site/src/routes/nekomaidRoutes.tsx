import { lazy } from "react";
import { Route } from "react-router-dom";

import { NekomaidAccountGate } from "@/components/nekomaid/account/NekomaidAccountGate.tsx";
import { ErrorPage } from "@/pages/ErrorPage.tsx";

const Nekomaid = lazy(() => import("@/pages/nekomaid"));
const NekomaidCopyrightClaims = lazy(
  () => import("@/pages/nekomaid/CopyrightClaims.tsx"),
);
const NekomaidCopyrightClaimNew = lazy(
  () => import("@/pages/nekomaid/CopyrightClaimNew.tsx"),
);
const NekomaidTools = lazy(() => import("@/pages/nekomaid/Tools.tsx"));
// neko 帳號與我的追蹤（開關見 nekomaidAccountEnabled；沒開時 NekomaidAccountGate 回 404）
const NekomaidLogin = lazy(() => import("@/pages/nekomaid/account/Login.tsx"));
const NekomaidRegister = lazy(
  () => import("@/pages/nekomaid/account/Register.tsx"),
);
const NekomaidForgotPassword = lazy(
  () => import("@/pages/nekomaid/account/ForgotPassword.tsx"),
);
const NekomaidAuthAction = lazy(
  () => import("@/pages/nekomaid/account/AuthAction.tsx"),
);
const NekomaidMe = lazy(() => import("@/pages/nekomaid/account/Me.tsx"));

/**
 * neko 的頁面，掛在 NekomaidLayout 底下。neko.maid.tw（NekomaidApp）與 faryne.dev/nekomaid（App）共用，
 * 所以路徑都寫相對的。靜態路徑優先於 :site、:site/:authorId，不會被當成搜尋頁。
 */
export const nekomaidPageRoutes = (
  <>
    <Route path={""} element={<Nekomaid />} />
    <Route path={"copyright-claim"} element={<NekomaidCopyrightClaims />} />
    <Route
      path={"copyright-claim/new"}
      element={<NekomaidCopyrightClaimNew />}
    />
    <Route
      path={"copyright-claim/:hash"}
      element={<NekomaidCopyrightClaims />}
    />
    <Route path={"tools/:tool?"} element={<NekomaidTools />} />
    <Route
      path={"login"}
      element={
        <NekomaidAccountGate>
          <NekomaidLogin />
        </NekomaidAccountGate>
      }
    />
    <Route
      path={"register"}
      element={
        <NekomaidAccountGate>
          <NekomaidRegister />
        </NekomaidAccountGate>
      }
    />
    <Route
      path={"forgot-password"}
      element={
        <NekomaidAccountGate>
          <NekomaidForgotPassword />
        </NekomaidAccountGate>
      }
    />
    <Route
      path={"auth/action"}
      element={
        <NekomaidAccountGate>
          <NekomaidAuthAction />
        </NekomaidAccountGate>
      }
    />
    <Route
      path={"me"}
      element={
        <NekomaidAccountGate>
          <NekomaidMe />
        </NekomaidAccountGate>
      }
    />
    <Route path={":site"} element={<Nekomaid />} />
    <Route path={":site/:authorId"} element={<Nekomaid />} />
    <Route path={":site/:authorId/:artworkId"} element={<Nekomaid />} />
    <Route path={"*"} element={<ErrorPage code={404} />} />
  </>
);
