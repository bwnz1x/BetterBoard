import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { BoardSummary, RawPost, ThreadFetchResult } from "./types";

const isTauri = () =>
  typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

const mediaUrl = (board: string, file: string) =>
  isTauri() ? `chanmedia://localhost/${board}/${file}` : `/api/4media/${board}/${file}`;

export const getThumbnailUrl = (board: string, tim: number) => mediaUrl(board, `${tim}s.jpg`);
export const getFullMediaUrl = (board: string, tim: number, ext: string) => mediaUrl(board, `${tim}${ext}`);

export async function fetchBoards(): Promise<BoardSummary[]> {
  if (isTauri()) return invoke<BoardSummary[]>("fetch_boards");
  const r = await fetch("/api/4cdn/boards.json");
  if (!r.ok) throw new Error(`HTTP ${r.status} loading boards`);
  return ((await r.json()) as { boards: BoardSummary[] }).boards;
}

export async function fetchCatalog(board: string): Promise<RawPost[]> {
  if (isTauri()) return invoke<RawPost[]>("fetch_catalog", { board });
  const r = await fetch(`/api/4cdn/${board}/catalog.json`);
  if (!r.ok) throw new Error(`HTTP ${r.status} loading /${board}/ catalog`);
  return ((await r.json()) as Array<{ threads: RawPost[] }>).flatMap((p) => p.threads);
}

export async function fetchThread(board: string, threadId: number): Promise<ThreadFetchResult> {
  if (isTauri()) return invoke<ThreadFetchResult>("fetch_thread", { board, threadId });
  const r = await fetch(`/api/4cdn/${board}/thread/${threadId}.json`);
  if (r.status === 404) {
    return { board, thread_id: threadId, posts: [], not_modified: false, archived_or_missing: true };
  }
  if (!r.ok) throw new Error(`HTTP ${r.status} loading /${board}/thread/${threadId}`);
  const data = (await r.json()) as { posts: RawPost[] };
  return { board, thread_id: threadId, posts: data.posts, not_modified: false, archived_or_missing: false };
}

export async function openExternalReply(board: string, threadId: number, postNo?: number): Promise<void> {
  const url = `https://boards.4chan.org/${board}/thread/${threadId}${postNo ? `#p${postNo}` : ""}`;
  if (isTauri()) await openUrl(url);
  else window.open(url, "_blank", "noopener,noreferrer");
}
