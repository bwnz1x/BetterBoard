import { useMemo, useState } from "react";
import {
  Image as ImageIcon,
  LayoutGrid,
  List,
  MessageSquare,
  Pin,
  RefreshCw,
  Search,
} from "lucide-react";
import { getThumbnailUrl } from "../lib/api";
import {
  decodeHtmlEntities,
  formatRelativeTime,
  stripHtmlToPlainText,
} from "../lib/parser";
import type { CatalogSort, CatalogViewMode, RawPost } from "../lib/types";

interface CatalogViewProps {
  board: string;
  boardTitle: string;
  threads: RawPost[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  viewMode: CatalogViewMode;
  onChangeViewMode: (mode: CatalogViewMode) => void;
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
  onChangeViewMode,
  onSelectThread,
  onRefresh,
}: CatalogViewProps) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CatalogSort>("bump");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? threads.filter((t) => {
          const sub = t.sub ? decodeHtmlEntities(t.sub).toLowerCase() : "";
          const com = stripHtmlToPlainText(t.com).toLowerCase();
          return (
            sub.includes(q) || com.includes(q) || String(t.no).includes(q)
          );
        })
      : [...threads];

    if (sort === "replies") {
      list.sort((a, b) => (b.replies ?? 0) - (a.replies ?? 0));
    } else if (sort === "newest") {
      list.sort((a, b) => b.time - a.time);
    } else if (sort === "images") {
      list.sort((a, b) => (b.images ?? 0) - (a.images ?? 0));
    }
    return list;
  }, [threads, query, sort]);

  return (
    <div className="flex h-full flex-col">
      {/* Board header bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <span className="font-mono-tabular text-[15px] font-medium text-[var(--accent)]">
            /{board}/
          </span>
          <h1 className="truncate text-[15px] font-medium text-[var(--text-primary)]">
            {boardTitle}
          </h1>
          <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">
            {filtered.length} threads
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Filter input */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter catalog"
              className="h-8 w-48 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--slate-anchor-hover)] focus:outline-none sm:w-56"
            />
          </div>

          {/* Sort select */}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as CatalogSort)}
            aria-label="Sort catalog"
            className="h-8 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] focus:border-[var(--slate-anchor-hover)] focus:outline-none"
          >
            <option value="bump">Bump order</option>
            <option value="replies">Most replies</option>
            <option value="newest">Newest threads</option>
            <option value="images">Most media</option>
          </select>

          {/* Feed / Grid view toggle */}
          <div className="flex items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewMode("feed")}
              aria-label="Feed view"
              title="Reddit-style feed list"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-[6px] transition-colors duration-150 ${
                viewMode === "feed"
                  ? "bg-[var(--slate-anchor)] text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <List className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode("grid")}
              aria-label="Catalog grid view"
              title="Classic catalog grid"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-[6px] transition-colors duration-150 ${
                viewMode === "grid"
                  ? "bg-[var(--slate-anchor)] text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <LayoutGrid className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-50"
            title="Refresh catalog (R)"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading && threads.length === 0 ? (
          <div className="mx-auto max-w-[1040px] space-y-3 px-6 py-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              />
            ))}
          </div>
        ) : error && threads.length === 0 ? (
          <div className="mx-auto max-w-[720px] px-6 py-12">
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <p className="text-[15px] font-medium text-[var(--text-primary)]">
                Could not load /{board}/ catalog
              </p>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                {error}
              </p>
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
        ) : viewMode === "feed" ? (
          <div className="mx-auto max-w-[960px] divide-y divide-[var(--border-subtle)] px-6 py-3">
            {filtered.map((thread) => {
              const subject = thread.sub ? decodeHtmlEntities(thread.sub) : "";
              const snippet = stripHtmlToPlainText(thread.com);
              return (
                <button
                  key={thread.no}
                  type="button"
                  onClick={() => onSelectThread(thread.no)}
                  className="group flex w-full gap-4 rounded-[10px] px-3 py-4 text-left transition-colors duration-150 hover:bg-[var(--bg-surface)]"
                >
                  {thread.tim ? (
                    <img
                      src={getThumbnailUrl(board, thread.tim)}
                      alt={subject || `Thread #${thread.no}`}
                      loading="lazy"
                      className="h-24 w-24 shrink-0 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] object-cover"
                    />
                  ) : (
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-muted)]">
                      <ImageIcon className="h-5 w-5" strokeWidth={1.5} />
                    </div>
                  )}

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--text-secondary)]">
                        {thread.name || "Anonymous"}
                      </span>
                      <span>·</span>
                      <span>{formatRelativeTime(thread.time)}</span>
                      <span className="font-mono-tabular">#{thread.no}</span>
                      {thread.sticky === 1 && (
                        <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--slate-anchor)] px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                          <Pin className="h-3 w-3" strokeWidth={1.5} />
                          Sticky
                        </span>
                      )}
                    </div>

                    {subject && (
                      <h2 className="mt-1 line-clamp-1 text-[15.5px] font-medium text-[var(--text-primary)] group-hover:text-white">
                        {subject}
                      </h2>
                    )}

                    <p className="mt-1 line-clamp-2 text-[13.5px] leading-[20px] text-[var(--text-secondary)]">
                      {snippet || "No comment text"}
                    </p>

                    <div className="mt-auto flex items-center gap-4 pt-2.5 text-[12px] text-[var(--text-muted)]">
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
              );
            })}
          </div>
        ) : (
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-4 px-6 py-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((thread) => {
              const subject = thread.sub ? decodeHtmlEntities(thread.sub) : "";
              const snippet = stripHtmlToPlainText(thread.com);
              return (
                <button
                  key={thread.no}
                  type="button"
                  onClick={() => onSelectThread(thread.no)}
                  className="group flex flex-col overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-sidebar)]">
                    {thread.tim ? (
                      <img
                        src={getThumbnailUrl(board, thread.tim)}
                        alt={subject || `Thread #${thread.no}`}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                        <ImageIcon className="h-6 w-6" strokeWidth={1.5} />
                      </div>
                    )}
                    {thread.sticky === 1 && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-[4px] bg-[#11141c]/85 px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                        <Pin className="h-3 w-3" strokeWidth={1.5} />
                        Sticky
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-3">
                    <div className="flex items-center gap-3 font-mono-tabular text-[11.5px] text-[var(--text-muted)]">
                      <span>R {thread.replies ?? 0}</span>
                      <span>I {thread.images ?? 0}</span>
                      <span className="ml-auto">
                        {formatRelativeTime(thread.time)}
                      </span>
                    </div>

                    {subject && (
                      <h2 className="mt-1.5 line-clamp-2 text-[13.5px] leading-[18px] font-medium text-[var(--text-primary)]">
                        {subject}
                      </h2>
                    )}

                    <p className="mt-1 line-clamp-3 text-[12.5px] leading-[18px] text-[var(--text-secondary)]">
                      {snippet}
                    </p>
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
