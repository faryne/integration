import { useState } from "react";

import { useActressTopicIndex } from "@/apis/av/actress_topic.ts";

import { Pill } from "@app/components/Pill.tsx";
import {
  type ActressFilters,
  actressFilterTexts,
  actressRanges,
  rangeText,
  updateSearch,
} from "@app/lib/search.ts";

import { CupField } from "./CupField.tsx";
import { FilterSection } from "./FilterSection.tsx";
import { RangeField } from "./RangeField.tsx";

/** 自訂條件那一區的代號；其他區用主題分組的 key，加前綴才不會撞到 */
const CUSTOM = "custom";

/** 女優的條件分成自訂與各類主題，一次展開一區；各區互斥，選了別區就換掉原本的條件 */
export function ActressGroups({ filters }: { filters: ActressFilters }) {
  const groups = useActressTopicIndex().data?.groups ?? [];
  const { topic, ...custom } = filters;
  const texts = actressFilterTexts(custom);
  const topicGroup = groups.find(({ topics }) =>
    topics.some(({ file }) => file === topic?.file),
  );
  // 還沒動過時，展開有條件的那一區；空字串是全部收起來
  const [picked, setPicked] = useState<string>();
  const open = picked ?? (topicGroup ? `topic/${topicGroup.key}` : CUSTOM);
  const toggle = (id: string) => setPicked(open === id ? "" : id);
  const change = (patch: ActressFilters) =>
    updateSearch({ actress: { ...custom, ...patch } });

  return (
    <div>
      <p className="note">一次只能用一區，選了別區會換掉原本的條件</p>
      <FilterSection
        label="自訂身材與年份"
        onToggle={() => toggle(CUSTOM)}
        open={open === CUSTOM}
        summary={texts.join("・")}
      >
        <CupField cups={filters.cups} onChange={(cups) => change({ cups })} />
        {actressRanges.map(({ key, ...range }) => (
          <RangeField
            {...range}
            key={key}
            onChange={(value) => change({ [key]: value })}
            text={rangeText(filters[key], range)}
            value={filters[key]}
          />
        ))}
      </FilterSection>
      {groups.map(({ key, label, topics }) => (
        <FilterSection
          key={key}
          label={`主題：${label}`}
          onToggle={() => toggle(`topic/${key}`)}
          open={open === `topic/${key}`}
          summary={topicGroup?.key === key ? topic?.label : undefined}
        >
          <div className="wrap">
            {topics.map(({ slug, label, file }) => {
              const selected = topic?.file === file;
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
          </div>
        </FilterSection>
      ))}
    </div>
  );
}
