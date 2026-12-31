import "./ShelfList.css";

import { useState } from "react";

import {
  isOwnList,
  type JoyuShelf,
  SHELF_PAGE_SIZE,
  useCreateList,
  useShelfVideos,
  useShelves,
} from "@/apis/av/joyu_lists.ts";

import { Icon } from "@app/components/Icon.tsx";
import { LoadMore } from "@app/components/LoadMore.tsx";
import { LoginEmpty } from "@app/components/LoginPrompt.tsx";
import { DisplayRack } from "@app/features/shelf/DisplayRack.tsx";
import { useAccount } from "@app/lib/account.ts";
import { restItems, videoOf } from "@app/lib/lists.ts";
import { goTab, useTab } from "@app/lib/navigation.ts";

import { ListEditor } from "./ListEditor.tsx";

/** 片單分頁：想看、看過，接著是自己建的片單，每個都是一座展示架 */
export function ShelfList() {
  const account = useAccount();
  const uid = account?.uid;
  // 藏起來時不用跟著重抓
  const active = useTab() === "me";
  const query = useShelves(uid, active);
  const create = useCreateList();
  const [editing, setEditing] = useState<string>();
  if (account === null)
    return (
      <LoginEmpty
        note="想看、看過和自己建的片單會收在這裡。"
        title="登入後才能使用片單"
      />
    );
  if (!uid || !query.data)
    return (
      <LoadMore
        query={{ ...query, hasNextPage: false, fetchNextPage: query.refetch }}
      />
    );

  const edited = query.data.find(({ id }) => id === editing);
  return (
    <>
      <button
        className="btn btn-line list-create"
        disabled={create.isPending}
        onClick={() =>
          create.mutate(
            { uid, name: "新的片單" },
            // 重抓完才找得到這個片單，那時整理畫面才會出現
            { onSuccess: setEditing },
          )
        }
        type="button"
      >
        <Icon name="plus" size={18} />
        新的片單
      </button>
      {query.data.map((shelf) => (
        <ShelfRack
          active={active}
          key={shelf.id}
          onEdit={() => setEditing(shelf.id)}
          shelf={shelf}
          uid={uid}
        />
      ))}
      {edited && (
        <ListEditor
          key={edited.id}
          onClose={() => setEditing(undefined)}
          shelf={edited}
          uid={uid}
        />
      )}
    </>
  );
}

function ShelfRack({
  shelf,
  uid,
  active,
  onEdit,
}: {
  shelf: JoyuShelf;
  uid: string;
  active: boolean;
  onEdit: () => void;
}) {
  const { id, name, total, items } = shelf;
  const [open, setOpen] = useState(false);
  const query = useShelfVideos(uid, id, items.length, open && active);
  const rest = restItems(
    items,
    query.data?.pages.map((page) => page.items),
  );
  return (
    <section>
      <div className="shelf-head">
        <h2 className="ellipsis">{name}</h2>
        <span className="mute">{total} 部</span>
        {isOwnList(shelf) && (
          <button
            aria-label={`整理${name}`}
            className="btn-text"
            onClick={onEdit}
            type="button"
          >
            整理
          </button>
        )}
      </div>
      {total > 0 ? (
        <DisplayRack
          failed={query.isError}
          front={items.map(videoOf)}
          label={name}
          loading={query.isLoading || query.isFetchingNextPage}
          onMore={() =>
            void (query.data ? query.fetchNextPage() : query.refetch())
          }
          onToggle={() => setOpen(!open)}
          open={open}
          pageSize={SHELF_PAGE_SIZE}
          rest={rest.map(videoOf)}
          total={total}
        />
      ) : (
        <EmptyShelf id={id} />
      )}
    </section>
  );
}

const emptyNotes: Record<string, string> = {
  want: "還沒有想看的片",
  watched: "還沒有看過的片",
};

function EmptyShelf({ id }: { id: string }) {
  return (
    <div className="shelf-empty">
      <p className="note">
        {emptyNotes[id] ?? "還沒有片，打開影片後按「放進片單」"}
      </p>
      {id === "want" && (
        <button
          className="btn-text"
          onClick={() => goTab("swipe")}
          type="button"
        >
          去找配菜
        </button>
      )}
    </div>
  );
}
