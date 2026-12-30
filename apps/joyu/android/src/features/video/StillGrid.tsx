import "./StillGrid.css";

import type { Video } from "@/types/av.ts";

/** 盒內小冊：大小交錯的劇照，點一張放大 */
export function StillGrid({
  stills,
  onOpen,
}: {
  stills: Video["images"];
  onOpen: (index: number) => void;
}) {
  return (
    <section>
      <div className="section-head">
        <h2>盒內小冊</h2>
      </div>
      <div className="still-grid">
        {stills.map(({ preview }, i) => (
          <button
            aria-label={`劇照 ${i + 1}`}
            key={preview}
            onClick={() => onOpen(i)}
            type="button"
          >
            <img alt="" draggable={false} loading="lazy" src={preview} />
          </button>
        ))}
      </div>
    </section>
  );
}
