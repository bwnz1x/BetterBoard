import { memo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Film,
  Maximize2,
  MessageSquare,
  Minimize2,
  MinusCircle,
  PlusCircle,
} from "lucide-react";
import { getFullMediaUrl, getThumbnailUrl } from "../lib/api";
import { formatFileSize, formatRelativeTime } from "../lib/parser";
import type { RawPost, ThreadNode } from "../lib/types";
import { CommentBody, type QuoteHandlers } from "./CommentBody";

export interface ThreadPostCtx {
  board: string;
  collapsedSet: Set<number>;
  hiddenSet: Set<number>;
  unreadNos: Set<number>;
  copiedNo: number | null;
  highlightedNo: number | null;
  focusedPostNo: number | null;
  activePosterId: string | null;
  sfwMode: boolean;
  isFlat: boolean;
  onToggleCollapse: (no: number) => void;
  onHidePost: (no: number) => void;
  onCopyQuote: (no: number) => void;
  onExternalReply: (no: number) => void;
  onOpenMedia: (no: number) => void;
  onTogglePosterId: (id: string) => void;
  quotes: QuoteHandlers;
}

const PALETTE = ["#3a4154", "#384556", "#413d54", "#36464f", "#46404d", "#3c4749"];
const posterTint = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
};
const avatarLabel = (p: RawPost) =>
  p.id ? p.id.slice(0, 2).toUpperCase() : p.name && p.name !== "Anonymous" ? p.name.slice(0, 2).toUpperCase() : String(p.no).slice(-2);

export function PostMeta({
  post,
  isOp,
  activePosterId,
  onTogglePosterId,
  onCopyQuote,
  alignNoRight,
}: {
  post: RawPost;
  isOp?: boolean;
  activePosterId?: string | null;
  onTogglePosterId?: (id: string) => void;
  onCopyQuote: (no: number) => void;
  alignNoRight?: boolean;
}) {
  const isPosterFiltered = Boolean(post.id && activePosterId === post.id);
  return (
    <>
      {isOp && <span className="rounded-[4px] bg-[var(--slate-anchor)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">OP</span>}
      <span className="font-medium text-[var(--text-primary)]">{post.name || "Anonymous"}</span>
      {post.trip && (
        <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[12px] text-[var(--text-secondary)]">
          {post.trip}
        </span>
      )}
      {post.id && (
        <button
          type="button"
          onClick={() => onTogglePosterId?.(post.id!)}
          title={isPosterFiltered ? "Clear poster ID filter" : `Filter posts by ID ${post.id}`}
          className={`rounded-[4px] border px-1.5 py-0.5 font-mono-tabular text-[12px] transition-colors duration-150 ${
            isPosterFiltered
              ? "border-[var(--accent)] bg-[var(--slate-anchor)] text-[var(--accent)]"
              : "border-transparent bg-[var(--slate-anchor)]/70 text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--slate-anchor)]"
          }`}
        >
          ID {post.id}
        </button>
      )}
      {post.capcode && (
        <span className="rounded-[4px] bg-[var(--danger)]/20 px-1.5 py-0.5 text-[12px] font-medium text-[var(--danger)]">
          {post.capcode}
        </span>
      )}
      {post.country_name && (
        <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 text-[12px] text-[var(--text-secondary)]">
          {post.country_name}
        </span>
      )}
      <span className="text-[var(--text-muted)]">·</span>
      <time
        dateTime={new Date(post.time * 1000).toISOString()}
        title={post.now || new Date(post.time * 1000).toLocaleString()}
        className="text-[12px] text-[var(--text-muted)]"
      >
        {formatRelativeTime(post.time)}
      </time>
      <button
        type="button"
        onClick={() => onCopyQuote(post.no)}
        title="Copy quote reference"
        className={`${alignNoRight ? "ml-auto " : ""}font-mono-tabular text-[12px] text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text-primary)]`}
      >
        #{post.no}
      </button>
    </>
  );
}

