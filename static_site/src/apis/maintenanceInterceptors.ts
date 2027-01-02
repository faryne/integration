import axios, { type AxiosError } from "axios";

import { setMaintenanceState } from "@/apis/maintenanceStore.ts";

// 對應後端 service/output/code.go 的 CustomCodeMaintenance
const MAINTENANCE_CUSTOM_CODE = "503001";

/** 後端回維護中的 503 時切換到維護頁，之後有任何請求成功就切回來 */
export function installMaintenanceInterceptors() {
  axios.interceptors.response.use(
    (response) => {
      setMaintenanceState({ active: false });
      return response;
    },
    (error: AxiosError) => {
      const body = error.response?.data as
        { custom_code?: string; data?: { retry_at?: string } } | undefined;
      if (
        error.response?.status === 503 &&
        body?.custom_code === MAINTENANCE_CUSTOM_CODE
      ) {
        setMaintenanceState({ active: true, retryAt: body.data?.retry_at });
      }
      return Promise.reject(error);
    },
  );
}
