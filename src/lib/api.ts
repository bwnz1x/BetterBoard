import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { BoardSummary, RawPost, ThreadFetchResult } from "./types";

function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

export async function fetchBoards(): Promise<BoardSummary[]> {
  if (isTauriRuntime()) {
    return invoke<BoardSummary[]>("fetch_boards");
  }
  const resp = await fetch("/api/4cdn/boards.json");
  if (!resp.ok) throw new Error(`HTTP ${resp.status} loading boards`);
  const data = (await resp.json()) as { boards: BoardSummary[] };
  return data.boards;
}

export async function fetchCatalog(board: string): Promise<RawPost[]> {
  if (isTauriRuntime()) {
    return invoke<RawPost[]>("fetch_catalog", { board });
  }
  const resp = await fetch(`/api/4cdn/${board}/catalog.json`);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} loading /${board}/ catalog`);
  const pages = (await resp.json()) as Array<{ threads: RawPost[] }>;
  return pages.flatMap((p) => p.threads);
}

export async function fetchThread(
  board: string,
  threadId: number,
): Promise<ThreadFetchResult> {
  if (isTauriRuntime()) {
    return invoke<ThreadFetchResult>("fetch_thread", {
      board,
      threadId,
    });
  }
  const resp = await fetch(`/api/4cdn/${board}/thread/${threadId}.json`);
  if (resp.status === 404) {
    return {
      board,
      thread_id: threadId,
      posts: [],
      not_modified: false,
      archived_or_missing: true,
    };
  }
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} loading /${board}/thread/${threadId}`);
  }
  const data = (await resp.json()) as { posts: RawPost[] };
  return {
    board,
    thread_id: threadId,
    posts: data.posts,
    not_modified: false,
    archived_or_missing: false,
  };
}

export function getThumbnailUrl(board: string, tim: number): string {
  const file = `${tim}s.jpg`;
  if (isTauriRuntime()) {
    return `chanmedia://localhost/${board}/${file}`;
  }
  return `/api/4media/${board}/${file}`;
}

export function getFullMediaUrl(board: string, tim: number, ext: string): string {
  const file = `${tim}${ext}`;
  if (isTauriRuntime()) {
    return `chanmedia://localhost/${board}/${file}`;
  }
  return `/api/4media/${board}/${file}`;
}

export function getExternalThreadUrl(
  board: string,
  threadId: number,
  postNo?: number,
): string {
  const hash = postNo ? `#p${postNo}` : "";
  return `https://boards.4chan.org/${board}/thread/${threadId}${hash}`;
}

export async function openExternalReply(
  board: string,
  threadId: number,
  postNo?: number,
): Promise<void> {
  const url = getExternalThreadUrl(board, threadId, postNo);
  if (isTauriRuntime()) {
    await openUrl(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
