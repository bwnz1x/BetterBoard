import { memo } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Film,
  MessageSquare,
  MinusCircle,
  PlusCircle,
} from "lucide-react";
import { getThumbnailUrl } from "../lib/api";
import { formatFileSize, formatRelativeTime } from "../lib/parser";
import type { ThreadNode } from "../lib/types";
import { CommentBody } from "./CommentBody";

interface ThreadPostProps {
  board: string;
  threadId: number;
  node: ThreadNode;
  collapsedSet: Set<number>;
  hiddenSet: Set<number>;
  copiedNo: number | null;
  highlightedNo: number | null;
  onToggleCollapse: (postNo: number) => void;
  onHidePost: (postNo: number) => void;
  onCopyQuote: (postNo: number) => void;
  onExternalReply: (postNo: number) => void;
  onOpenMedia: (postNo: number) => void;
  onQuoteHover: (postNo: number, rect: DOMRect) => void;
  onQuoteLeave: () => void;
  onQuoteClick: (postNo: number) => void;
  onCrossBoardClick: (board: string, threadId: number) => void;
}

const MAX_VISUAL_DEPTH = 6;

function avatarLabel(node: ThreadNode): string {
  const { post } = node;
  if (post.id) return post.id.slice(0, 2).toUpperCase();
  if (post.name && post.name !== "Anonymous") {
    return post.name.slice(0, 2).toUpperCase();
  }
  return String(post.no).slice(-2);
}

