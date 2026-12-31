import "@app/components/TextField.css";
import "./AddToList.css";

import { useState } from "react";
import { createPortal } from "react-dom";

import {
  isOwnList,
  LIST_NAME_MAX,
  useCreateList,
  useShelves,
} from "@/apis/av/joyu_lists.ts";

import { Icon } from "@app/components/Icon.tsx";
import { LoadMore } from "@app/components/LoadMore.tsx";
import { Lock } from "@app/components/Lock.tsx";
import { useAccount } from "@app/lib/account.ts";
import { useBackHandler } from "@app/lib/backButton.ts";
import { useVideoLists } from "@app/lib/lists.ts";
import { showSnack } from "@app/lib/snack.ts";

/** 影片頁的「放進片單」；跟想看／看過互不影響，可以同時放好幾個 */
export function AddToList({ no }: { no: string }) {
  const { ids, locked, canChange } = useVideoLists(no);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        aria-disabled={locked}
        className="btn btn-line"
        onClick={() => {
          if (canChange()) setOpen(true);
        }}
        type="button"
      >
        {locked ? <Lock /> : <Icon name="plus" size={18} />}
        {ids.length > 0 ? `已放進 ${ids.length} 個片單` : "放進片單"}
      </button>
      {open && <ListPicker no={no} onClose={() => setOpen(false)} />}
    </>
  );
}

function ListPicker({ no, onClose }: { no: string; onClose: () => void }) {
  const uid = useAccount()?.uid;
  const shelves = useShelves(uid);
  const { ids, toggle } = useVideoLists(no);
  const create = useCreateList();
  const [draft, setDraft] = useState("");
  useBackHandler(true, onClose);
  const lists = shelves.data?.filter(isOwnList);

  const add = () => {
    const name = draft.trim();
    if (!name) return showSnack("先幫片單取個名字");
    if (!uid || create.isPending) return;
    create.mutate({ uid, name, no }, { onSuccess: () => setDraft("") });
  };

  // 掛在最外層，不受抽屜位移影響；事件擋下來，不然會被當成拖曳抽屜
  return createPortal(
    <div className="list-picker" onPointerDown={(e) => e.stopPropagation()}>
      <button aria-label="關閉" onClick={onClose} type="button" />
      <div aria-label="放進片單" aria-modal="true" role="dialog">
        <h2>放進片單</h2>
        <div className="list-options">
          {lists?.map(({ id, name, total }) => (
            <button
              aria-checked={ids.includes(id)}
              key={id}
              onClick={() => toggle(id)}
              role="checkbox"
              type="button"
            >
              <span aria-hidden="true" className="list-check">
                <Icon name="check" size={18} />
              </span>
              <span className="ellipsis">{name}</span>
              <span className="mute">{total} 部</span>
            </button>
          ))}
          {lists?.length === 0 && (
            <p className="note">還沒有自己的片單，取個名字就能建立。</p>
          )}
          {!lists && (
            <LoadMore
              query={{
                ...shelves,
                hasNextPage: false,
                fetchNextPage: shelves.refetch,
              }}
            />
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            aria-label="新片單的名稱"
            className="text-field"
            maxLength={LIST_NAME_MAX}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="新片單的名稱"
            value={draft}
          />
          <button className="btn btn-line" type="submit">
            建立
          </button>
        </form>
        <button className="btn btn-fill" onClick={onClose} type="button">
          完成
        </button>
      </div>
    </div>,
    document.body,
  );
}
