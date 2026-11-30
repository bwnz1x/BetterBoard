import { useEffect } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { getFullMediaUrl } from "../lib/api";
import { formatFileSize } from "../lib/parser";
import type { RawPost } from "../lib/types";

interface MediaLightboxProps {
  board: string;
  mediaPosts: RawPost[];
  activePostNo: number;
  onSelectPost: (postNo: number) => void;
  onClose: () => void;
}

export function MediaLightbox({
  board,
  mediaPosts,
  activePostNo,
  onSelectPost,
  onClose,
}: MediaLightboxProps) {
  const index = mediaPosts.findIndex((p) => p.no === activePostNo);
  const current = index >= 0 ? mediaPosts[index] : mediaPosts[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && index > 0) {
        onSelectPost(mediaPosts[index - 1].no);
      } else if (e.key === "ArrowRight" && index < mediaPosts.length - 1) {
        onSelectPost(mediaPosts[index + 1].no);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index, mediaPosts, onClose, onSelectPost]);

  if (!current || !current.tim || !current.ext) return null;

  const fullUrl = getFullMediaUrl(board, current.tim, current.ext);
  const isVideo = current.ext === ".webm" || current.ext === ".mp4";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0d1017]/92 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/90 px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="truncate text-[14px] font-medium text-[var(--text-primary)]">
            {current.filename}
            {current.ext}
          </span>
          <span className="shrink-0 font-mono-tabular text-[12px] text-[var(--text-muted)]">
            {current.w && current.h ? `${current.w}×${current.h}` : ""}
            {current.fsize ? ` · ${formatFileSize(current.fsize)}` : ""}
          </span>
          <span className="shrink-0 font-mono-tabular text-[12px] text-[var(--text-muted)]">
            #{current.no}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="mr-2 font-mono-tabular text-[12px] text-[var(--text-muted)]">
            {index + 1} / {mediaPosts.length}
          </span>
          <a
            href={`https://i.4cdn.org/${board}/${current.tim}${current.ext}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-raised)] px-3 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
            <span>Source</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media viewer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-raised)] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-6">
        {index > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPost(mediaPosts[index - 1].no);
            }}
            aria-label="Previous media"
            className="absolute left-6 inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)]"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
          </button>
        )}

        <div
          className="flex max-h-full max-w-full items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {isVideo ? (
            <video
              key={fullUrl}
              src={fullUrl}
              controls
              autoPlay
              loop
              className="max-h-[calc(100vh-112px)] max-w-[calc(100vw-160px)] rounded-[10px] border border-[var(--border-subtle)] bg-black"
            />
          ) : (
            <img
              key={fullUrl}
              src={fullUrl}
              alt={current.filename || "Thread attachment"}
              className="max-h-[calc(100vh-112px)] max-w-[calc(100vw-160px)] rounded-[10px] border border-[var(--border-subtle)] object-contain"
            />
          )}
        </div>

        {index < mediaPosts.length - 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPost(mediaPosts[index + 1].no);
            }}
            aria-label="Next media"
            className="absolute right-6 inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)]"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
