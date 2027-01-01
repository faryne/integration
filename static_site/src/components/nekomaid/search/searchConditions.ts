/** 關鍵字與標籤條件；網站和 App 的搜尋共用 */
export interface TagConditions {
  /** 比對標題、tag 與畫師名，用空白分開的每個詞都要符合 */
  keyword: string;
  /** 包含的 tag，每個都要有 */
  tags: string[];
  /** 不包含的 tag，一個都不能有 */
  excludeTags: string[];
}

export const emptyConditions: TagConditions = {
  keyword: "",
  tags: [],
  excludeTags: [],
};

/** 包含、不包含各自的上限，跟 service/nekomaid/search_terms.go 的 searchMaxTags 一致 */
export const maxTags = 10;

export type TagState = "include" | "exclude" | "none";

const sameTag = (a: string) => (b: string) =>
  a.toLowerCase() === b.toLowerCase();

/** 去掉空白與重複的 tag（不分大小寫） */
function cleanTags(tags: string[]) {
  const result: string[] = [];
  for (const tag of tags.map((item) => item.trim()))
    if (tag && !result.some(sameTag(tag))) result.push(tag);
  return result.slice(0, maxTags);
}

export function normalizeConditions(value: TagConditions): TagConditions {
  return {
    keyword: value.keyword.trim(),
    tags: cleanTags(value.tags),
    excludeTags: cleanTags(value.excludeTags),
  };
}

/** 從網址讀出條件；tag 是舊網址與作品頁標籤連結用的，當成包含一個 tag */
export const conditionsFromParams = (params: URLSearchParams) =>
  normalizeConditions({
    keyword: params.get("q") ?? "",
    tags: [...params.getAll("tag"), ...params.getAll("tags")],
    excludeTags: params.getAll("exclude_tags"),
  });

/** 條件寫進網址參數，空的不帶 */
export function appendConditions(
  params: URLSearchParams,
  value: TagConditions,
) {
  const { keyword, tags, excludeTags } = normalizeConditions(value);
  if (keyword) params.set("q", keyword);
  for (const tag of tags) params.append("tags", tag);
  for (const tag of excludeTags) params.append("exclude_tags", tag);
}

/** 搜尋 API 的參數 */
export function conditionsToRequest(value: TagConditions) {
  const { keyword, tags, excludeTags } = normalizeConditions(value);
  return { q: keyword, tags, exclude_tags: excludeTags };
}

export function tagStateOf(
  { tags, excludeTags }: Omit<TagConditions, "keyword">,
  tag: string,
): TagState {
  if (tags.some(sameTag(tag))) return "include";
  return excludeTags.some(sameTag(tag)) ? "exclude" : "none";
}

/** 同一個 tag 只會是包含或不包含其中一種 */
export function withTag<T extends Omit<TagConditions, "keyword">>(
  value: T,
  tag: string,
  state: TagState,
): T {
  const without = (tags: string[]) =>
    tags.filter((item) => !sameTag(tag)(item));
  const tags = without(value.tags);
  const excludeTags = without(value.excludeTags);
  return {
    ...value,
    tags: state === "include" ? [...tags, tag] : tags,
    excludeTags: state === "exclude" ? [...excludeTags, tag] : excludeTags,
  };
}

/** 從搜尋建議選了 tag：打到一半的字是用來找 tag 的，選完就不再當關鍵字 */
export const pickTag = <T extends TagConditions>(
  value: T,
  tag: string,
  state: TagState,
): T => ({ ...withTag(value, tag, state), keyword: "" });

export const hasConditions = (value: TagConditions) =>
  Boolean(value.keyword || value.tags.length || value.excludeTags.length);

/** 正在套用的 tag 與關鍵字，例如「原神、水着，不含 C100」 */
export function conditionSummary({
  keyword,
  tags,
  excludeTags,
}: TagConditions) {
  return [
    [...(keyword ? [`「${keyword}」`] : []), ...tags].join("、"),
    excludeTags.length ? `不含 ${excludeTags.join("、")}` : "",
  ]
    .filter(Boolean)
    .join("，");
}
