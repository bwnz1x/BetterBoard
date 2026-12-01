import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  Image as ImageIcon,
  LayoutGrid,
  List,
  MessageSquare,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { getThumbnailUrl, openExternalReply } from "../lib/api";
import { decodeHtmlEntities, formatRelativeTime } from "../lib/parser";
import {
  collectAllReplies,
  countPosterPosts,
  isFilterActive,
  nodeMatchesFilter,
  sortFlatReplies,
} from "../lib/threadFilter";
import type { ThreadFilterState, ThreadLayout, ThreadNode, ThreadSort, ThreadTree } from "../lib/types";
import { CommentBody } from "./CommentBody";
import { MediaGallery } from "./MediaGallery";
import { MediaLightbox } from "./MediaLightbox";
import { Backlinks, CopyQuoteBtn, MediaThumb, PostMeta, ThreadPost, type ThreadPostCtx } from "./ThreadPost";

interface Props {
  board: string;
  threadId: number;
  tree: ThreadTree | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  archivedOrMissing: boolean;
  autoRefresh: boolean;
  secondsToRefresh: number;
  unreadNos: Set<number>;
  isSaved: boolean;
  layout: ThreadLayout;
  sfwMode: boolean;
  sidebarCollapsed: boolean;
  canBack: boolean;
  canForward: boolean;
  onChangeLayout: (layout: ThreadLayout) => void;
  onToggleSfw: () => void;
  onExpandSidebar: () => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onBackToCatalog: () => void;
  onRefresh: () => void;
  onToggleAutoRefresh: () => void;
  onMarkUnreadRead: () => void;
  onToggleSave: () => void;
  onNavigateThread: (board: string, threadId: number) => void;
}

