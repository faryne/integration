import { useActressTopicIndex } from "@/apis/av/actress_topic.ts";
import { useAVVideoFacets } from "@/apis/av/video_facets.ts";

import { Pill } from "@app/components/Pill.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import {
  type ActressFilters,
  clearSearch,
  cupGroups,
  heightRanges,
  type SearchState,
  updateSearch,
  type VideoFilterKey,
  videoSearchParams,
} from "@app/lib/search.ts";

/** 每組最多列幾個常見的值 */
const TAG_LIMIT = 16;
const MAKER_LIMIT = 10;

/** 篩選條件；點了馬上套用，後面的結果跟著變 */
export function FilterSheet({
  search,
  onClose,
}: {
  search: SearchState;
  onClose: () => void;
}) {
  useBackHandler(true, onClose);
  const isVideo = search.segment === "video";
  return (
    <div className="filter-root">
      <button aria-label="關閉篩選" onClick={onClose} type="button" />
      <div
        aria-label={isVideo ? "篩選影片" : "篩選女優"}
        className="filter-sheet"
        role="dialog"
      >
        <header>
          <h2>{isVideo ? "篩選影片" : "篩選女優"}</h2>
          <button className="btn-text" onClick={clearSearch} type="button">
            清除
          </button>
        </header>
        <div className="filter-groups">
          {isVideo ? (
            <VideoGroups search={search} />
          ) : (
            <ActressGroups filters={search.actress} />
          )}
        </div>
        <button className="btn btn-fill" onClick={onClose} type="button">
          看結果
        </button>
      </div>
    </div>
  );
}

function VideoGroups({ search }: { search: SearchState }) {
  const facets = useAVVideoFacets(videoSearchParams(search)).data;
  const groups: [string, VideoFilterKey, string[]][] = [
    ["標籤", "tag", top(facets?.tags, TAG_LIMIT)],
    ["發售商", "maker", top(facets?.makers, MAKER_LIMIT)],
    // 品牌、系列與監督從作品資料點進來，這裡只用來取消
    ["品牌", "label", []],
    ["系列", "series", []],
    ["監督", "director", []],
  ];
  return groups.map(([label, key, common]) => {
    const selected = search.video[key];
    const values = [...new Set([...selected, ...common])];
    const toggle = (value: string) =>
      updateSearch({
        video: {
          ...search.video,
          [key]: selected.includes(value)
            ? selected.filter((item) => item !== value)
            : [...selected, value],
        },
      });
    return (
      <Group key={key} label={label}>
        {values.map((value) => (
          <Pill
            key={value}
            label={value}
            onClick={() => toggle(value)}
            selected={selected.includes(value)}
          />
        ))}
      </Group>
    );
  });
}

const top = (buckets: { value: string }[] = [], limit: number) =>
  buckets.slice(0, limit).map(({ value }) => value);

function ActressGroups({ filters }: { filters: ActressFilters }) {
  const topicGroups = useActressTopicIndex().data?.groups ?? [];
  // 主題是另一份名單，跟身高、罩杯只能擇一
  const pick = (key: "height" | "cups", index: number) =>
    updateSearch({
      actress: {
        ...filters,
        topic: undefined,
        [key]: filters[key] === index ? undefined : index,
      },
    });
  return (
    <>
      <Group label="身高">
        {heightRanges.map(({ label }, i) => (
          <Pill
            key={label}
            label={label}
            onClick={() => pick("height", i)}
            selected={filters.height === i}
          />
        ))}
      </Group>
      <Group label="罩杯">
        {cupGroups.map(({ label }, i) => (
          <Pill
            key={label}
            label={label}
            onClick={() => pick("cups", i)}
            selected={filters.cups === i}
          />
        ))}
      </Group>
      {topicGroups.map((group) => (
        <Group key={group.key} label={`主題：${group.label}`}>
          {group.topics.map(({ slug, label, file }) => {
            const selected = filters.topic?.file === file;
            return (
              <Pill
                key={slug}
                label={label}
                onClick={() =>
                  updateSearch({
                    actress: selected ? {} : { topic: { file, label } },
                  })
                }
                selected={selected}
              />
            );
          })}
        </Group>
      ))}
    </>
  );
}

function Group({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode[];
}) {
  if (children.length === 0) return null;
  return (
    <div>
      <p className="note">{label}</p>
      <div className="wrap">{children}</div>
    </div>
  );
}
