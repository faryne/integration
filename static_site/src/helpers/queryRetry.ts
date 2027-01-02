import { isClientHttpError } from "@/helpers/httpError.ts";

// 全域 retry：4xx 直接失敗，只有 5xx／網路錯誤才沿用預設的最多 3 次。
// 不這樣做的話，網址帶錯 id 時每支 query 都要等 1s→2s→4s 退避才出 404。
export const retryUnlessClientError = (failureCount: number, error: unknown) =>
  !isClientHttpError(error) && failureCount < 3;