function posterTint(seed: string): string {
  // Subtle muted slate-tinted hues derived from #3a4154 so avatars stay cohesive.
  const palette = [
    "#3a4154",
    "#384556",
    "#413d54",
    "#36464f",
    "#46404d",
    "#3c4749",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

export const ThreadPost = memo(function ThreadPost({
  board,
  threadId,
  node,
  collapsedSet,
  hiddenSet,
  copiedNo,
  highlightedNo,
  onToggleCollapse,
  onHidePost,
  onCopyQuote,
  onExternalReply,
  onOpenMedia,
  onQuoteHover,
  onQuoteLeave,
  onQuoteClick,
  onCrossBoardClick,
}: ThreadPostProps) {
  const { post } = node;
  const isCollapsed = collapsedSet.has(post.no);
  const isHidden = hiddenSet.has(post.no);
  const isHighlighted = highlightedNo === post.no;
  const hasChildren = node.children.length > 0;
  const hasMedia = Boolean(post.tim && post.ext && !post.filedeleted);
  const isVideo = post.ext === ".webm" || post.ext === ".mp4";

  if (isHidden) {
    return (
      <div
        id={`post-${post.no}`}
        className="flex items-center gap-2 py-2 text-[12px] text-[var(--text-muted)]"
      >
        <span className="font-mono-tabular">#{post.no}</span>
        <span>Hidden</span>
        <button
          type="button"
          onClick={() => onHidePost(post.no)}
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Show
        </button>
      </div>
    );
  }

  const avatarSeed = post.id || post.trip || post.name || String(post.no);
  const shouldIndentChildren = node.depth < MAX_VISUAL_DEPTH;

  return (
    <article
      id={`post-${post.no}`}
      className={`group/post relative rounded-[10px] transition-colors duration-150 ${
        isHighlighted ? "animate-post-flash" : ""
      }`}
    >
      <div className="flex gap-3 pt-3">
        {/* Left gutter: avatar disc + vertical thread rail */}
        <div className="flex w-7 shrink-0 flex-col items-center">
          <button
            type="button"
            onClick={() => onToggleCollapse(post.no)}
            title={isCollapsed ? "Expand branch" : "Collapse branch"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] font-mono-tabular text-[11px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--slate-rail-hover)]"
            style={{ backgroundColor: posterTint(avatarSeed) }}
          >
            {avatarLabel(node)}
          </button>

          {!isCollapsed && hasChildren && (
            <button
              type="button"
              onClick={() => onToggleCollapse(post.no)}
              aria-label={`Collapse replies to #${post.no}`}
              className="group/rail mt-1.5 flex w-6 flex-1 cursor-pointer flex-col items-center pb-2"
            >
              <span className="w-[1.5px] flex-1 rounded-full bg-[var(--slate-rail)] transition-colors duration-150 group-hover/rail:bg-[var(--slate-rail-hover)]" />
              <MinusCircle
                className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-colors duration-150 group-hover/rail:text-[var(--text-primary)]"
                strokeWidth={1.5}
              />
            </button>
          )}
        </div>

        {/* Right column: header, media, body, action bar, nested children */}
        <div className="min-w-0 flex-1 pb-2">
          {/* Header row */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-[18px]">
            <span className="font-medium text-[var(--text-primary)]">
              {post.name || "Anonymous"}
            </span>

            {post.trip && (
              <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[11.5px] text-[var(--text-secondary)]">
                {post.trip}
              </span>
            )}

            {post.id && (
              <span className="rounded-[4px] bg-[var(--slate-anchor)]/70 px-1.5 py-0.5 font-mono-tabular text-[11.5px] text-[var(--text-primary)]">
                ID {post.id}
              </span>
            )}

            {post.capcode && (
              <span className="rounded-[4px] bg-[var(--danger)]/20 px-1.5 py-0.5 text-[11.5px] font-medium text-[var(--danger)]">
                {post.capcode}
              </span>
            )}

            {post.country_name && (
              <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 text-[11.5px] text-[var(--text-secondary)]">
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
              className="font-mono-tabular text-[12px] text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text-primary)]"
            >
              #{post.no}
            </button>

            {node.isNew && (
              <span
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--accent)]"
                title="New since last refresh"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                New
              </span>
            )}

            {isCollapsed && (
              <button
                type="button"
                onClick={() => onToggleCollapse(post.no)}
                className="ml-1 inline-flex items-center gap-1 rounded-[6px] bg-[var(--bg-raised)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
              >
                <PlusCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="tabular-nums">
                  {node.descendantCount > 0
                    ? `Expand (${node.descendantCount + 1})`
                    : "Expand"}
                </span>
              </button>
            )}
          </div>

          {!isCollapsed && (
            <>
              {/* Media attachment */}
              {hasMedia && post.tim && post.ext && (
                <div className="mt-2.5 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenMedia(post.no)}
                    className="group/media relative overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-colors duration-150 hover:border-[var(--border-strong)]"
                  >
                    <img
                      src={getThumbnailUrl(board, post.tim)}
                      alt={post.filename || "Attachment"}
                      loading="lazy"
                      className="max-h-48 max-w-[220px] object-cover"
                    />
                    {isVideo && (
                      <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-[4px] bg-[#0f1117]/85 px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-primary)]">
                        <Film className="h-3 w-3" strokeWidth={1.5} />
                        {post.ext.slice(1)}
                      </span>
                    )}
                  </button>
                  <div className="min-w-0 pt-0.5 text-[12px] text-[var(--text-muted)]">
                    <div className="max-w-[240px] truncate text-[var(--text-secondary)]">
                      {post.filename}
                      {post.ext}
                    </div>
                    <div className="mt-0.5 font-mono-tabular">
                      {post.w && post.h ? `${post.w}×${post.h}` : ""}
                      {post.fsize ? ` · ${formatFileSize(post.fsize)}` : ""}
                    </div>
                  </div>
                </div>
              )}

              {/* Comment text */}
              <div className="mt-2">
                <CommentBody
                  tokens={node.tokens}
                  onQuoteHover={onQuoteHover}
                  onQuoteLeave={onQuoteLeave}
                  onQuoteClick={onQuoteClick}
                  onCrossBoardClick={onCrossBoardClick}
                />
              </div>

              {/* Backlinks row (posts quoting this post) */}
              {node.backlinkNos.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {node.backlinkNos.map((replyNo) => (
                    <button
                      key={replyNo}
                      type="button"
                      onMouseEnter={(e) =>
                        onQuoteHover(
                          replyNo,
                          e.currentTarget.getBoundingClientRect(),
                        )
                      }
                      onMouseLeave={onQuoteLeave}
                      onClick={() => onQuoteClick(replyNo)}
                      className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[11.5px] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
                    >
                      &gt;&gt;{replyNo}
                    </button>
                  ))}
                </div>
              )}

              {/* Reddit-style quiet action bar */}
              <div className="mt-2 flex flex-wrap items-center gap-1 text-[12.5px] text-[var(--text-muted)]">
                <button
                  type="button"
                  onClick={() => onExternalReply(post.no)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                >
                  <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="tabular-nums">
                    {node.backlinkNos.length > 0
                      ? `${node.backlinkNos.length} ${node.backlinkNos.length === 1 ? "reply" : "replies"}`
                      : "Reply"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onCopyQuote(post.no)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                >
                  {copiedNo === post.no ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-[var(--greentext)]"
                        strokeWidth={1.5}
                      />
                      <span className="text-[var(--greentext)]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Quote</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onExternalReply(post.no)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  title={`Open #${post.no} on 4chan`}
                >
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>4chan</span>
                </button>

                <button
                  type="button"
                  onClick={() => onHidePost(post.no)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 opacity-0 transition-[opacity,background-color,color] duration-150 group-hover/post:opacity-100 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  title="Hide post"
                >
                  <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Hide</span>
                </button>
              </div>

              {/* Nested children */}
              {hasChildren && (
                <div className={shouldIndentChildren ? "mt-1" : "mt-1 -ml-4"}>
                  {node.children.map((child) => (
                    <ThreadPost
                      key={child.post.no}
                      board={board}
                      threadId={threadId}
                      node={child}
                      collapsedSet={collapsedSet}
                      hiddenSet={hiddenSet}
                      copiedNo={copiedNo}
                      highlightedNo={highlightedNo}
                      onToggleCollapse={onToggleCollapse}
                      onHidePost={onHidePost}
                      onCopyQuote={onCopyQuote}
                      onExternalReply={onExternalReply}
                      onOpenMedia={onOpenMedia}
                      onQuoteHover={onQuoteHover}
                      onQuoteLeave={onQuoteLeave}
                      onQuoteClick={onQuoteClick}
                      onCrossBoardClick={onCrossBoardClick}
                    />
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