const toggleInSet = (setFn: React.Dispatch<React.SetStateAction<Set<number>>>, id: number) =>
  setFn((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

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
  unreadNos,
  isSaved,
  layout,
  sfwMode,
  sidebarCollapsed,
  canBack,
  canForward,
  onChangeLayout,
  onToggleSfw,
  onExpandSidebar,
  onGoBack,
  onGoForward,
  onBackToCatalog,
  onRefresh,
  onToggleAutoRefresh,
  onMarkUnreadRead,
  onToggleSave,
  onNavigateThread,
}: Props) {
  const [sort, setSort] = useState<ThreadSort>("newest");
  const [filter, setFilter] = useState<ThreadFilterState>({ query: "", mediaOnly: false, posterId: null });
  const [collapsedSet, setCollapsedSet] = useState<Set<number>>(new Set());
  const [hiddenSet, setHiddenSet] = useState<Set<number>>(new Set());
  const [copiedNo, setCopiedNo] = useState<number | null>(null);
  const [highlightedNo, setHighlightedNo] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [lightboxPostNo, setLightboxPostNo] = useState<number | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [hoveredQuote, setHoveredQuote] = useState<{ postNo: number; rect: DOMRect } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFilter({ query: "", mediaOnly: false, posterId: null });
    setCollapsedSet(new Set());
    setHiddenSet(new Set());
    setFocusedIndex(-1);
    setLightboxPostNo(null);
    setGalleryOpen(false);
    setHoveredQuote(null);
  }, [board, threadId]);

  const filtering = isFilterActive(filter);
  const effectiveFlat = layout === "flat" || filtering;

  const visibleNodes = useMemo(() => {
    if (!tree) return [];
    if (effectiveFlat) {
      const all = collectAllReplies(tree);
      const matched = filtering ? all.filter((n) => nodeMatchesFilter(n, filter)) : all;
      return sortFlatReplies(matched, sort);
    }
    const list = [...tree.topLevelReplies];
    if (sort === "newest") list.sort((a, b) => b.post.no - a.post.no);
    else if (sort === "chronological") list.sort((a, b) => a.post.no - b.post.no);
    else list.sort((a, b) => b.descendantCount - a.descendantCount || b.post.no - a.post.no);
    return list;
  }, [tree, effectiveFlat, filtering, filter, sort]);

  const focusedPostNo = focusedIndex >= 0 && focusedIndex < visibleNodes.length ? visibleNodes[focusedIndex].post.no : null;

  const onToggleCollapse = useCallback((no: number) => toggleInSet(setCollapsedSet, no), []);
  const onHidePost = useCallback((no: number) => toggleInSet(setHiddenSet, no), []);
  const onTogglePosterId = useCallback((id: string) => {
    setFilter((prev) => ({ ...prev, posterId: prev.posterId === id ? null : id }));
  }, []);

  const onCopyQuote = useCallback((no: number) => {
    navigator.clipboard?.writeText(`>>${no}`).catch(() => {});
    setCopiedNo(no);
    window.setTimeout(() => setCopiedNo((cur) => (cur === no ? null : cur)), 1400);
  }, []);

  const onExternalReply = useCallback((no?: number) => {
    openExternalReply(board, threadId, no).catch(() => {});
  }, [board, threadId]);

  const onQuoteHover = useCallback((postNo: number, rect: DOMRect) => setHoveredQuote({ postNo, rect }), []);
  const onQuoteLeave = useCallback(() => setHoveredQuote(null), []);

  const jumpToPost = useCallback(
    (postNo: number) => {
      setHoveredQuote(null);
      if (!tree) return;
      if (filtering) {
        const target = tree.byNo.get(postNo);
        if (target && !nodeMatchesFilter(target, filter) && postNo !== tree.op.post.no) {
          setFilter({ query: "", mediaOnly: false, posterId: null });
        }
      }
      const toExpand: number[] = [];
      for (let cur = tree.byNo.get(postNo); cur?.parentNo != null; cur = tree.byNo.get(cur.parentNo)) {
        toExpand.push(cur.parentNo);
      }
      if (toExpand.length) {
        setCollapsedSet((prev) => {
          const next = new Set(prev);
          toExpand.forEach((id) => next.delete(id));
          return next;
        });
      }
      window.requestAnimationFrame(() => {
        const el = document.getElementById(`post-${postNo}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          setHighlightedNo(postNo);
          window.setTimeout(() => setHighlightedNo((cur) => (cur === postNo ? null : cur)), 1000);
        }
      });
    },
    [tree, filtering, filter],
  );

  const handleJumpToUnread = useCallback(() => {
    if (unreadNos.size === 0) return;
    const oldestUnread = Math.min(...Array.from(unreadNos));
    jumpToPost(oldestUnread);
    onMarkUnreadRead();
  }, [unreadNos, jumpToPost, onMarkUnreadRead]);

  useEffect(() => {
    if (focusedPostNo == null) return;
    const el = document.getElementById(`post-${focusedPostNo}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [focusedPostNo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (lightboxPostNo !== null || galleryOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape" && e.target === searchRef.current) {
          e.preventDefault();
          searchRef.current?.blur();
        }
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if ((e.key === "g" || e.key === "G") && tree && tree.mediaPosts.length > 0) {
        e.preventDefault();
        setGalleryOpen(true);
      } else if (e.key === "j" && visibleNodes.length > 0) {
        e.preventDefault();
        setFocusedIndex((prev) => Math.min(visibleNodes.length - 1, prev + 1));
      } else if (e.key === "k" && visibleNodes.length > 0) {
        e.preventDefault();
        setFocusedIndex((prev) => Math.max(0, prev <= 0 ? 0 : prev - 1));
      } else if (e.key === "x" && focusedPostNo !== null && !effectiveFlat) {
        e.preventDefault();
        onToggleCollapse(focusedPostNo);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxPostNo, galleryOpen, tree, visibleNodes.length, focusedPostNo, effectiveFlat, onToggleCollapse]);

  const onCollapseAll = () => {
    if (!tree) return;
    setCollapsedSet((prev) =>
      prev.size > 0
        ? new Set()
        : new Set(tree.topLevelReplies.filter((n) => n.children.length > 0).map((n) => n.post.no)),
    );
  };

  const quotes = useMemo(
    () => ({ onQuoteHover, onQuoteLeave, onQuoteClick: jumpToPost, onCrossBoardClick: onNavigateThread }),
    [onQuoteHover, onQuoteLeave, jumpToPost, onNavigateThread],
  );

  const postCtx = useMemo<ThreadPostCtx>(
    () => ({
      board,
      collapsedSet,
      hiddenSet,
      unreadNos,
      copiedNo,
      highlightedNo,
      focusedPostNo,
      activePosterId: filter.posterId,
      sfwMode,
      isFlat: effectiveFlat,
      onToggleCollapse,
      onHidePost,
      onCopyQuote,
      onExternalReply,
      onOpenMedia: setLightboxPostNo,
      onTogglePosterId,
      quotes,
    }),
    [
      board,
      collapsedSet,
      hiddenSet,
      unreadNos,
      copiedNo,
      highlightedNo,
      focusedPostNo,
      filter.posterId,
      sfwMode,
      effectiveFlat,
      onToggleCollapse,
      onHidePost,
      onCopyQuote,
      onExternalReply,
      onTogglePosterId,
      quotes,
    ],
  );

  if (loading && !tree) {
    return (
      <div className="mx-auto w-full max-w-[1040px] space-y-4 px-6 py-8">
        <div className="h-7 w-72 rounded-[8px] bg-[var(--bg-surface)]" />
        <div className="h-44 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        <div className="h-28 rounded-[10px] bg-[var(--bg-surface)]/60" />
        <div className="h-24 rounded-[10px] bg-[var(--bg-surface)]/40" />
      </div>
    );
  }

  if (error && !tree) {
    return (
      <div className="mx-auto w-full max-w-[1040px] px-6 py-12">
        <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <p className="text-[15px] font-medium text-[var(--text-primary)]">
            Could not load thread /{board}/{threadId}
          </p>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{error}</p>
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
              onClick={onBackToCatalog}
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

  const { op } = tree;
  const opPost = op.post;
  const opSubject = opPost.sub ? decodeHtmlEntities(opPost.sub) : "";
  const hoveredNode = hoveredQuote ? tree.byNo.get(hoveredQuote.postNo) : null;
  const posterCount = filter.posterId ? countPosterPosts(tree, filter.posterId) : 0;

  const iconBtn =
    "inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40 active:scale-[0.98]";
  const headerBtn =
    "inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] active:scale-[0.98]";

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 px-6">
        <div className="flex min-w-0 items-center gap-2">
          {sidebarCollapsed && (
            <button type="button" onClick={onExpandSidebar} title="Expand sidebar ([)" aria-label="Expand sidebar" className={iconBtn}>
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
          <div className="flex items-center gap-1">
            <button type="button" onClick={onGoBack} disabled={!canBack} title="Back (Alt+Left)" aria-label="Go back" className={iconBtn}>
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button type="button" onClick={onGoForward} disabled={!canForward} title="Forward (Alt+Right)" aria-label="Go forward" className={iconBtn}>
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          <button type="button" onClick={onBackToCatalog} title="Return to board catalog (Esc)" className={headerBtn}>
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span className="font-mono-tabular">/{board}/</span>
          </button>
          <h1 className="min-w-0 truncate text-[15px] font-medium text-[var(--text-primary)]">
            {opSubject || `Thread #${threadId}`}
          </h1>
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
            title="Toggle 30s live auto-refresh"
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[13px] transition-colors duration-150 ${
              autoRefresh
                ? "border-[var(--border-strong)] bg-[var(--slate-anchor)]/70 text-[var(--text-primary)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${autoRefresh ? "bg-[var(--greentext)]" : "bg-[var(--text-muted)]"}`} />
            <span className="font-mono-tabular">{autoRefresh ? `${secondsToRefresh}s` : "Paused"}</span>
          </button>
          <button type="button" onClick={onRefresh} disabled={refreshing} className={`${headerBtn} disabled:opacity-50`} title="Refresh thread (R)">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.5} />
            <span className="hidden xl:inline">Refresh</span>
          </button>
          {tree.mediaPosts.length > 0 && (
            <button type="button" onClick={() => setGalleryOpen(true)} title="Open thread media gallery (G)" className={headerBtn}>
              <LayoutGrid className="h-4 w-4" strokeWidth={1.5} />
              <span className="font-mono-tabular">{tree.mediaPosts.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSfw}
            title={sfwMode ? "Disable thumbnail blur (B)" : "Blur thumbnails until hover (B)"}
            aria-label="Toggle thumbnail blur"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] border transition-colors duration-150 active:scale-[0.98] ${
              sfwMode
                ? "border-[var(--border-strong)] bg-[var(--slate-anchor)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            }`}
          >
            {sfwMode ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
          </button>
          <button
            type="button"
            onClick={onToggleSave}
            title={isSaved ? "Remove bookmark" : "Bookmark thread"}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[13px] transition-colors duration-150 active:scale-[0.98] ${
              isSaved
                ? "border-[var(--border-strong)] bg-[var(--slate-anchor)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bookmark className="h-4 w-4" strokeWidth={1.5} fill={isSaved ? "currentColor" : "none"} />
            <span className="hidden lg:inline">{isSaved ? "Saved" : "Save"}</span>
          </button>
          <button
            type="button"
            onClick={() => onExternalReply()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--accent-ink)] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
            <span>Reply on 4chan</span>
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1040px] px-6 py-6">
          <section
            id={`post-${opPost.no}`}
            className={`rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 transition-colors duration-150 ${
              highlightedNo === opPost.no ? "animate-post-flash" : ""
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
              <PostMeta
                post={opPost}
                isOp
                activePosterId={filter.posterId}
                onTogglePosterId={onTogglePosterId}
                onCopyQuote={onCopyQuote}
                alignNoRight
              />
            </div>
            {opSubject && <h2 className="mt-2 text-[20px] leading-[26px] font-semibold text-[var(--text-primary)]">{opSubject}</h2>}
            <div className="mt-4 flex flex-col gap-4 sm:flex-row">
              <MediaThumb board={board} post={opPost} isOp sfwMode={sfwMode} onOpen={setLightboxPostNo} />
              <div className="min-w-0 flex-1">
                <CommentBody tokens={op.tokens} {...quotes} />
              </div>
            </div>
            <Backlinks nos={op.backlinkNos} quotes={quotes} limit={14} label="Quoted by" variant="op" />
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-[12px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                <MessageSquare className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                {tree.totalReplies} replies
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                <ImageIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                {tree.totalImages} media
              </span>
              {tree.uniquePosters > 0 && (
                <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                  {tree.uniquePosters} IDs
                </span>
              )}
              <CopyQuoteBtn
                copied={copiedNo === opPost.no}
                label="Quote OP"
                onClick={() => onCopyQuote(opPost.no)}
                className="ml-auto text-[var(--text-secondary)]"
              />
            </div>
          </section>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                {([
                  ["newest", "Newest"],
                  ["chronological", "Oldest"],
                  ["most-replied", "Most replied"],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSort(id)}
                    className={`h-7 rounded-[6px] px-2.5 text-[12px] transition-colors duration-150 ${
                      sort === id
                        ? "bg-[var(--slate-anchor)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                {([
                  ["threaded", "Threaded", GitBranch],
                  ["flat", "Flat", List],
                ] as const).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeLayout(id)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] transition-colors duration-150 ${
                      layout === id
                        ? "bg-[var(--slate-anchor)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.5} />
                <input
                  ref={searchRef}
                  type="search"
                  value={filter.query}
                  onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))}
                  placeholder="Filter replies (/)"
                  className="h-8 w-44 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--slate-anchor-hover)]"
                />
              </div>

              <button
                type="button"
                onClick={() => setFilter((f) => ({ ...f, mediaOnly: !f.mediaOnly }))}
                className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[13px] transition-colors duration-150 ${
                  filter.mediaOnly
                    ? "border-[var(--border-strong)] bg-[var(--slate-anchor)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                }`}
              >
                <ImageIcon className="h-4 w-4" strokeWidth={1.5} />
                <span>Media</span>
              </button>

              {!effectiveFlat && (
                <button type="button" onClick={onCollapseAll} className={headerBtn}>
                  {collapsedSet.size > 0 ? (
                    <>
                      <ChevronsUpDown className="h-4 w-4" strokeWidth={1.5} />
                      <span>Expand all</span>
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp className="h-4 w-4" strokeWidth={1.5} />
                      <span>Collapse</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {filtering && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12px] text-[var(--text-secondary)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular text-[var(--text-primary)]">
                  {visibleNodes.length} matching {visibleNodes.length === 1 ? "reply" : "replies"}
                </span>
                {filter.posterId && (
                  <button
                    type="button"
                    onClick={() => setFilter((f) => ({ ...f, posterId: null }))}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--accent)]/50 bg-[var(--slate-anchor)] px-1.5 py-0.5 font-mono-tabular text-[12px] text-[var(--accent)]"
                  >
                    <span>
                      ID {filter.posterId} ({posterCount})
                    </span>
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                )}
                {filter.mediaOnly && (
                  <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 text-[var(--text-primary)]">Media only</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFilter({ query: "", mediaOnly: false, posterId: null })}
                className="text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text-primary)]"
              >
                Clear filters
              </button>
            </div>
          )}

          {visibleNodes.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-[var(--text-muted)]">
              {filtering ? "No replies match the current filter" : "No replies yet"}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {visibleNodes.map((node) => (
                <div key={node.post.no} className="py-1">
                  <ThreadPost node={node} ctx={postCtx} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {unreadNos.size > 0 && (
        <div className="pointer-events-none fixed right-6 bottom-6 z-30 flex items-center gap-1">
          <button
            type="button"
            onClick={handleJumpToUnread}
            className="animate-panel-in pointer-events-auto inline-flex h-9 items-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--slate-anchor)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors duration-150 hover:bg-[var(--slate-anchor-hover)] active:scale-[0.98]"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span className="font-mono-tabular">
              {unreadNos.size} new {unreadNos.size === 1 ? "reply" : "replies"}
            </span>
            <ArrowDown className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onMarkUnreadRead}
            title="Dismiss unread badge"
            aria-label="Dismiss unread badge"
            className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {hoveredQuote && hoveredNode && (
        <QuotePreview
          board={board}
          node={hoveredNode}
          anchorRect={hoveredQuote.rect}
          isOp={hoveredNode.post.no === opPost.no}
          sfwMode={sfwMode}
        />
      )}

      {galleryOpen && tree.mediaPosts.length > 0 && (
        <MediaGallery
          board={board}
          mediaPosts={tree.mediaPosts}
          sfwMode={sfwMode}
          onSelectMedia={(postNo) => setLightboxPostNo(postNo)}
          onJumpToPost={jumpToPost}
          onClose={() => setGalleryOpen(false)}
        />
      )}

      {lightboxPostNo !== null && tree.mediaPosts.length > 0 && (
        <MediaLightbox
          board={board}
          mediaPosts={tree.mediaPosts}
          activePostNo={lightboxPostNo}
          onSelectPost={setLightboxPostNo}
          onJumpToPost={jumpToPost}
          onClose={() => setLightboxPostNo(null)}
        />
      )}
    </div>
  );
}

function QuotePreview({
  board,
  node,
  anchorRect,
  isOp,
  sfwMode,
}: {
  board: string;
  node: ThreadNode;
  anchorRect: DOMRect;
  isOp: boolean;
  sfwMode: boolean;
}) {
  const { post } = node;
  const pad = 16;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const left = Math.max(pad, Math.min(anchorRect.left, vw - 480 - pad));
  const showAbove = anchorRect.bottom + 240 > vh && anchorRect.top > 240;
  const top = showAbove ? Math.max(pad, anchorRect.top - 12) : Math.min(vh - pad, anchorRect.bottom + 8);
  return (
    <div
      className="pointer-events-none fixed z-50 w-[480px] max-w-[calc(100vw-32px)] rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
      style={{ left, top, transform: showAbove ? "translateY(-100%)" : undefined }}
    >
      <div className="mb-2 flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
        <span className="font-medium text-[var(--text-primary)]">{post.name || "Anonymous"}</span>
        {isOp && <span className="rounded-[4px] bg-[var(--slate-anchor)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">OP</span>}
        {post.id && (
          <span className="rounded-[4px] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
            {post.id}
          </span>
        )}
        <span className="text-[var(--text-muted)]">·</span>
        <span className="text-[var(--text-muted)]">{formatRelativeTime(post.time)}</span>
        <span className="ml-auto font-mono-tabular text-[12px] text-[var(--text-muted)]">#{post.no}</span>
      </div>
      <div className="flex gap-3">
        {post.tim && post.ext && !post.filedeleted && (
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
            <img
              src={getThumbnailUrl(board, post.tim)}
              alt={post.filename || "Attachment"}
              className={`h-full w-full object-cover ${sfwMode ? "sfw-blur" : ""}`}
            />
          </div>
        )}
        <div className="min-w-0 max-h-56 overflow-hidden">
          <CommentBody tokens={node.tokens} />
        </div>
      </div>
    </div>
  );
}
