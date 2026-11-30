import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CatalogView } from "./components/CatalogView";
import { Sidebar } from "./components/Sidebar";
import { ThreadView } from "./components/ThreadView";
import { fetchBoards, fetchCatalog, fetchThread } from "./lib/api";
import {
  buildThreadTree,
  decodeHtmlEntities,
  stripHtmlToPlainText,
} from "./lib/parser";
import {
  loadCatalogViewMode,
  loadPinnedBoards,
  loadSavedThreads,
  saveCatalogViewMode,
  savePinnedBoards,
  saveSavedThreads,
} from "./lib/storage";
import type {
  AppView,
  BoardSummary,
  CatalogViewMode,
  RawPost,
  SavedThread,
  ThreadTree,
} from "./lib/types";

const AUTO_REFRESH_SECONDS = 30;

export function App() {
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [pinnedBoards, setPinnedBoards] = useState<string[]>(loadPinnedBoards);
  const [savedThreads, setSavedThreads] =
    useState<SavedThread[]>(loadSavedThreads);
  const [catalogViewMode, setCatalogViewMode] =
    useState<CatalogViewMode>(loadCatalogViewMode);

  const [view, setView] = useState<AppView>({
    kind: "catalog",
    board: loadPinnedBoards()[0] || "g",
  });

  // Catalog state
  const [catalogThreads, setCatalogThreads] = useState<RawPost[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogRefreshing, setCatalogRefreshing] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Thread state
  const [threadTree, setThreadTree] = useState<ThreadTree | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadRefreshing, setThreadRefreshing] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [threadArchived, setThreadArchived] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [secondsToRefresh, setSecondsToRefresh] =
    useState(AUTO_REFRESH_SECONDS);

  const seenNosRef = useRef<Set<number>>(new Set());

  // Load full board list once.
  useEffect(() => {
    fetchBoards()
      .then((list) => setBoards(list))
      .catch(() => {});
  }, []);

  const currentBoardTitle = useMemo(() => {
    const found = boards.find((b) => b.board === view.board);
    return found?.title || view.board;
  }, [boards, view.board]);

  const loadCatalog = useCallback(
    async (board: string, isRefresh = false) => {
      if (isRefresh) setCatalogRefreshing(true);
      else setCatalogLoading(true);
      setCatalogError(null);

      try {
        const list = await fetchCatalog(board);
        setCatalogThreads(list);
      } catch (err) {
        setCatalogError(
          err instanceof Error ? err.message : "Failed to load catalog",
        );
      } finally {
        setCatalogLoading(false);
        setCatalogRefreshing(false);
      }
    },
    [],
  );

  const loadThread = useCallback(
    async (board: string, threadId: number, isRefresh = false) => {
      if (isRefresh) setThreadRefreshing(true);
      else setThreadLoading(true);
      setThreadError(null);

      try {
        const res = await fetchThread(board, threadId);
        if (res.archived_or_missing) {
          setThreadArchived(true);
          return;
        }
        setThreadArchived(false);

        const prevSeen = isRefresh ? seenNosRef.current : undefined;
        const nextTree = buildThreadTree(res.posts, prevSeen);
        setThreadTree(nextTree);
        seenNosRef.current = new Set(res.posts.map((p) => p.no));
      } catch (err) {
        setThreadError(
          err instanceof Error ? err.message : "Failed to load thread",
        );
      } finally {
        setThreadLoading(false);
        setThreadRefreshing(false);
      }
    },
    [],
  );

  // Trigger fetch whenever active view changes.
  useEffect(() => {
    if (view.kind === "catalog") {
      loadCatalog(view.board, false);
    } else {
      seenNosRef.current = new Set();
      setThreadTree(null);
      setThreadArchived(false);
      setSecondsToRefresh(AUTO_REFRESH_SECONDS);
      loadThread(view.board, view.threadId, false);
    }
  }, [view, loadCatalog, loadThread]);

  // Live auto-refresh countdown while reading a thread.
  useEffect(() => {
    if (view.kind !== "thread" || !autoRefresh || threadArchived) return;

    const timer = window.setInterval(() => {
      setSecondsToRefresh((prev) => {
        if (prev <= 1) {
          loadThread(view.board, view.threadId, true);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [view, autoRefresh, threadArchived, loadThread]);

  // Global keyboard shortcuts (R = refresh, Esc = back to catalog).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if ((e.key === "r" || e.key === "R") && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (view.kind === "catalog") {
          loadCatalog(view.board, true);
        } else {
          setSecondsToRefresh(AUTO_REFRESH_SECONDS);
          loadThread(view.board, view.threadId, true);
        }
      } else if (e.key === "Escape" && view.kind === "thread") {
        setView({ kind: "catalog", board: view.board });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, loadCatalog, loadThread]);

  const handleSelectBoard = useCallback((board: string) => {
    setView({ kind: "catalog", board });
  }, []);

  const handleSelectThread = useCallback((board: string, threadId: number) => {
    setView({ kind: "thread", board, threadId });
  }, []);

  const handleChangeViewMode = useCallback((mode: CatalogViewMode) => {
    setCatalogViewMode(mode);
    saveCatalogViewMode(mode);
  }, []);

  const handleTogglePinBoard = useCallback((board: string) => {
    setPinnedBoards((prev) => {
      const next = prev.includes(board)
        ? prev.filter((b) => b !== board)
        : [...prev, board];
      savePinnedBoards(next);
      return next;
    });
  }, []);

  const isCurrentThreadSaved = useMemo(() => {
    if (view.kind !== "thread") return false;
    return savedThreads.some(
      (s) => s.board === view.board && s.threadId === view.threadId,
    );
  }, [view, savedThreads]);

  const handleToggleSaveCurrentThread = useCallback(() => {
    if (view.kind !== "thread" || !threadTree) return;
    setSavedThreads((prev) => {
      const exists = prev.some(
        (s) => s.board === view.board && s.threadId === view.threadId,
      );
      const next = exists
        ? prev.filter(
            (s) => !(s.board === view.board && s.threadId === view.threadId),
          )
        : [
            {
              board: view.board,
              threadId: view.threadId,
              subject:
                (threadTree.op.post.sub &&
                  decodeHtmlEntities(threadTree.op.post.sub)) ||
                stripHtmlToPlainText(threadTree.op.post.com).slice(0, 48) ||
                `#${view.threadId}`,
              replies: threadTree.totalReplies,
              savedAt: Date.now(),
            },
            ...prev,
          ];
      saveSavedThreads(next);
      return next;
    });
  }, [view, threadTree]);

  const handleRemoveSaved = useCallback((board: string, threadId: number) => {
    setSavedThreads((prev) => {
      const next = prev.filter(
        (s) => !(s.board === board && s.threadId === threadId),
      );
      saveSavedThreads(next);
      return next;
    });
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        boards={boards}
        pinnedBoards={pinnedBoards}
        savedThreads={savedThreads}
        view={view}
        onSelectBoard={handleSelectBoard}
        onSelectThread={handleSelectThread}
        onTogglePinBoard={handleTogglePinBoard}
        onRemoveSaved={handleRemoveSaved}
      />

      <main className="min-w-0 flex-1 overflow-hidden">
        {view.kind === "catalog" ? (
          <CatalogView
            board={view.board}
            boardTitle={currentBoardTitle}
            threads={catalogThreads}
            loading={catalogLoading}
            refreshing={catalogRefreshing}
            error={catalogError}
            viewMode={catalogViewMode}
            onChangeViewMode={handleChangeViewMode}
            onSelectThread={(threadId) =>
              handleSelectThread(view.board, threadId)
            }
            onRefresh={() => loadCatalog(view.board, true)}
          />
        ) : (
          <ThreadView
            board={view.board}
            threadId={view.threadId}
            tree={threadTree}
            loading={threadLoading}
            refreshing={threadRefreshing}
            error={threadError}
            archivedOrMissing={threadArchived}
            autoRefresh={autoRefresh}
            secondsToRefresh={secondsToRefresh}
            isSaved={isCurrentThreadSaved}
            onBack={() => setView({ kind: "catalog", board: view.board })}
            onRefresh={() => {
              setSecondsToRefresh(AUTO_REFRESH_SECONDS);
              loadThread(view.board, view.threadId, true);
            }}
            onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
            onToggleSave={handleToggleSaveCurrentThread}
            onNavigateThread={handleSelectThread}
          />
        )}
      </main>
    </div>
  );
}
