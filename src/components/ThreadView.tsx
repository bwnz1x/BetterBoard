import { useCallback, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  ExternalLink,
  Film,
  Image as ImageIcon,
  MessageSquare,
  RefreshCw,
  Users,
} from "lucide-react";
import { getThumbnailUrl, openExternalReply } from "../lib/api";
import {
  decodeHtmlEntities,
  formatFileSize,
  formatRelativeTime,
} from "../lib/parser";
import type { ThreadNode, ThreadSort, ThreadTree } from "../lib/types";
import { CommentBody } from "./CommentBody";
import { MediaLightbox } from "./MediaLightbox";
import { QuotePreviewCard } from "./QuotePreviewCard";
import { ThreadPost } from "./ThreadPost";

interface ThreadViewProps {
  board: string;
  threadId: number;
  tree: ThreadTree | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  archivedOrMissing: boolean;
  autoRefresh: boolean;
  secondsToRefresh: number;
  isSaved: boolean;
  onBack: () => void;
  onRefresh: () => void;
  onToggleAutoRefresh: () => void;
  onToggleSave: () => void;
  onNavigateThread: (board: string, threadId: number) => void;
}

export function ThreadView({
  board,
  threadId,
  tree,
  loading,
  refreshing,
  error,
  archivedOrMissing,
  autoRefresh,
  secondsToRefresh,
  isSaved,
  onBack,
  onRefresh,
  onToggleAutoRefresh,
  onToggleSave,
  onNavigateThread,
}: ThreadViewProps) {
  const [sort, setSort] = useState<ThreadSort>("newest");
  const [collapsedSet, setCollapsedSet] = useState<Set<number>>(new Set());
  const [hiddenSet, setHiddenSet] = useState<Set<number>>(new Set());
  const [copiedNo, setCopiedNo] = useState<number | null>(null);
  const [highlightedNo, setHighlightedNo] = useState<number | null>(null);
  const [lightboxPostNo, setLightboxPostNo] = useState<number | null>(null);
  const [hoveredQuote, setHoveredQuote] = useState<{
    postNo: number;
    rect: DOMRect;
  } | null>(null);

  const sortedTopLevel = useMemo(() => {
    if (!tree) return [];
    const list = [...tree.topLevelReplies];
    if (sort === "newest") {
      list.sort((a, b) => b.post.no - a.post.no);
    } else if (sort === "chronological") {
      list.sort((a, b) => a.post.no - b.post.no);
    } else if (sort === "most-replied") {
      list.sort(
        (a, b) =>
          b.descendantCount - a.descendantCount || b.post.no - a.post.no,
      );
    }
    return list;
  }, [tree, sort]);

  const handleToggleCollapse = useCallback((postNo: number) => {
    setCollapsedSet((prev) => {
      const next = new Set(prev);
      if (next.has(postNo)) next.delete(postNo);
      else next.add(postNo);
      return next;
    });
  }, []);

  const handleHidePost = useCallback((postNo: number) => {
    setHiddenSet((prev) => {
      const next = new Set(prev);
      if (next.has(postNo)) next.delete(postNo);
      else next.add(postNo);
      return next;
    });
  }, []);

  const handleCopyQuote = useCallback((postNo: number) => {
    navigator.clipboard?.writeText(`>>${postNo}`).catch(() => {});
    setCopiedNo(postNo);
    window.setTimeout(() => {
      setCopiedNo((cur) => (cur === postNo ? null : cur));
    }, 1400);
  }, []);

  const handleExternalReply = useCallback(
    (postNo?: number) => {
      openExternalReply(board, threadId, postNo).catch(() => {});
    },
    [board, threadId],
  );

  const handleQuoteHover = useCallback((postNo: number, rect: DOMRect) => {
    setHoveredQuote({ postNo, rect });
  }, []);

  const handleQuoteLeave = useCallback(() => {
    setHoveredQuote(null);
  }, []);

  const handleQuoteClick = useCallback(
    (postNo: number) => {
      setHoveredQuote(null);
      if (!tree) return;

      // Uncollapse any collapsed ancestors so the target is visible in the DOM.
      const toExpand: number[] = [];
      let cur: ThreadNode | undefined = tree.byNo.get(postNo);
      while (cur && cur.parentNo !== null) {
        toExpand.push(cur.parentNo);
        cur = tree.byNo.get(cur.parentNo);
      }
      if (toExpand.length > 0) {
        setCollapsedSet((prev) => {
          const next = new Set(prev);
          for (const id of toExpand) next.delete(id);
          return next;
        });
      }

      window.requestAnimationFrame(() => {
        const el = document.getElementById(`post-${postNo}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          setHighlightedNo(postNo);
          window.setTimeout(() => {
            setHighlightedNo((curNo) => (curNo === postNo ? null : curNo));
          }, 1000);
        }
      });
    },
    [tree],
  );

  const handleCollapseAll = useCallback(() => {
    if (!tree) return;
    if (collapsedSet.size > 0) {
      setCollapsedSet(new Set());
      return;
    }
    const allTopWithChildren = tree.topLevelReplies
      .filter((n) => n.children.length > 0)
      .map((n) => n.post.no);
    setCollapsedSet(new Set(allTopWithChildren));
  }, [tree, collapsedSet.size]);

  if (loading && !tree) {
    return (
      <div className="mx-auto max-w-[920px] px-6 py-8">
        <div className="space-y-4">
          <div className="h-7 w-72 rounded-[8px] bg-[var(--bg-surface)]" />
          <div className="h-44 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
          <div className="h-28 rounded-[10px] bg-[var(--bg-surface)]/60" />
          <div className="h-24 rounded-[10px] bg-[var(--bg-surface)]/40" />
        </div>
      </div>
    );
  }

  if (error && !tree) {
    return (
      <div className="mx-auto max-w-[920px] px-6 py-12">
        <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <p className="text-[15px] font-medium text-[var(--text-primary)]">
            Could not load thread /{board}/{threadId}
          </p>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            {error}
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--slate-anchor)] px-4 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--slate-anchor-hover)]"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-raised)] px-4 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
              <span>Back to /{board}/</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!tree) return null;

  const op = tree.op;
  const opPost = op.post;
  const opSubject = opPost.sub ? decodeHtmlEntities(opPost.sub) : "";
  const opHasMedia = Boolean(opPost.tim && opPost.ext && !opPost.filedeleted);
  const opIsVideo = opPost.ext === ".webm" || opPost.ext === ".mp4";
  const hoveredNode = hoveredQuote ? tree.byNo.get(hoveredQuote.postNo) : null;

  return (
    <div className="flex h-full flex-col">
      {/* Thread top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span className="font-mono-tabular">/{board}/</span>
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-[14.5px] font-medium text-[var(--text-primary)]">
              {opSubject || `Thread #${threadId}`}
            </h1>
          </div>

          {archivedOrMissing && (
            <span className="shrink-0 rounded-[4px] bg-[var(--danger)]/20 px-2 py-0.5 text-[12px] text-[var(--danger)]">
              404 / Archived
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12.5px] transition-colors duration-150 ${
              autoRefresh
                ? "border-[var(--border-strong)] bg-[var(--slate-anchor)]/70 text-[var(--text-primary)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
            title="Toggle 30s live auto-refresh"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                autoRefresh ? "bg-[var(--greentext)]" : "bg-[var(--text-muted)]"
              }`}
            />
            <span className="font-mono-tabular">
              {autoRefresh ? `${secondsToRefresh}s` : "Paused"}
            </span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-50"
            title="Refresh thread (R)"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={onToggleSave}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12.5px] transition-colors duration-150 ${
              isSaved
                ? "border-[var(--border-strong)] bg-[var(--slate-anchor)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            }`}
            title={isSaved ? "Remove bookmark" : "Bookmark thread"}
          >
            <Bookmark
              className="h-4 w-4"
              strokeWidth={1.5}
              fill={isSaved ? "currentColor" : "none"}
            />
            <span>{isSaved ? "Saved" : "Save"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleExternalReply()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--accent-ink)] transition-opacity duration-150 hover:opacity-90"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
            <span>Reply on 4chan</span>
          </button>
        </div>
      </header>

      {/* Scrollable thread body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[920px] px-6 py-6">
          {/* Anchored OP card */}
          <section
            id={`post-${opPost.no}`}
            className={`rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 transition-colors duration-150 ${
              highlightedNo === opPost.no ? "animate-post-flash" : ""
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
              <span className="rounded-[4px] bg-[var(--slate-anchor)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                OP
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {opPost.name || "Anonymous"}
              </span>
              {opPost.trip && (
                <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[11.5px] text-[var(--text-secondary)]">
                  {opPost.trip}
                </span>
              )}
              {opPost.id && (
                <span className="rounded-[4px] bg-[var(--slate-anchor)]/70 px-1.5 py-0.5 font-mono-tabular text-[11.5px] text-[var(--text-primary)]">
                  ID {opPost.id}
                </span>
              )}
              {opPost.country_name && (
                <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 text-[11.5px] text-[var(--text-secondary)]">
                  {opPost.country_name}
                </span>
              )}
              <span className="text-[var(--text-muted)]">·</span>
              <time
                dateTime={new Date(opPost.time * 1000).toISOString()}
                title={
                  opPost.now || new Date(opPost.time * 1000).toLocaleString()
                }
                className="text-[12px] text-[var(--text-muted)]"
              >
                {formatRelativeTime(opPost.time)}
              </time>
              <button
                type="button"
                onClick={() => handleCopyQuote(opPost.no)}
                className="ml-auto font-mono-tabular text-[12px] text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text-primary)]"
              >
                #{opPost.no}
              </button>
            </div>

            {opSubject && (
              <h2 className="mt-2 text-[20px] leading-[26px] font-semibold text-[var(--text-primary)]">
                {opSubject}
              </h2>
            )}

            <div className="mt-4 flex flex-col gap-4 sm:flex-row">
              {opHasMedia && opPost.tim && opPost.ext && (
                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setLightboxPostNo(opPost.no)}
                    className="group relative block overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-colors duration-150 hover:border-[var(--border-strong)]"
                  >
                    <img
                      src={getThumbnailUrl(board, opPost.tim)}
                      alt={opPost.filename || "OP media"}
                      className="max-h-72 max-w-[260px] object-cover"
                    />
                    {opIsVideo && (
                      <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-[4px] bg-[#0f1117]/85 px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-primary)]">
                        <Film className="h-3 w-3" strokeWidth={1.5} />
                        {opPost.ext.slice(1)}
                      </span>
                    )}
                  </button>
                  <div className="mt-1.5 max-w-[260px] truncate font-mono-tabular text-[11.5px] text-[var(--text-muted)]">
                    {opPost.filename}
                    {opPost.ext}
                    {opPost.w && opPost.h ? ` · ${opPost.w}×${opPost.h}` : ""}
                    {opPost.fsize ? ` · ${formatFileSize(opPost.fsize)}` : ""}
                  </div>
                </div>
              )}

              <div className="min-w-0 flex-1">
                <CommentBody
                  tokens={op.tokens}
                  onQuoteHover={handleQuoteHover}
                  onQuoteLeave={handleQuoteLeave}
                  onQuoteClick={handleQuoteClick}
                  onCrossBoardClick={onNavigateThread}
                />
              </div>
            </div>

            {/* OP backlinks */}
            {op.backlinkNos.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3">
                <span className="mr-1 text-[12px] text-[var(--text-muted)]">
                  Quoted by
                </span>
                {op.backlinkNos.slice(0, 14).map((replyNo) => (
                  <button
                    key={replyNo}
                    type="button"
                    onMouseEnter={(e) =>
                      handleQuoteHover(
                        replyNo,
                        e.currentTarget.getBoundingClientRect(),
                      )
                    }
                    onMouseLeave={handleQuoteLeave}
                    onClick={() => handleQuoteClick(replyNo)}
                    className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[11.5px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--slate-anchor)] hover:text-[var(--text-primary)]"
                  >
                    &gt;&gt;{replyNo}
                  </button>
                ))}
                {op.backlinkNos.length > 14 && (
                  <span className="font-mono-tabular text-[11.5px] text-[var(--text-muted)]">
                    +{op.backlinkNos.length - 14} more
                  </span>
                )}
              </div>
            )}

            {/* OP stats & actions */}
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-[12.5px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <MessageSquare
                  className="h-4 w-4 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
                {tree.totalReplies} replies
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <ImageIcon
                  className="h-4 w-4 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
                {tree.totalImages} media
              </span>
              {tree.uniquePosters > 0 && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users
                    className="h-4 w-4 text-[var(--text-muted)]"
                    strokeWidth={1.5}
                  />
                  {tree.uniquePosters} IDs
                </span>
              )}

              <button
                type="button"
                onClick={() => handleCopyQuote(opPost.no)}
                className="ml-auto inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                {copiedNo === opPost.no ? (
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
                    <span>Quote OP</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Replies toolbar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              {(
                [
                  { id: "newest", label: "Newest first" },
                  { id: "chronological", label: "Oldest first" },
                  { id: "most-replied", label: "Most replied" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSort(option.id)}
                  className={`h-7 rounded-[6px] px-2.5 text-[12.5px] transition-colors duration-150 ${
                    sort === option.id
                      ? "bg-[var(--slate-anchor)] font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCollapseAll}
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              {collapsedSet.size > 0 ? (
                <>
                  <ChevronsUpDown className="h-4 w-4" strokeWidth={1.5} />
                  <span>Expand all</span>
                </>
              ) : (
                <>
                  <ChevronsDownUp className="h-4 w-4" strokeWidth={1.5} />
                  <span>Collapse threads</span>
                </>
              )}
            </button>
          </div>

          {/* Threaded replies list */}
          {sortedTopLevel.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-[var(--text-muted)]">
              No replies yet
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {sortedTopLevel.map((node) => (
                <div key={node.post.no} className="py-1">
                  <ThreadPost
                    board={board}
                    threadId={threadId}
                    node={node}
                    collapsedSet={collapsedSet}
                    hiddenSet={hiddenSet}
                    copiedNo={copiedNo}
                    highlightedNo={highlightedNo}
                    onToggleCollapse={handleToggleCollapse}
                    onHidePost={handleHidePost}
                    onCopyQuote={handleCopyQuote}
                    onExternalReply={handleExternalReply}
                    onOpenMedia={setLightboxPostNo}
                    onQuoteHover={handleQuoteHover}
                    onQuoteLeave={handleQuoteLeave}
                    onQuoteClick={handleQuoteClick}
                    onCrossBoardClick={onNavigateThread}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Hover quote preview */}
      {hoveredQuote && hoveredNode && (
        <QuotePreviewCard
          board={board}
          node={hoveredNode}
          anchorRect={hoveredQuote.rect}
          isOp={hoveredNode.post.no === opPost.no}
        />
      )}

      {/* Full media lightbox */}
      {lightboxPostNo !== null && tree.mediaPosts.length > 0 && (
        <MediaLightbox
          board={board}
          mediaPosts={tree.mediaPosts}
          activePostNo={lightboxPostNo}
          onSelectPost={setLightboxPostNo}
          onClose={() => setLightboxPostNo(null)}
        />
      )}
    </div>
  );
}
