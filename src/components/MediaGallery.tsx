import { useEffect, useMemo, useState } from "react";
import { CornerDownRight, Film, Image as ImageIcon, X } from "lucide-react";
import { getThumbnailUrl } from "../lib/api";
import { formatFileSize } from "../lib/parser";
import type { RawPost } from "../lib/types";

interface Props {
  board: string;
  mediaPosts: RawPost[];
  sfwMode: boolean;
  onSelectMedia: (postNo: number) => void;
  onJumpToPost: (postNo: number) => void;
  onClose: () => void;
}

type GalleryFilter = "all" | "images" | "videos";

export function MediaGallery({ board, mediaPosts, sfwMode, onSelectMedia, onJumpToPost, onClose }: Props) {
  const [filter, setFilter] = useState<GalleryFilter>("all");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const counts = useMemo(() => {
    let videos = 0;
    for (const p of mediaPosts) {
      if (p.ext === ".webm" || p.ext === ".mp4") videos++;
    }
    return { all: mediaPosts.length, images: mediaPosts.length - videos, videos };
  }, [mediaPosts]);

  const visible = useMemo(() => {
    if (filter === "all") return mediaPosts;
    return mediaPosts.filter((p) => {
      const isVid = p.ext === ".webm" || p.ext === ".mp4";
      return filter === "videos" ? isVid : !isVid;
    });
  }, [mediaPosts, filter]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d1017]/82 p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-panel-in flex max-h-[86vh] w-full max-w-[1120px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-5">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            <h2 className="text-[15px] font-medium text-[var(--text-primary)]">Thread media</h2>
            <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">{visible.length} items</span>
          </div>

          <div className="flex items-center gap-2">
            {counts.videos > 0 && (
              <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                {([
                  ["all", `All (${counts.all})`],
                  ["images", `Images (${counts.images})`],
                  ["videos", `Videos (${counts.videos})`],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`h-7 rounded-[6px] px-2.5 font-mono-tabular text-[12px] transition-colors duration-150 ${
                      filter === id
                        ? "bg-[var(--slate-anchor)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close media gallery"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {visible.length === 0 ? (
            <div className="py-16 text-center text-[14px] text-[var(--text-muted)]">No media in this filter</div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {visible.map((p) => {
                if (!p.tim || !p.ext) return null;
                const isVideo = p.ext === ".webm" || p.ext === ".mp4";
                return (
                  <div
                    key={p.no}
                    className="group flex flex-col overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition-colors duration-150 hover:border-[var(--border-strong)]"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectMedia(p.no)}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-sidebar)]"
                    >
                      <img
                        src={getThumbnailUrl(board, p.tim)}
                        alt={p.filename || `Attachment #${p.no}`}
                        loading="lazy"
                        className={`h-full w-full object-cover ${sfwMode ? "sfw-blur" : ""}`}
                      />
                      {isVideo && (
                        <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-[4px] bg-[#0f1117]/85 px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-primary)]">
                          <Film className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {p.ext.slice(1)}
                        </span>
                      )}
                    </button>
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-[12px] text-[var(--text-primary)]">
                          {p.filename}
                          {p.ext}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          {p.w && p.h ? `${p.w}×${p.h}` : ""}
                          {p.fsize ? ` · ${formatFileSize(p.fsize)}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToPost(p.no);
                        }}
                        title={`Jump to post #${p.no}`}
                        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[6px] px-1.5 font-mono-tabular text-[11px] text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                      >
                        <CornerDownRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>#{p.no}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
