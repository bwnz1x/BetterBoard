import { useEffect, useMemo, useState } from "react";
import { Bookmark, Eye, EyeOff, GitBranch, Hash, PanelLeft, Search } from "lucide-react";
import type { BoardSummary, SavedThread, ThreadLayout } from "../lib/types";

interface Props {
  boards: BoardSummary[];
  pinnedBoards: string[];
  savedThreads: SavedThread[];
  sfwMode: boolean;
  sidebarCollapsed: boolean;
  threadLayout: ThreadLayout;
  onSelectBoard: (board: string) => void;
  onSelectThread: (board: string, threadId: number) => void;
  onToggleSfw: () => void;
  onToggleSidebar: () => void;
  onToggleLayout: () => void;
  onClose: () => void;
}

type SwitcherItem =
  | { kind: "board"; id: string; code: string; label: string; meta: string }
  | { kind: "thread"; id: string; board: string; threadId: number; label: string; meta: string }
  | { kind: "action"; id: string; label: string; meta: string; run: () => void; icon: "sfw" | "sidebar" | "layout" };

export function QuickSwitcher({
  boards,
  pinnedBoards,
  savedThreads,
  sfwMode,
  sidebarCollapsed,
  threadLayout,
  onSelectBoard,
  onSelectThread,
  onToggleSfw,
  onToggleSidebar,
  onToggleLayout,
  onClose,
}: Props) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<SwitcherItem[]>(() => {
    const q = query.trim().toLowerCase();
    const cleanCode = q.replace(/^\/+|\/+$/g, "");
    const out: SwitcherItem[] = [];

    const boardMap = new Map(boards.map((b) => [b.board, b.title]));
    const pinnedSet = new Set(pinnedBoards);

    if (!q) {
      for (const code of pinnedBoards) {
        out.push({ kind: "board", id: `b-${code}`, code, label: boardMap.get(code) || code, meta: "Pinned" });
      }
      for (const s of savedThreads.slice(0, 6)) {
        out.push({
          kind: "thread",
          id: `t-${s.board}-${s.threadId}`,
          board: s.board,
          threadId: s.threadId,
          label: s.subject,
          meta: `/${s.board}/`,
        });
      }
    } else {
      const seenBoards = new Set<string>();
      for (const b of boards) {
        if (b.board.toLowerCase().includes(cleanCode) || b.title.toLowerCase().includes(q)) {
          seenBoards.add(b.board);
          out.push({
            kind: "board",
            id: `b-${b.board}`,
            code: b.board,
            label: b.title,
            meta: pinnedSet.has(b.board) ? "Pinned" : "Board",
          });
        }
      }
      if (/^[a-z0-9]+$/.test(cleanCode) && !seenBoards.has(cleanCode)) {
        out.unshift({ kind: "board", id: `b-direct-${cleanCode}`, code: cleanCode, label: `Open /${cleanCode}/`, meta: "Jump" });
      }
      for (const s of savedThreads) {
        if (s.subject.toLowerCase().includes(q) || s.board.toLowerCase().includes(cleanCode) || String(s.threadId).includes(q)) {
          out.push({
            kind: "thread",
            id: `t-${s.board}-${s.threadId}`,
            board: s.board,
            threadId: s.threadId,
            label: s.subject,
            meta: `/${s.board}/`,
          });
        }
      }
    }

    const actions: SwitcherItem[] = [
      {
        kind: "action",
        id: "act-sfw",
        label: sfwMode ? "Disable thumbnail blur" : "Enable SFW thumbnail blur",
        meta: "B",
        icon: "sfw",
        run: onToggleSfw,
      },
      {
        kind: "action",
        id: "act-sidebar",
        label: sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar",
        meta: "[",
        icon: "sidebar",
        run: onToggleSidebar,
      },
      {
        kind: "action",
        id: "act-layout",
        label: threadLayout === "threaded" ? "Switch to flat reply stream" : "Switch to threaded replies",
        meta: "Layout",
        icon: "layout",
        run: onToggleLayout,
      },
    ];

    for (const act of actions) {
      if (!q || act.label.toLowerCase().includes(q)) out.push(act);
    }

    return out.slice(0, 14);
  }, [query, boards, pinnedBoards, savedThreads, sfwMode, sidebarCollapsed, threadLayout, onToggleSfw, onToggleSidebar, onToggleLayout]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const execute = (item: SwitcherItem | undefined) => {
    if (!item) return;
    if (item.kind === "board") onSelectBoard(item.code);
    else if (item.kind === "thread") onSelectThread(item.board, item.threadId);
    else item.run();
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        execute(items[activeIndex]);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [items, activeIndex, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0d1017]/80 px-4 pt-[14vh] backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-panel-in flex w-full max-w-[540px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[0_16px_48px_rgba(0,0,0,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-12 items-center gap-3 border-b border-[var(--border-subtle)] px-4">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to board, saved thread, or action"
            className="h-full w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <kbd className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
            Esc
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[var(--text-muted)]">No matching boards or actions</div>
          ) : (
            <div className="space-y-0.5">
              {items.map((item, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => execute(item)}
                    className={`flex h-9 w-full items-center gap-3 rounded-[8px] px-3 text-left text-[13px] transition-colors duration-150 ${
                      active
                        ? "bg-[var(--slate-anchor)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
                    }`}
                  >
                    {item.kind === "board" ? (
                      <>
                        <Hash className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                        <span
                          className={`w-12 shrink-0 font-mono-tabular text-[12px] ${
                            active ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                          }`}
                        >
                          /{item.code}/
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{item.label}</span>
                      </>
                    ) : item.kind === "thread" ? (
                      <>
                        <Bookmark className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                        <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{item.label}</span>
                      </>
                    ) : (
                      <>
                        {item.icon === "sfw" ? (
                          sfwMode ? (
                            <Eye className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                          ) : (
                            <EyeOff className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                          )
                        ) : item.icon === "sidebar" ? (
                          <PanelLeft className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                        ) : (
                          <GitBranch className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                        )}
                        <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{item.label}</span>
                      </>
                    )}
                    <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">{item.meta}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
