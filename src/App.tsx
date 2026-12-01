import { useCallback, useEffect, useRef, useState } from "react";
import { CatalogView } from "./components/CatalogView";
import { QuickSwitcher } from "./components/QuickSwitcher";
import { Sidebar } from "./components/Sidebar";
import { ThreadView } from "./components/ThreadView";
import { fetchBoards, fetchCatalog, fetchThread } from "./lib/api";
import { canGoBack, canGoForward, createHistory, currentView, goBack, goForward, pushView } from "./lib/navigation";
import { buildThreadTree, decodeHtmlEntities, stripHtmlToPlainText } from "./lib/parser";
import { DEFAULT_PINNED_BOARDS, useStoredState } from "./lib/storage";
import type {
  AppView,
  BoardSummary,
  CatalogBoardCache,
  CatalogSort,
  CatalogViewMode,
  RawPost,
  SavedThread,
  ThreadLayout,
  ThreadTree,
} from "./lib/types";

const REFRESH_SEC = 30;
const CATALOG_STALE_MS = 120_000;

const parseArr = <T,>(raw: string, guard?: (v: unknown[]) => T[] | null) => {
  const v = JSON.parse(raw);
  return Array.isArray(v) ? (guard ? guard(v) : (v as T[])) : null;
};

const parseBool = (raw: string) => (raw === "true" ? true : raw === "false" ? false : null);

