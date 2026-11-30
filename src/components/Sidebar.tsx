import { useMemo, useState } from "react";
import {
  Bookmark,
  Compass,
  Hash,
  Pin,
  PinOff,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { AppView, BoardSummary, SavedThread } from "../lib/types";

interface SidebarProps {
  boards: BoardSummary[];
  pinnedBoards: string[];
  savedThreads: SavedThread[];
  view: AppView;
  onSelectBoard: (board: string) => void;
  onSelectThread: (board: string, threadId: number) => void;
  onTogglePinBoard: (board: string) => void;
  onRemoveSaved: (board: string, threadId: number) => void;
}

export function Sidebar({
  boards,
  pinnedBoards,
  savedThreads,
  view,
  onSelectBoard,
  onSelectThread,
  onTogglePinBoard,
  onRemoveSaved,
}: SidebarProps) {
  const [jumpValue, setJumpValue] = useState("");
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [dirSearch, setDirSearch] = useState("");

  const boardMap = useMemo(() => {
    const map = new Map<string, BoardSummary>();
    for (const b of boards) map.set(b.board, b);
    return map;
  }, [boards]);

  const filteredDirectory = useMemo(() => {
    const q = dirSearch.trim().toLowerCase().replace(/^\/|\/$/g, "");
    if (!q) return boards;
    return boards.filter(
      (b) =>
        b.board.toLowerCase().includes(q) || b.title.toLowerCase().includes(q),
    );
  }, [boards, dirSearch]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = jumpValue.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
    if (!cleaned) return;
    if (/^[a-z0-9]+$/.test(cleaned)) {
      onSelectBoard(cleaned);
      setJumpValue("");
    }
  };

  return (
    <>
      <aside className="flex h-full w-[248px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
        {/* Wordmark */}
        <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[var(--slate-anchor)]">
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <rect x="2" y="2" width="2" height="12" rx="1" fill="#e8ecf4" />
              <rect x="5" y="3" width="9" height="2.2" rx="1" fill="#e8ecf4" />
              <rect x="7" y="7" width="7" height="2" rx="1" fill="#a5afc2" />
              <rect x="7" y="11" width="5" height="2" rx="1" fill="#a5afc2" />
              <circle cx="3" cy="4.1" r="1.4" fill="#d9a05b" />
            </svg>
          </div>
          <span className="text-[16px] leading-none font-medium text-[var(--text-primary)]">
            BetterBoard
          </span>
        </div>

        {/* Quick board jump */}
        <form onSubmit={handleJumpSubmit} className="px-4 pb-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value)}
              placeholder="Jump to board (/g/)"
              className="h-8 w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--slate-anchor-hover)] focus:outline-none"
            />
          </div>
        </form>

        {/* Scrollable navigation */}
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {/* Pinned boards */}
          <div className="mt-2 mb-2 flex items-center justify-between px-2">
            <span className="text-[12px] font-medium text-[var(--text-muted)]">
              Boards
            </span>
            <button
              type="button"
              onClick={() => setDirectoryOpen(true)}
              className="inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>All</span>
            </button>
          </div>

          <div className="space-y-0.5">
            {pinnedBoards.map((code) => {
              const info = boardMap.get(code);
              const isActive = view.board === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onSelectBoard(code)}
                  className={`flex h-9 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13.5px] transition-colors duration-150 ${
                    isActive
                      ? "bg-[var(--slate-anchor)] font-medium text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="w-10 shrink-0 font-mono-tabular text-[12.5px] text-[var(--accent)]">
                    /{code}/
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {info?.title || code}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Saved threads */}
          <div className="mt-6 mb-2 flex items-center justify-between px-2">
            <span className="text-[12px] font-medium text-[var(--text-muted)]">
              Saved threads
            </span>
            {savedThreads.length > 0 && (
              <span className="font-mono-tabular text-[11.5px] text-[var(--text-muted)]">
                {savedThreads.length}
              </span>
            )}
          </div>

          {savedThreads.length === 0 ? (
            <div className="px-2.5 py-2 text-[12.5px] text-[var(--text-muted)]">
              No saved threads
            </div>
          ) : (
            <div className="space-y-0.5">
              {savedThreads.map((item) => {
                const isActive =
                  view.kind === "thread" &&
                  view.board === item.board &&
                  view.threadId === item.threadId;
                return (
                  <div
                    key={`${item.board}-${item.threadId}`}
                    className={`group flex h-9 items-center gap-2 rounded-[8px] px-2.5 transition-colors duration-150 ${
                      isActive
                        ? "bg-[var(--slate-anchor)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectThread(item.board, item.threadId)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px]"
                    >
                      <Bookmark
                        className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                        strokeWidth={1.5}
                      />
                      <span className="truncate">
                        /{item.board}/ {item.subject}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSaved(item.board, item.threadId)}
                      aria-label="Remove saved thread"
                      className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[var(--text-muted)] group-hover:inline-flex hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        {/* Quiet footer shortcut hints */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2.5 text-[11.5px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
              R
            </kbd>
            Refresh
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
              Esc
            </kbd>
            Back
          </span>
        </div>
      </aside>

      {/* All boards directory modal */}
      {directoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1017]/80 p-6 backdrop-blur-xs"
          onClick={() => setDirectoryOpen(false)}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-[600px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-5">
              <div className="flex items-center gap-2">
                <Hash
                  className="h-4 w-4 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
                <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
                  All boards
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDirectoryOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="border-b border-[var(--border-subtle)] p-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
                <input
                  type="search"
                  autoFocus
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Search boards by code or name"
                  className="h-9 w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3 pl-9 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--slate-anchor-hover)] focus:outline-none"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {filteredDirectory.map((b) => {
                  const pinned = pinnedBoards.includes(b.board);
                  return (
                    <div
                      key={b.board}
                      className="flex h-10 items-center justify-between gap-2 rounded-[8px] px-2.5 transition-colors duration-150 hover:bg-[var(--bg-raised)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBoard(b.board);
                          setDirectoryOpen(false);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13.5px]"
                      >
                        <span className="w-12 shrink-0 font-mono-tabular text-[12.5px] text-[var(--accent)]">
                          /{b.board}/
                        </span>
                        <span className="truncate text-[var(--text-primary)]">
                          {b.title}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onTogglePinBoard(b.board)}
                        title={pinned ? "Unpin board" : "Pin board"}
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] transition-colors duration-150 ${
                          pinned
                            ? "bg-[var(--slate-anchor)] text-[var(--accent)]"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {pinned ? (
                          <PinOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                        ) : (
                          <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
