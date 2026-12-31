import { useActressTopicIndex } from "@/apis/av/actress_topic.ts";
import { useAVVideoFacets } from "@/apis/av/video_facets.ts";

import { Pill } from "@app/components/Pill.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import {
  type ActressFilters,
  clearSearch,
  actressRanges,
  cupOptions,
  rangeText,
  type SearchState,
  updateSearch,
  type VideoFilterKey,
  videoSearchParams,
} from "@app/lib/search.ts";

import { RangeField } from "./RangeField.tsx";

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
  const { cups = [] } = filters;
  // 主題是另一份名單，跟其他條件只能擇一
  const change = (patch: ActressFilters) =>
    updateSearch({ actress: { ...filters, topic: undefined, ...patch } });
  const toggleCups = (values: string[], selected: boolean) => {
    const rest = cups.filter((cup) => !values.includes(cup));
    const next = selected ? rest : [...rest, ...values];
    change({ cups: next.length > 0 ? next : undefined });
  };
  return (
    <>
      <Group label="罩杯（可以選好幾個）">
        {cupOptions.map(({ label, cups: values }) => {
          const selected = cups.includes(values[0]);
          return (
            <Pill
              key={label}
              label={label}
              onClick={() => toggleCups(values, selected)}
              selected={selected}
            />
          );
        })}
      </Group>
      {actressRanges.map(({ key, ...range }) => (
        <RangeField
          {...range}
          key={key}
          onChange={(value) => change({ [key]: value })}
          text={rangeText(filters[key], range)}
          value={filters[key]}
        />
      ))}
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
