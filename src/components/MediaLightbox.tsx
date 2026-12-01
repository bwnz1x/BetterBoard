import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CornerDownRight,
  ExternalLink,
  Film,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { getFullMediaUrl, getThumbnailUrl } from "../lib/api";
import { formatFileSize } from "../lib/parser";
import type { RawPost } from "../lib/types";

interface Props {
  board: string;
  mediaPosts: RawPost[];
  activePostNo: number;
  onSelectPost: (postNo: number) => void;
  onJumpToPost: (postNo: number) => void;
  onClose: () => void;
}

export function MediaLightbox({ board, mediaPosts, activePostNo, onSelectPost, onJumpToPost, onClose }: Props) {
  const index = mediaPosts.findIndex((p) => p.no === activePostNo);
  const current = index >= 0 ? mediaPosts[index] : mediaPosts[0];

  const [zoomed, setZoomed] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setZoomed(false);
    setPan({ x: 0, y: 0 });
    setCopiedUrl(false);
    const thumbEl = stripRef.current?.querySelector(`[data-thumb-no="${activePostNo}"]`) as HTMLElement | null;
    thumbEl?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activePostNo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowLeft" && index > 0) {
        e.preventDefault();
        onSelectPost(mediaPosts[index - 1].no);
      } else if (e.key === "ArrowRight" && index < mediaPosts.length - 1) {
        e.preventDefault();
        onSelectPost(mediaPosts[index + 1].no);
      } else if (e.key === "z" || e.key === "Z") {
        if (current && current.ext !== ".webm" && current.ext !== ".mp4") {
          e.preventDefault();
          setZoomed((z) => {
            if (z) setPan({ x: 0, y: 0 });
            return !z;
          });
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [index, mediaPosts, current, onClose, onSelectPost]);

  if (!current?.tim || !current.ext) return null;
  const fullUrl = getFullMediaUrl(board, current.tim, current.ext);
  const sourceUrl = `https://i.4cdn.org/${board}/${current.tim}${current.ext}`;
  const isVideo = current.ext === ".webm" || current.ext === ".mp4";

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(sourceUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1400);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!zoomed || isVideo) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y, moved: false };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragStartRef.current.moved = true;
    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
  };

  const handlePointerUp = () => {
    const moved = dragStartRef.current?.moved ?? false;
    dragStartRef.current = null;
    setDragging(false);
    if (!moved && zoomed) {
      setZoomed(false);
      setPan({ x: 0, y: 0 });
    }
  };

  const navBtn =
    "absolute z-10 inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] active:scale-[0.97]";
  const hdrBtn =
    "inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-raised)] px-3 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)] active:scale-[0.98]";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0d1017]/94 backdrop-blur-xs" onClick={onClose}>
      <div
        className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/95 px-6"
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
          <button
            type="button"
            onClick={() => {
              onClose();
              onJumpToPost(current.no);
            }}
            title="Jump to post in thread"
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-tabular text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
          >
            <CornerDownRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>#{current.no}</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="mr-1 font-mono-tabular text-[12px] text-[var(--text-muted)]">
            {index + 1} / {mediaPosts.length}
          </span>
          {!isVideo && (
            <button
              type="button"
              onClick={() => {
                setZoomed((z) => {
                  if (z) setPan({ x: 0, y: 0 });
                  return !z;
                });
              }}
              title="Toggle zoom (Z)"
              className={hdrBtn}
            >
              {zoomed ? <ZoomOut className="h-4 w-4" strokeWidth={1.5} /> : <ZoomIn className="h-4 w-4" strokeWidth={1.5} />}
              <span>{zoomed ? "Fit" : "Zoom"}</span>
            </button>
          )}
          <button type="button" onClick={handleCopyUrl} className={hdrBtn} title="Copy direct media URL">
            {copiedUrl ? (
              <>
                <Check className="h-4 w-4 text-[var(--greentext)]" strokeWidth={1.5} />
                <span className="text-[var(--greentext)]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" strokeWidth={1.5} />
                <span>Copy URL</span>
              </>
            )}
          </button>
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className={hdrBtn}>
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

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-6">
        {index > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPost(mediaPosts[index - 1].no);
            }}
            aria-label="Previous media"
            className={`${navBtn} left-6`}
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
          </button>
        )}

        <div className="flex max-h-full max-w-full items-center justify-center" onClick={(e) => e.stopPropagation()}>
          {isVideo ? (
            <video
              key={fullUrl}
              src={fullUrl}
              controls
              autoPlay
              loop
              className="max-h-[calc(100vh-196px)] max-w-[calc(100vw-160px)] rounded-[10px] border border-[var(--border-subtle)] bg-black"
            />
          ) : (
            <img
              key={fullUrl}
              src={fullUrl}
              alt={current.filename || "Thread attachment"}
              draggable={false}
              onClick={() => {
                if (!zoomed) setZoomed(true);
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={
                zoomed
                  ? { transform: `translate(${pan.x}px, ${pan.y}px) scale(2)`, cursor: dragging ? "grabbing" : "grab" }
                  : { cursor: "zoom-in" }
              }
              className={`max-h-[calc(100vh-196px)] max-w-[calc(100vw-160px)] select-none rounded-[10px] border border-[var(--border-subtle)] object-contain ${
                dragging ? "" : "transition-transform duration-150"
              }`}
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
            className={`${navBtn} right-6`}
          >
            <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {mediaPosts.length > 1 && (
        <div
          className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/95 px-6 py-3"
          onClick={(e) => e.stopPropagation()}
        >
          <div ref={stripRef} className="flex items-center gap-2 overflow-x-auto pb-1">
            {mediaPosts.map((p) => {
              if (!p.tim || !p.ext) return null;
              const isActive = p.no === current.no;
              const thumbVideo = p.ext === ".webm" || p.ext === ".mp4";
              return (
                <button
                  key={p.no}
                  data-thumb-no={p.no}
                  type="button"
                  onClick={() => onSelectPost(p.no)}
                  title={`${p.filename ?? ""}${p.ext} (#${p.no})`}
                  className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-[8px] border transition-colors duration-150 ${
                    isActive
                      ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                      : "border-[var(--border-subtle)] opacity-65 hover:opacity-100"
                  }`}
                >
                  <img src={getThumbnailUrl(board, p.tim)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  {thumbVideo && (
                    <span className="absolute right-1 bottom-1 rounded-[4px] bg-[#0f1117]/85 p-0.5 text-[var(--text-primary)]">
                      <Film className="h-3 w-3" strokeWidth={1.5} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
