import "./VideoSheet.css";

import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { useJoyuActressesByNames } from "@/apis/av/joyu.ts";
import { fetchAVVideoSearch } from "@/apis/av/video_search.ts";
import { useSyncAVVideo } from "@/apis/av/video_sync.ts";
import { isUpcoming } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

import { Icon } from "@app/components/Icon.tsx";
import { Portrait } from "@app/components/Portrait.tsx";
import { AddToList } from "@app/features/lists/AddToList.tsx";
import { Shelf } from "@app/features/shelf/Shelves.tsx";
import { openMissav } from "@app/lib/missav.ts";
import { openActress, openActressByName } from "@app/lib/navigation.ts";
import { useVideos } from "@app/lib/queries.ts";
import { showSnack } from "@app/lib/snack.ts";
import { displayNo, makerNo, shortDate } from "@app/lib/video.ts";

import { DiscBox } from "./DiscBox.tsx";
import { StillGrid } from "./StillGrid.tsx";
import { StillViewer } from "./StillViewer.tsx";
import { usePlayDisc } from "./usePlayDisc.ts";
import { MarkButtons, Rating } from "./VideoMarks.tsx";
import { VideoMeta } from "./VideoMeta.tsx";

/** 抽屜裡的作品頁 */
export function VideoSheet({
  active,
  initial,
  full,
  setFull,
}: {
  /** 正在看這一部；被蓋在底下或抽屜正在收起來時是 false */
  active: boolean;
  initial: Video;
  full: boolean;
  setFull: (full: boolean) => void;
}) {
  // 同步過番號之後換成新的資料
  const [synced, setSynced] = useState<Video>();
  const video = synced ?? initial;
  const [still, setStill] = useState<number>();
  const stills = video.images ?? [];
  const box = useRef<HTMLDivElement>(null);
  const disc = usePlayDisc({
    active,
    box,
    full,
    setFull,
    onPlay: () => void openMissav(video),
  });

  return (
    <div className="video-sheet">
      <div ref={box}>
        <DiscBox
          full={full}
          onOpenBooklet={() => setStill(0)}
          onPlay={disc.play}
          playStep={disc.step}
          setFull={setFull}
          video={video}
        />
      </div>
      <h1 className={`video-title ${full ? "" : "ellipsis"}`}>{video.title}</h1>
      <Cast video={video} />
      <div className="video-actions">
        <MainAction onPlay={disc.play} onSynced={setSynced} video={video} />
        <MarkButtons no={video.no} />
      </div>
      <Rating no={video.no} />
      <AddToList no={video.no} />
      {!makerNo(video) && !isUpcoming(video) && (
        <p className="note">這部片還沒有官方番號，找不到播放連結。</p>
      )}
      {stills.length > 0 && <StillGrid onOpen={setStill} stills={stills} />}
      <VideoMeta video={video} />
      <Related video={video} />
      {still !== undefined && (
        <StillViewer
          initial={still}
          onClose={() => setStill(undefined)}
          stills={stills}
        />
      )}
    </div>
  );
}

function Cast({ video }: { video: Video }) {
  const names = video.actresses?.filter(Boolean) ?? [];
  const actresses = useJoyuActressesByNames(names).data;
  return (
    <div className="video-cast">
      <div aria-label="出演" className="scroll-x">
        {names.map((name) => {
          const actress = actresses?.[name];
          return (
            <button
              key={name}
              onClick={() =>
                actress ? openActress(actress) : openActressByName(name)
              }
              type="button"
            >
              <Portrait
                className="portrait-s"
                name={name}
                photo={actress?.photo}
              />
              {name}
            </button>
          );
        })}
        {names.length === 0 && <span className="note">出演未提供</span>}
      </div>
      <span className="mute">{displayNo(video)}</span>
    </div>
  );
}

/** 播放；還沒配信顯示日期，沒有番號的先同步資料 */
function MainAction({
  video,
  onPlay,
  onSynced,
}: {
  video: Video;
  onPlay: () => void;
  onSynced: (video: Video) => void;
}) {
  const queryClient = useQueryClient();
  const sync = useSyncAVVideo();
  if (isUpcoming(video))
    return (
      <span className="btn wait">{shortDate(video.vod_date)} 配信後可播放</span>
    );
  if (makerNo(video))
    return (
      <button className="btn btn-fill" onClick={onPlay} type="button">
        <Icon filled name="play" />在 MissAV 播放
      </button>
    );
  // 資料來源已經查無這部片，同步也沒有用
  if (video.is_orphan) return <span className="btn wait">無法播放</span>;

  const syncNow = () =>
    sync.mutate(video.no, {
      onSuccess: async () => {
        // 繞過快取，才看得到剛補上的番號
        const response = await queryClient.fetchQuery({
          queryKey: ["app/video/fresh", video.no],
          queryFn: () => fetchAVVideoSearch({ page: 1, no: video.no }, true),
          staleTime: 0,
        });
        const fresh = response.data.data?.[0];
        if (fresh) onSynced(fresh);
        showSnack(
          fresh?.maker_no ? "已補上番號" : "同步完成，但還是沒有官方番號",
        );
      },
    });
  return (
    <button
      className="btn btn-line"
      disabled={sync.isPending}
      onClick={syncNow}
      type="button"
    >
      <Icon name="sync" />
      {sync.isPending ? "同步中" : "同步資料"}
    </button>
  );
}

/** 同一位女優的其他片；沒有出演資料時改找同系列 */
function Related({ video }: { video: Video }) {
  const actress = video.actresses?.find(Boolean);
  const series = video.series?.find(Boolean);
  const query = useVideos(
    actress ? { actress: [actress] } : { series: series ? [series] : [] },
    Boolean(actress ?? series),
  );
  const videos = query.data?.data?.filter(({ no }) => no !== video.no) ?? [];
  if (videos.length === 0) return null;
  return (
    <Shelf
      id={`related/${video.no}`}
      label={actress ? `${actress}的其他片` : "同系列的其他片"}
      videos={videos}
    />
  );
}