export function MediaThumb({
  board,
  post,
  isOp,
  sfwMode,
  onOpen,
}: {
  board: string;
  post: RawPost;
  isOp?: boolean;
  sfwMode?: boolean;
  onOpen: (no: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!post.tim || !post.ext || post.filedeleted) return null;
  const isVideo = post.ext === ".webm" || post.ext === ".mp4";
  const fullUrl = getFullMediaUrl(board, post.tim, post.ext);
  const meta = [post.w && post.h ? `${post.w}×${post.h}` : "", formatFileSize(post.fsize)].filter(Boolean).join(" · ");

  if (expanded) {
    return (
      <div className={isOp ? "w-full" : "mt-3 w-full"}>
        <div className="mb-2 flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
          <div className="min-w-0 truncate font-mono-tabular">
            <span className="text-[var(--text-secondary)]">
              {post.filename}
              {post.ext}
            </span>
            {meta ? ` · ${meta}` : ""}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onOpen(post.no)}
              title="Open in lightbox"
              className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Lightbox</span>
            </button>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              title="Collapse media"
              className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Collapse</span>
            </button>
          </div>
        </div>
        {isVideo ? (
          <video
            src={fullUrl}
            controls
            autoPlay
            loop
            className="max-h-[70vh] max-w-full rounded-[10px] border border-[var(--border-subtle)] bg-black"
          />
        ) : (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            title="Click to collapse"
            className="block max-w-full cursor-zoom-out overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]"
          >
            <img src={fullUrl} alt={post.filename || "Attachment"} className="max-h-[75vh] max-w-full object-contain" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={isOp ? "shrink-0" : "mt-3 flex items-start gap-3"}>
      <div className={`group/media relative ${isOp ? "inline-block" : "shrink-0"}`}>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          title="Click to expand inline"
          className={`relative block overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-colors duration-150 hover:border-[var(--border-strong)] ${
            isOp ? "rounded-[10px]" : "rounded-[8px]"
          }`}
        >
          <img
            src={getThumbnailUrl(board, post.tim)}
            alt={post.filename || "Attachment"}
            loading={isOp ? undefined : "lazy"}
            className={`${isOp ? "max-h-72 max-w-[260px]" : "max-h-48 max-w-[220px]"} object-cover ${sfwMode ? "sfw-blur" : ""}`}
          />
          {isVideo && (
            <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-[4px] bg-[#0f1117]/85 px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-primary)]">
              <Film className="h-3.5 w-3.5" strokeWidth={1.5} />
              {post.ext.slice(1)}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(post.no);
          }}
          title="Open in lightbox"
          aria-label="Open in lightbox"
          className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--border-strong)] bg-[#11141c]/85 text-[var(--text-primary)] opacity-0 transition-opacity duration-150 group-hover/media:opacity-100 hover:bg-[var(--slate-anchor)]"
        >
          <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>
      {isOp ? (
        <div className="mt-2 flex max-w-[260px] items-center justify-between gap-2 font-mono-tabular text-[12px] text-[var(--text-muted)]">
          <span className="truncate">
            {post.filename}
            {post.ext}
            {meta ? ` · ${meta}` : ""}
          </span>
        </div>
      ) : (
        <div className="min-w-0 pt-0.5 text-[12px] text-[var(--text-muted)]">
          <div className="max-w-[240px] truncate text-[var(--text-secondary)]">
            {post.filename}
            {post.ext}
          </div>
          <div className="mt-1 font-mono-tabular">{meta}</div>
          <button
            type="button"
            onClick={() => onOpen(post.no)}
            className="mt-1.5 inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[12px] text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Lightbox</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function Backlinks({
  nos,
  quotes,
  limit,
  label,
  variant = "post",
}: {
  nos: number[];
  quotes: QuoteHandlers;
  limit?: number;
  label?: string;
  variant?: "op" | "post";
}) {
  if (!nos.length) return null;
  const cls = `rounded-[4px] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono-tabular text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)] ${
    variant === "op" ? "bg-[var(--bg-raised)]" : "bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
  }`;
  return (
    <div
      className={
        variant === "op"
          ? "mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3"
          : "mt-2 flex flex-wrap items-center gap-1.5"
      }
    >
      {label && <span className="mr-1 text-[12px] text-[var(--text-muted)]">{label}</span>}
      {(limit ? nos.slice(0, limit) : nos).map((no) => (
        <button
          key={no}
          type="button"
          onMouseEnter={(e) => quotes.onQuoteHover?.(no, e.currentTarget.getBoundingClientRect())}
          onMouseLeave={quotes.onQuoteLeave}
          onClick={() => quotes.onQuoteClick?.(no)}
          className={cls}
        >
          &gt;&gt;{no}
        </button>
      ))}
      {limit && nos.length > limit && (
        <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">+{nos.length - limit} more</span>
      )}
    </div>
  );
}

export function CopyQuoteBtn({
  copied,
  label,
  onClick,
  className,
}: {
  copied: boolean;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] ${className ?? ""}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--greentext)]" strokeWidth={1.5} />
          <span className="text-[var(--greentext)]">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export const ThreadPost = memo(function ThreadPost({ node, ctx }: { node: ThreadNode; ctx: ThreadPostCtx }) {
  const { post } = node;
  const isCollapsed = !ctx.isFlat && ctx.collapsedSet.has(post.no);
  const hasChildren = !ctx.isFlat && node.children.length > 0;
  const isUnread = ctx.unreadNos.has(post.no) || node.isNew;
  const isFocused = ctx.focusedPostNo === post.no;

  if (ctx.hiddenSet.has(post.no)) {
    return (
      <div id={`post-${post.no}`} className="flex items-center gap-2 py-2 text-[12px] text-[var(--text-muted)]">
        <span className="font-mono-tabular">#{post.no}</span>
        <span>Hidden</span>
        <button type="button" onClick={() => ctx.onHidePost(post.no)} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
          Show
        </button>
      </div>
    );
  }

  const btn =
    "inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]";

  return (
    <article
      id={`post-${post.no}`}
      className={`group/post relative rounded-[10px] px-2 transition-colors duration-150 ${
        ctx.highlightedNo === post.no ? "animate-post-flash" : ""
      } ${isFocused ? "bg-[var(--bg-surface)]/70 ring-1 ring-[var(--border-strong)]" : ""}`}
    >
      <div className="flex gap-3 pt-3">
        <div className="flex w-7 shrink-0 flex-col items-center">
          <button
            type="button"
            onClick={() => !ctx.isFlat && ctx.onToggleCollapse(post.no)}
            title={ctx.isFlat ? `#${post.no}` : isCollapsed ? "Expand branch" : "Collapse branch"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] font-mono-tabular text-[11px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--slate-rail-hover)]"
            style={{ backgroundColor: posterTint(post.id || post.trip || post.name || String(post.no)) }}
          >
            {avatarLabel(post)}
          </button>
          {!isCollapsed && hasChildren && (
            <button
              type="button"
              onClick={() => ctx.onToggleCollapse(post.no)}
              aria-label={`Collapse replies to #${post.no}`}
              className="group/rail mt-2 flex w-6 flex-1 cursor-pointer flex-col items-center pb-2"
            >
              <span className="w-[2px] flex-1 rounded-full bg-[var(--slate-rail)] transition-colors duration-150 group-hover/rail:bg-[var(--slate-rail-hover)]" />
              <MinusCircle
                className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-colors duration-150 group-hover/rail:text-[var(--text-primary)]"
                strokeWidth={1.5}
              />
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 pb-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-[18px]">
            <PostMeta
              post={post}
              activePosterId={ctx.activePosterId}
              onTogglePosterId={ctx.onTogglePosterId}
              onCopyQuote={ctx.onCopyQuote}
            />
            {isUnread && (
              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent)]" title="New since last refresh">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                New
              </span>
            )}
            {isCollapsed && (
              <button
                type="button"
                onClick={() => ctx.onToggleCollapse(post.no)}
                className="ml-1 inline-flex items-center gap-1 rounded-[6px] bg-[var(--bg-raised)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
              >
                <PlusCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="tabular-nums">
                  {node.descendantCount > 0 ? `Expand (${node.descendantCount + 1})` : "Expand"}
                </span>
              </button>
            )}
          </div>
          {!isCollapsed && (
            <>
              <MediaThumb board={ctx.board} post={post} sfwMode={ctx.sfwMode} onOpen={ctx.onOpenMedia} />
              <div className="mt-2">
                <CommentBody tokens={node.tokens} {...ctx.quotes} />
              </div>
              <Backlinks nos={node.backlinkNos} quotes={ctx.quotes} />
              <div className="mt-2 flex flex-wrap items-center gap-1 text-[12px] text-[var(--text-muted)]">
                <button type="button" onClick={() => ctx.onExternalReply(post.no)} className={btn}>
                  <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="tabular-nums">
                    {node.backlinkNos.length > 0
                      ? `${node.backlinkNos.length} ${node.backlinkNos.length === 1 ? "reply" : "replies"}`
                      : "Reply"}
                  </span>
                </button>
                <CopyQuoteBtn copied={ctx.copiedNo === post.no} label="Quote" onClick={() => ctx.onCopyQuote(post.no)} />
                <button
                  type="button"
                  onClick={() => ctx.onExternalReply(post.no)}
                  className={btn}
                  title={`Open #${post.no} on 4chan`}
                >
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>4chan</span>
                </button>
                <button
                  type="button"
                  onClick={() => ctx.onHidePost(post.no)}
                  className={`${btn} opacity-0 transition-[opacity,background-color,color] group-hover/post:opacity-100`}
                  title="Hide post"
                >
                  <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Hide</span>
                </button>
              </div>
              {hasChildren && (
                <div className={node.depth < 6 ? "mt-1" : "mt-1 -ml-4"}>
                  {node.children.map((child) => (
                    <ThreadPost key={child.post.no} node={child} ctx={ctx} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
});
