import { useEffect, useMemo, useState } from "react";
import { Bookmark, Compass, Hash, PanelLeftClose, Pin, PinOff, Search, Trash2, X } from "lucide-react";
import type { AppView, BoardSummary, SavedThread } from "../lib/types";

interface Props {
  boards: BoardSummary[];
  pinnedBoards: string[];
  savedThreads: SavedThread[];
  view: AppView;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenQuickSwitcher: () => void;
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
  collapsed,
  onToggleCollapse,
  onOpenQuickSwitcher,
  onSelectBoard,
  onSelectThread,
  onTogglePinBoard,
  onRemoveSaved,
}: Props) {
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [dirSearch, setDirSearch] = useState("");

  const boardMap = useMemo(() => new Map(boards.map((b) => [b.board, b])), [boards]);
  const filteredDir = useMemo(() => {
    const q = dirSearch.trim().toLowerCase().replace(/^\/|\/$/g, "");
    return q ? boards.filter((b) => b.board.toLowerCase().includes(q) || b.title.toLowerCase().includes(q)) : boards;
  }, [boards, dirSearch]);

  useEffect(() => {
    if (!directoryOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setDirectoryOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [directoryOpen]);

  if (collapsed) return null;

  return (
    <>
      <aside className="flex h-full w-[248px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
        <div className="flex h-14 shrink-0 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--slate-anchor)]">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="2" height="12" rx="1" fill="#e8ecf4" />
                <rect x="5" y="3" width="9" height="2.2" rx="1" fill="#e8ecf4" />
                <rect x="7" y="7" width="7" height="2" rx="1" fill="#a5afc2" />
                <rect x="7" y="11" width="5" height="2" rx="1" fill="#a5afc2" />
                <circle cx="3" cy="4.1" r="1.4" fill="#d9a05b" />
              </svg>
            </div>
            <span className="text-[16px] leading-none font-medium text-[var(--text-primary)]">BetterBoard</span>
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar ([)"
            aria-label="Collapse sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] active:scale-[0.98]"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={onOpenQuickSwitcher}
            className="flex h-8 w-full items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-muted)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-secondary)] active:scale-[0.99]"
          >
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span className="flex-1 text-left">Jump to board</span>
            <kbd className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
              Ctrl K
            </kbd>
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <div className="mt-2 mb-2 flex items-center justify-between px-2">
            <span className="text-[12px] font-medium text-[var(--text-muted)]">Boards</span>
            <button
              type="button"
              onClick={() => setDirectoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <Compass className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>All</span>
            </button>
          </div>

          <div className="space-y-0.5">
            {pinnedBoards.map((code) => {
              const isActive = view.board === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onSelectBoard(code)}
                  className={`flex h-9 w-full items-center gap-2 rounded-[8px] px-2 text-left text-[14px] transition-colors duration-150 ${
                    isActive
                      ? "bg-[var(--slate-anchor)] font-medium text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span
                    className={`w-11 shrink-0 font-mono-tabular text-[12px] ${
                      isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    /{code}/
                  </span>
                  <span className="min-w-0 flex-1 truncate">{boardMap.get(code)?.title || code}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 mb-2 flex items-center justify-between px-2">
            <span className="text-[12px] font-medium text-[var(--text-muted)]">Saved threads</span>
            {savedThreads.length > 0 && (
              <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">{savedThreads.length}</span>
            )}
          </div>

          {savedThreads.length === 0 ? (
            <div className="px-2 py-2 text-[13px] text-[var(--text-muted)]">No saved threads</div>
          ) : (
            <div className="space-y-0.5">
              {savedThreads.map((item) => {
                const isActive = view.kind === "thread" && view.board === item.board && view.threadId === item.threadId;
                return (
                  <div
                    key={`${item.board}-${item.threadId}`}
                    className={`group flex h-9 items-center gap-2 rounded-[8px] px-2 transition-colors duration-150 ${
                      isActive
                        ? "bg-[var(--slate-anchor)] text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectThread(item.board, item.threadId)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px]"
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}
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

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-3 text-[12px] text-[var(--text-muted)]">
          {[
            ["/", "Filter"],
            ["J/K", "Step"],
            ["R", "Refresh"],
          ].map(([k, label]) => (
            <span key={k} className="inline-flex items-center gap-1">
              <kbd className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                {k}
              </kbd>
              <span>{label}</span>
            </span>
          ))}
        </div>
      </aside>

      {directoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1017]/80 p-6 backdrop-blur-xs"
          onClick={() => setDirectoryOpen(false)}
        >
          <div
            className="animate-panel-in flex max-h-[80vh] w-full max-w-[600px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-5">
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                <h2 className="text-[15px] font-medium text-[var(--text-primary)]">All boards</h2>
              </div>
              <button
                type="button"
                onClick={() => setDirectoryOpen(false)}
                aria-label="Close board directory"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="border-b border-[var(--border-subtle)] p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.5} />
                <input
                  type="search"
                  autoFocus
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Search boards"
                  className="h-9 w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3 pl-9 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--slate-anchor-hover)]"
                />
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {filteredDir.map((b) => {
                  const pinned = pinnedBoards.includes(b.board);
                  return (
                    <div
                      key={b.board}
                      className="flex h-10 items-center justify-between gap-2 rounded-[8px] px-3 transition-colors duration-150 hover:bg-[var(--bg-raised)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBoard(b.board);
                          setDirectoryOpen(false);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left text-[14px]"
                      >
                        <span className="w-12 shrink-0 font-mono-tabular text-[12px] text-[var(--text-secondary)]">/{b.board}/</span>
                        <span className="truncate text-[var(--text-primary)]">{b.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePinBoard(b.board)}
                        title={pinned ? "Unpin board" : "Pin board"}
                        aria-label={pinned ? `Unpin /${b.board}/` : `Pin /${b.board}/`}
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] transition-colors duration-150 ${
                          pinned
                            ? "bg-[var(--slate-anchor)] text-[var(--accent)]"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {pinned ? <PinOff className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />}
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
