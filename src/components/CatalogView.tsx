import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutGrid,
  List,
  MessageSquare,
  PanelLeftOpen,
  Pin,
  RefreshCw,
  Search,
} from "lucide-react";
import { getThumbnailUrl } from "../lib/api";
import { decodeHtmlEntities, formatRelativeTime, stripHtmlToPlainText } from "../lib/parser";
import type { CatalogSort, CatalogViewMode, RawPost } from "../lib/types";

interface Props {
  board: string;
  boardTitle: string;
  threads: RawPost[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  viewMode: CatalogViewMode;
  query: string;
  sort: CatalogSort;
  initialScrollTop: number;
  sfwMode: boolean;
  sidebarCollapsed: boolean;
  canBack: boolean;
  canForward: boolean;
  onChangeViewMode: (mode: CatalogViewMode) => void;
  onChangeQuery: (query: string) => void;
  onChangeSort: (sort: CatalogSort) => void;
  onScrollChange: (scrollTop: number) => void;
  onToggleSfw: () => void;
  onExpandSidebar: () => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onSelectThread: (threadId: number) => void;
  onRefresh: () => void;
}

export function CatalogView({
  board,
  boardTitle,
  threads,
  loading,
  refreshing,
  error,
  viewMode,
  query,
  sort,
  initialScrollTop,
  sfwMode,
  sidebarCollapsed,
  canBack,
  canForward,
  onChangeViewMode,
  onChangeQuery,
  onChangeSort,
  onScrollChange,
  onToggleSfw,
  onExpandSidebar,
  onGoBack,
  onGoForward,
  onSelectThread,
  onRefresh,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? threads.filter(
          (t) =>
            (t.sub ? decodeHtmlEntities(t.sub).toLowerCase() : "").includes(q) ||
            stripHtmlToPlainText(t.com).toLowerCase().includes(q) ||
            String(t.no).includes(q),
        )
      : [...threads];
    if (sort === "replies") list.sort((a, b) => (b.replies ?? 0) - (a.replies ?? 0));
    else if (sort === "newest") list.sort((a, b) => b.time - a.time);
    else if (sort === "images") list.sort((a, b) => (b.images ?? 0) - (a.images ?? 0));
    return list;
  }, [threads, query, sort]);

  useLayoutEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = initialScrollTop;
    }
    setFocusedIndex(-1);
  }, [board, initialScrollTop]);

  useEffect(() => {
    if (focusedIndex < 0 || focusedIndex >= filtered.length) return;
    const thread = filtered[focusedIndex];
    const el = document.getElementById(`catalog-thread-${thread.no}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [focusedIndex, filtered]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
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
      } else if (e.key === "j" && filtered.length > 0) {
        e.preventDefault();
        setFocusedIndex((prev) => Math.min(filtered.length - 1, prev + 1));
      } else if (e.key === "k" && filtered.length > 0) {
        e.preventDefault();
        setFocusedIndex((prev) => Math.max(0, prev <= 0 ? 0 : prev - 1));
      } else if (e.key === "Enter" && focusedIndex >= 0 && focusedIndex < filtered.length) {
        e.preventDefault();
        onSelectThread(filtered[focusedIndex].no);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, focusedIndex, onSelectThread]);

  const iconBtn =
    "inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40 active:scale-[0.98]";

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6">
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
          <div className="ml-1 flex min-w-0 items-baseline gap-2">
            <span className="font-mono-tabular text-[15px] font-medium text-[var(--accent)]">/{board}/</span>
            <h1 className="truncate text-[15px] font-medium text-[var(--text-primary)]">{boardTitle}</h1>
            <span className="shrink-0 font-mono-tabular text-[12px] text-[var(--text-muted)]">{filtered.length} threads</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.5} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder="Filter catalog (/)"
              className="h-8 w-44 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--slate-anchor-hover)] sm:w-52"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => onChangeSort(e.target.value as CatalogSort)}
            aria-label="Sort catalog"
            className="h-8 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] text-[var(--text-secondary)] focus:border-[var(--slate-anchor-hover)]"
          >
            <option value="bump">Bump order</option>
            <option value="replies">Most replies</option>
            <option value="newest">Newest threads</option>
            <option value="images">Most media</option>
          </select>
          <div className="flex items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            {([
              ["feed", "Feed view", "Feed list", List],
              ["grid", "Catalog grid view", "Catalog grid", LayoutGrid],
            ] as const).map(([mode, aria, title, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeViewMode(mode)}
                aria-label={aria}
                title={title}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-[6px] transition-colors duration-150 ${
                  viewMode === mode
                    ? "bg-[var(--slate-anchor)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.5} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onToggleSfw}
            title={sfwMode ? "Disable thumbnail blur (B)" : "Blur thumbnails until hover (B)"}
            aria-label="Toggle thumbnail blur"
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[13px] transition-colors duration-150 active:scale-[0.98] ${
              sfwMode
                ? "border-[var(--border-strong)] bg-[var(--slate-anchor)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            }`}
          >
            {sfwMode ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
            <span className="hidden lg:inline">SFW</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title="Refresh catalog (R)"
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-50 active:scale-[0.98]"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.5} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <div
        ref={scrollRef}
        onScroll={(e) => onScrollChange(e.currentTarget.scrollTop)}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {loading && threads.length === 0 ? (
          <div className="mx-auto w-full max-w-[1440px] space-y-3 px-6 py-6">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-24 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
            ))}
          </div>
        ) : error && threads.length === 0 ? (
          <div className="mx-auto w-full max-w-[1440px] px-6 py-12">
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <p className="text-[15px] font-medium text-[var(--text-primary)]">Could not load /{board}/ catalog</p>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{error}</p>
              <button
                type="button"
                onClick={onRefresh}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--slate-anchor)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--slate-anchor-hover)]"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
                <span>Retry</span>
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mx-auto w-full max-w-[1440px] px-6 py-16 text-center text-[14px] text-[var(--text-muted)]">
            No matching threads
          </div>
        ) : (
          <div
            className={
              viewMode === "feed"
                ? "mx-auto w-full max-w-[1120px] divide-y divide-[var(--border-subtle)] px-6 py-3"
                : "mx-auto grid w-full max-w-[1520px] grid-cols-2 gap-4 px-6 py-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
            }
          >
            {filtered.map((thread, idx) => {
              const subject = thread.sub ? decodeHtmlEntities(thread.sub) : "";
              const snippet = stripHtmlToPlainText(thread.com);
              const isFocused = idx === focusedIndex;
              const thumb = thread.tim ? (
                <div
                  className={
                    viewMode === "feed"
                      ? "h-24 w-24 shrink-0 overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]"
                      : "h-full w-full overflow-hidden"
                  }
                >
                  <img
                    src={getThumbnailUrl(board, thread.tim)}
                    alt={subject || `Thread #${thread.no}`}
                    loading="lazy"
                    className={`h-full w-full object-cover ${sfwMode ? "sfw-blur" : ""}`}
                  />
                </div>
              ) : (
                <div
                  className={
                    viewMode === "feed"
                      ? "flex h-24 w-24 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-muted)]"
                      : "flex h-full w-full items-center justify-center text-[var(--text-muted)]"
                  }
                >
                  <ImageIcon className="h-5 w-5" strokeWidth={1.5} />
                </div>
              );

              return viewMode === "feed" ? (
                <button
                  id={`catalog-thread-${thread.no}`}
                  key={thread.no}
                  type="button"
                  onClick={() => onSelectThread(thread.no)}
                  className={`group flex w-full gap-4 rounded-[10px] px-3 py-4 text-left transition-colors duration-150 ${
                    isFocused ? "bg-[var(--bg-surface)] ring-1 ring-[var(--border-strong)]" : "hover:bg-[var(--bg-surface)]"
                  }`}
                >
                  {thumb}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--text-secondary)]">{thread.name || "Anonymous"}</span>
                      <span>·</span>
                      <span>{formatRelativeTime(thread.time)}</span>
                      <span className="font-mono-tabular">#{thread.no}</span>
                      {thread.sticky === 1 && (
                        <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--slate-anchor)] px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                          <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Sticky
                        </span>
                      )}
                    </div>
                    {subject && (
                      <h2 className="mt-1 line-clamp-1 text-[15px] font-medium text-[var(--text-primary)] group-hover:text-white">
                        {subject}
                      </h2>
                    )}
                    <p className="mt-1 line-clamp-2 text-[14px] leading-[20px] text-[var(--text-secondary)]">
                      {snippet || "No comment text"}
                    </p>
                    <div className="mt-auto flex items-center gap-4 pt-2 text-[12px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                        <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {thread.replies ?? 0} replies
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                        <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {thread.images ?? 0} media
                      </span>
                    </div>
                  </div>
                </button>
              ) : (
                <button
                  id={`catalog-thread-${thread.no}`}
                  key={thread.no}
                  type="button"
                  onClick={() => onSelectThread(thread.no)}
                  className={`group flex flex-col overflow-hidden rounded-[12px] border bg-[var(--bg-surface)] text-left transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)] ${
                    isFocused ? "border-[var(--slate-rail-hover)] bg-[var(--bg-raised)]" : "border-[var(--border-subtle)]"
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-sidebar)]">
                    {thumb}
                    {thread.sticky === 1 && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-[4px] bg-[#11141c]/85 px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                        <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Sticky
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <div className="flex items-center gap-3 font-mono-tabular text-[12px] text-[var(--text-muted)]">
                      <span>R {thread.replies ?? 0}</span>
                      <span>I {thread.images ?? 0}</span>
                      <span className="ml-auto">{formatRelativeTime(thread.time)}</span>
                    </div>
                    {subject && (
                      <h2 className="mt-2 line-clamp-2 text-[14px] leading-[18px] font-medium text-[var(--text-primary)]">
                        {subject}
                      </h2>
                    )}
                    <p className="mt-1 line-clamp-3 text-[13px] leading-[18px] text-[var(--text-secondary)]">{snippet}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
