import { getThumbnailUrl } from "../lib/api";
import { formatRelativeTime } from "../lib/parser";
import type { ThreadNode } from "../lib/types";
import { CommentBody } from "./CommentBody";

interface QuotePreviewCardProps {
  board: string;
  node: ThreadNode;
  anchorRect: DOMRect;
  isOp: boolean;
}

export function QuotePreviewCard({
  board,
  node,
  anchorRect,
  isOp,
}: QuotePreviewCardProps) {
  const { post } = node;
  const maxWidth = 480;
  const padding = 16;

  const viewportW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;

  let left = anchorRect.left;
  if (left + maxWidth + padding > viewportW) {
    left = Math.max(padding, viewportW - maxWidth - padding);
  }

  const showAbove = anchorRect.bottom + 240 > viewportH && anchorRect.top > 240;
  const top = showAbove
    ? Math.max(padding, anchorRect.top - 12)
    : Math.min(viewportH - padding, anchorRect.bottom + 8);

  return (
    <div
      className="pointer-events-none fixed z-50 w-[480px] max-w-[calc(100vw-32px)] rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
      style={{
        left,
        top,
        transform: showAbove ? "translateY(-100%)" : undefined,
      }}
    >
      <div className="mb-2 flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
        <span className="font-medium text-[var(--text-primary)]">
          {post.name || "Anonymous"}
        </span>
        {isOp && (
          <span className="rounded-[4px] bg-[var(--slate-anchor)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">
            OP
          </span>
        )}
        {post.id && (
          <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
            {post.id}
          </span>
        )}
        <span className="text-[var(--text-muted)]">·</span>
        <span className="text-[var(--text-muted)]">
          {formatRelativeTime(post.time)}
        </span>
        <span className="ml-auto font-mono-tabular text-[12px] text-[var(--text-muted)]">
          #{post.no}
        </span>
      </div>

      <div className="flex gap-3">
        {post.tim && post.ext && !post.filedeleted && (
          <img
            src={getThumbnailUrl(board, post.tim)}
            alt={post.filename || "Attachment"}
            className="h-20 w-20 shrink-0 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] object-cover"
          />
        )}
        <div className="min-w-0 max-h-56 overflow-hidden">
          <CommentBody tokens={node.tokens} />
        </div>
      </div>
    </div>
  );
}
