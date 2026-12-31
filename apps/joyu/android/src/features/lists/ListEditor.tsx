import "@app/components/TextField.css";
import "./ListEditor.css";

import { useState } from "react";

import {
  type JoyuShelf,
  LIST_NAME_MAX,
  type ShelfItem,
  useDeleteList,
  usePinListVideo,
  useRenameList,
  useSetListVideo,
  useShelfVideos,
} from "@/apis/av/joyu_lists.ts";

import { ConfirmDialog } from "@app/components/ConfirmDialog.tsx";
import { Cover } from "@app/components/Cover.tsx";
import { Icon } from "@app/components/Icon.tsx";
import { LoadMore } from "@app/components/LoadMore.tsx";
import { Pill } from "@app/components/Pill.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import { restItems, videoOf } from "@app/lib/lists.ts";
import { showSnack } from "@app/lib/snack.ts";
import { displayNo } from "@app/lib/video.ts";

/** 整理自己建的片單：改名、挑前排、拿出影片、刪除 */
export function ListEditor({
  shelf,
  uid,
  onClose,
}: {
  shelf: JoyuShelf;
  uid: string;
  onClose: () => void;
}) {
  const { id, name, total, items: front } = shelf;
  const query = useShelfVideos(uid, id, front.length, total > front.length);
  const rename = useRenameList();
  const pin = usePinListVideo();
  const drop = useSetListVideo();
  const remove = useDeleteList();
  const [draft, setDraft] = useState(name);
  const [asking, setAsking] = useState(false);
  const items = [
    ...front,
    ...restItems(
      front,
      query.data?.pages.map((page) => page.items),
    ),
  ];

  /** 名稱改完就存；清空的話還原 */
  const saveName = () => {
    const next = draft.trim();
    if (!next) setDraft(name);
    else if (
      next !== name &&
      !(rename.isPending && next === rename.variables.name)
    )
      rename.mutate({ uid, id, name: next }, { onError: () => setDraft(name) });
  };
  const close = () => {
    saveName();
    onClose();
  };
  useBackHandler(true, close);
  // 用 mutateAsync：刪掉後清單先更新、這個畫面已經不在，mutate 的 onSuccess 就不會執行
  const deleteList = async () => {
    try {
      await remove.mutateAsync({ uid, id });
      showSnack(`已刪除「${name}」`);
      onClose();
    } catch {
      // 失敗的提示由 queryClient 統一顯示
      setAsking(false);
    }
  };

  return (
    <div aria-label={`整理${name}`} className="list-editor" role="dialog">
      <header>
        <h1>整理</h1>
        <button className="btn-text" onClick={close} type="button">
          完成
        </button>
      </header>
      <div className="scroll">
        <label className="note">
          名稱
          <input
            className="text-field"
            maxLength={LIST_NAME_MAX}
            onBlur={saveName}
            onChange={(e) => setDraft(e.target.value)}
            value={draft}
          />
        </label>
        <p className="note">
          {total > 0
            ? "最多三部放在前排，露出封面"
            : "還沒有片，打開影片後按「放進片單」"}
        </p>
        {items.map((item) => (
          <EditorRow
            busy={pin.isPending}
            item={item}
            key={item.no}
            onDrop={() =>
              drop.mutate(
                { uid, id, no: item.no, on: false },
                {
                  onSuccess: () =>
                    showSnack(`已拿出 ${displayNo(videoOf(item))}`),
                },
              )
            }
            onPin={() =>
              pin.mutate({ uid, id, no: item.no, pinned: !item.pinned })
            }
          />
        ))}
        {total > front.length && <LoadMore query={query} />}
        <button
          className="btn-text list-delete"
          onClick={() => setAsking(true)}
          type="button"
        >
          刪除這個片單
        </button>
      </div>
      {asking && (
        <ConfirmDialog
          action="刪除"
          busy={remove.isPending}
          note="刪除後無法復原。裡面的影片在想看、看過和其他片單不受影響。"
          onClose={() => setAsking(false)}
          onConfirm={() => void deleteList()}
          title={`刪除「${name}」？`}
        />
      )}
    </div>
  );
}

function EditorRow({
  item,
  busy,
  onPin,
  onDrop,
}: {
  item: ShelfItem;
  busy: boolean;
  onPin: () => void;
  onDrop: () => void;
}) {
  const video = videoOf(item);
  return (
    <div className="list-item">
      <span className="list-item-cover">
        <Cover video={video} />
      </span>
      <span className="list-item-text">
        <span className="ellipsis">{video.title}</span>
        <span className="mute">{displayNo(video)}</span>
      </span>
      <Pill
        label="前排"
        onClick={() => {
          if (!busy) onPin();
        }}
        selected={item.pinned}
      />
      <button
        aria-label={`把${displayNo(video)}拿出片單`}
        className="icon-btn mute"
        onClick={onDrop}
        type="button"
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
