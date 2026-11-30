import type { CatalogViewMode, SavedThread } from "./types";

const PINNED_KEY = "betterboard:pinnedBoards:v1";
const SAVED_KEY = "betterboard:savedThreads:v1";
const VIEW_MODE_KEY = "betterboard:catalogViewMode:v1";

export const DEFAULT_PINNED_BOARDS = [
  "g",
  "v",
  "a",
  "wg",
  "mu",
  "sci",
  "diy",
  "lit",
];

export function loadPinnedBoards(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_KEY);
    if (!raw) return DEFAULT_PINNED_BOARDS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((b): b is string => typeof b === "string");
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PINNED_BOARDS;
}

export function savePinnedBoards(boards: string[]): void {
  try {
    localStorage.setItem(PINNED_KEY, JSON.stringify(boards));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedThreads(): SavedThread[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as SavedThread[];
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveSavedThreads(threads: SavedThread[]): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(threads));
  } catch {
    // ignore storage errors
  }
}

export function loadCatalogViewMode(): CatalogViewMode {
  try {
    const raw = localStorage.getItem(VIEW_MODE_KEY);
    if (raw === "grid" || raw === "feed") return raw;
  } catch {
    // ignore
  }
  return "feed";
}

export function saveCatalogViewMode(mode: CatalogViewMode): void {
  try {
    localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // ignore
  }
}