export function App() {
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [pinnedBoards, setPinnedBoards] = useStoredState("betterboard:pinnedBoards:v1", DEFAULT_PINNED_BOARDS, (r) =>
    parseArr<string>(r, (v) => (v.length ? v.filter((b): b is string => typeof b === "string") : null)),
  );
  const [savedThreads, setSavedThreads] = useStoredState<SavedThread[]>("betterboard:savedThreads:v1", [], (r) =>
    parseArr<SavedThread>(r),
  );
  const [viewMode, setViewMode] = useStoredState<CatalogViewMode>(
    "betterboard:catalogViewMode:v1",
    "feed",
    (r) => (r === "grid" || r === "feed" ? r : null),
    (v) => v,
  );
  const [threadLayout, setThreadLayout] = useStoredState<ThreadLayout>(
    "betterboard:threadLayout:v1",
    "threaded",
    (r) => (r === "threaded" || r === "flat" ? r : null),
    (v) => v,
  );
  const [sfwMode, setSfwMode] = useStoredState<boolean>("betterboard:sfwMode:v1", false, parseBool, String);
  const [sidebarCollapsed, setSidebarCollapsed] = useStoredState<boolean>("betterboard:sidebarCollapsed:v1", false, parseBool, String);

  const [history, setHistory] = useState(() => createHistory({ kind: "catalog", board: pinnedBoards[0] || "g" }));
  const view = currentView(history);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);

  const catalogCacheRef = useRef<Map<string, CatalogBoardCache>>(new Map());
  const [catalog, setCatalog] = useState<{
    board: string;
    threads: RawPost[];
    query: string;
    sort: CatalogSort;
    scrollTop: number;
    loading: boolean;
    refreshing: boolean;
    error: string | null;
  }>({
    board: view.board,
    threads: [],
    query: "",
    sort: "bump",
    scrollTop: 0,
    loading: false,
    refreshing: false,
    error: null,
  });

  const [thread, setThread] = useState<{
    tree: ThreadTree | null;
    loading: boolean;
    refreshing: boolean;
    error: string | null;
    archived: boolean;
  }>({ tree: null, loading: false, refreshing: false, error: null, archived: false });

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [secondsToRefresh, setSecondsToRefresh] = useState(REFRESH_SEC);
  const [unreadNos, setUnreadNos] = useState<Set<number>>(new Set());
  const seenNosRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    fetchBoards().then(setBoards).catch(() => {});
  }, []);

  const navigate = useCallback((next: AppView) => {
    setHistory((h) => pushView(h, next));
  }, []);

  const handleGoBack = useCallback(() => setHistory((h) => goBack(h)), []);
  const handleGoForward = useCallback(() => setHistory((h) => goForward(h)), []);

  const loadCatalog = useCallback(async (board: string, force = false) => {
    const cached = catalogCacheRef.current.get(board);
    if (cached && !force && Date.now() - cached.fetchedAt < CATALOG_STALE_MS) {
      setCatalog({
        board,
        threads: cached.threads,
        query: cached.query,
        sort: cached.sort,
        scrollTop: cached.scrollTop,
        loading: false,
        refreshing: false,
        error: null,
      });
      return;
    }

    setCatalog((c) => ({
      board,
      threads: cached ? cached.threads : c.board === board ? c.threads : [],
      query: cached ? cached.query : c.board === board ? c.query : "",
      sort: cached ? cached.sort : c.board === board ? c.sort : "bump",
      scrollTop: cached ? cached.scrollTop : c.board === board ? c.scrollTop : 0,
      loading: !force && !cached,
      refreshing: force || Boolean(cached),
      error: null,
    }));

    try {
      const threads = await fetchCatalog(board);
      const prev = catalogCacheRef.current.get(board);
      const entry: CatalogBoardCache = {
        threads,
        query: prev?.query ?? "",
        sort: prev?.sort ?? "bump",
        scrollTop: prev?.scrollTop ?? 0,
        fetchedAt: Date.now(),
      };
      catalogCacheRef.current.set(board, entry);
      setCatalog((c) => (c.board === board ? { ...c, threads, loading: false, refreshing: false, error: null } : c));
    } catch (err) {
      setCatalog((c) =>
        c.board === board
          ? { ...c, loading: false, refreshing: false, error: err instanceof Error ? err.message : "Failed to load catalog" }
          : c,
      );
    }
  }, []);

  const updateCatalogCacheField = useCallback(
    <K extends "query" | "sort" | "scrollTop">(board: string, key: K, value: CatalogBoardCache[K]) => {
      const existing = catalogCacheRef.current.get(board);
      if (existing) {
        existing[key] = value;
      } else {
        catalogCacheRef.current.set(board, {
          threads: [],
          query: key === "query" ? (value as string) : "",
          sort: key === "sort" ? (value as CatalogSort) : "bump",
          scrollTop: key === "scrollTop" ? (value as number) : 0,
          fetchedAt: 0,
        });
      }
      if (key !== "scrollTop") {
        setCatalog((c) => (c.board === board ? { ...c, [key]: value } : c));
      }
    },
    [],
  );

  const loadThread = useCallback(async (board: string, threadId: number, isRefresh = false) => {
    setThread((t) => ({ ...t, loading: !isRefresh, refreshing: isRefresh, error: null }));
    try {
      const res = await fetchThread(board, threadId);
      if (res.archived_or_missing) {
        return setThread((t) => ({ ...t, loading: false, refreshing: false, archived: true }));
      }
      const prevSeen = seenNosRef.current;
      const arrived: number[] = [];
      if (isRefresh && prevSeen.size > 0) {
        for (const p of res.posts) {
          if (!prevSeen.has(p.no)) arrived.push(p.no);
        }
      }
      const tree = buildThreadTree(res.posts);
      seenNosRef.current = new Set(res.posts.map((p) => p.no));
      if (arrived.length > 0) {
        setUnreadNos((prev) => {
          const next = new Set(prev);
          arrived.forEach((no) => next.add(no));
          return next;
        });
      }
      setThread({ tree, loading: false, refreshing: false, error: null, archived: false });
    } catch (err) {
      setThread((t) => ({
        ...t,
        loading: false,
        refreshing: false,
        error: err instanceof Error ? err.message : "Failed to load thread",
      }));
    }
  }, []);

  useEffect(() => {
    if (view.kind === "catalog") {
      loadCatalog(view.board, false);
      return;
    }
    seenNosRef.current = new Set();
    setUnreadNos(new Set());
    setThread({ tree: null, loading: true, refreshing: false, error: null, archived: false });
    setSecondsToRefresh(REFRESH_SEC);
    loadThread(view.board, view.threadId, false);
  }, [view, loadCatalog, loadThread]);

  useEffect(() => {
    if (view.kind !== "thread" || !autoRefresh || thread.archived) return;
    const timer = window.setInterval(() => {
      setSecondsToRefresh((prev) => {
        if (prev <= 1) {
          loadThread(view.board, view.threadId, true);
          return REFRESH_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, autoRefresh, thread.archived, loadThread]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickSwitcherOpen((o) => !o);
        return;
      }
      if (e.altKey && e.key === "ArrowLeft") {
        e.preventDefault();
        handleGoBack();
        return;
      }
      if (e.altKey && e.key === "ArrowRight") {
        e.preventDefault();
        handleGoForward();
        return;
      }
      if (e.defaultPrevented) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (view.kind === "catalog") loadCatalog(view.board, true);
        else {
          setSecondsToRefresh(REFRESH_SEC);
          loadThread(view.board, view.threadId, true);
        }
      } else if (e.key === "[") {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
      } else if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        setSfwMode((v) => !v);
      } else if (e.key === "Escape" && view.kind === "thread") {
        navigate({ kind: "catalog", board: view.board });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, loadCatalog, loadThread, handleGoBack, handleGoForward, navigate, setSidebarCollapsed, setSfwMode]);

  const onSelectBoard = useCallback((board: string) => navigate({ kind: "catalog", board }), [navigate]);
  const onSelectThread = useCallback((board: string, threadId: number) => navigate({ kind: "thread", board, threadId }), [navigate]);
  const onTogglePin = (board: string) =>
    setPinnedBoards((p) => (p.includes(board) ? p.filter((b) => b !== board) : [...p, board]));
  const onRemoveSaved = (board: string, threadId: number) =>
    setSavedThreads((p) => p.filter((s) => !(s.board === board && s.threadId === threadId)));

  const isSaved = view.kind === "thread" && savedThreads.some((s) => s.board === view.board && s.threadId === view.threadId);
  const onToggleSave = () => {
    if (view.kind !== "thread" || !thread.tree) return;
    const { op, totalReplies } = thread.tree;
    if (isSaved) return onRemoveSaved(view.board, view.threadId);
    setSavedThreads((p) => [
      {
        board: view.board,
        threadId: view.threadId,
        replies: totalReplies,
        savedAt: Date.now(),
        subject:
          (op.post.sub && decodeHtmlEntities(op.post.sub)) ||
          stripHtmlToPlainText(op.post.com).slice(0, 48) ||
          `#${view.threadId}`,
      },
      ...p,
    ]);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        boards={boards}
        pinnedBoards={pinnedBoards}
        savedThreads={savedThreads}
        view={view}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        onOpenQuickSwitcher={() => setQuickSwitcherOpen(true)}
        onSelectBoard={onSelectBoard}
        onSelectThread={onSelectThread}
        onTogglePinBoard={onTogglePin}
        onRemoveSaved={onRemoveSaved}
      />
      <main className="min-w-0 flex-1 overflow-hidden">
        {view.kind === "catalog" ? (
          <CatalogView
            board={view.board}
            boardTitle={boards.find((b) => b.board === view.board)?.title || view.board}
            threads={catalog.board === view.board ? catalog.threads : []}
            loading={catalog.loading}
            refreshing={catalog.refreshing}
            error={catalog.board === view.board ? catalog.error : null}
            viewMode={viewMode}
            query={catalog.board === view.board ? catalog.query : ""}
            sort={catalog.board === view.board ? catalog.sort : "bump"}
            initialScrollTop={catalog.board === view.board ? catalog.scrollTop : 0}
            sfwMode={sfwMode}
            sidebarCollapsed={sidebarCollapsed}
            canBack={canGoBack(history)}
            canForward={canGoForward(history)}
            onChangeViewMode={setViewMode}
            onChangeQuery={(q) => updateCatalogCacheField(view.board, "query", q)}
            onChangeSort={(s) => updateCatalogCacheField(view.board, "sort", s)}
            onScrollChange={(st) => updateCatalogCacheField(view.board, "scrollTop", st)}
            onToggleSfw={() => setSfwMode((v) => !v)}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            onGoBack={handleGoBack}
            onGoForward={handleGoForward}
            onSelectThread={(id) => onSelectThread(view.board, id)}
            onRefresh={() => loadCatalog(view.board, true)}
          />
        ) : (
          <ThreadView
            board={view.board}
            threadId={view.threadId}
            tree={thread.tree}
            loading={thread.loading}
            refreshing={thread.refreshing}
            error={thread.error}
            archivedOrMissing={thread.archived}
            autoRefresh={autoRefresh}
            secondsToRefresh={secondsToRefresh}
            unreadNos={unreadNos}
            isSaved={isSaved}
            layout={threadLayout}
            sfwMode={sfwMode}
            sidebarCollapsed={sidebarCollapsed}
            canBack={canGoBack(history)}
            canForward={canGoForward(history)}
            onChangeLayout={setThreadLayout}
            onToggleSfw={() => setSfwMode((v) => !v)}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            onGoBack={handleGoBack}
            onGoForward={handleGoForward}
            onBackToCatalog={() => onSelectBoard(view.board)}
            onRefresh={() => {
              setSecondsToRefresh(REFRESH_SEC);
              loadThread(view.board, view.threadId, true);
            }}
            onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
            onMarkUnreadRead={() => setUnreadNos(new Set())}
            onToggleSave={onToggleSave}
            onNavigateThread={onSelectThread}
          />
        )}
      </main>

      {quickSwitcherOpen && (
        <QuickSwitcher
          boards={boards}
          pinnedBoards={pinnedBoards}
          savedThreads={savedThreads}
          sfwMode={sfwMode}
          sidebarCollapsed={sidebarCollapsed}
          threadLayout={threadLayout}
          onSelectBoard={onSelectBoard}
          onSelectThread={onSelectThread}
          onToggleSfw={() => setSfwMode((v) => !v)}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          onToggleLayout={() => setThreadLayout((l) => (l === "threaded" ? "flat" : "threaded"))}
          onClose={() => setQuickSwitcherOpen(false)}
        />
      )}
    </div>
  );
}
