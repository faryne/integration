/** Android 版的一個正式版本，見 model/entity/apprelease/release.go */
export interface AppRelease {
  version: string;
  /** 每行一項、以「- 」開頭的更新內容 */
  notes: string;
  download_url: string;
  size: number;
  sha256: string;
  published_at: string;
}
