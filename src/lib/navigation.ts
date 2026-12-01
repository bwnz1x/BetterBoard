import type { AppView } from "./types";

export interface NavHistory {
  entries: AppView[];
  index: number;
}

export function viewsEqual(a: AppView, b: AppView): boolean {
  if (a.kind !== b.kind || a.board !== b.board) return false;
  if (a.kind === "thread" && b.kind === "thread") return a.threadId === b.threadId;
  return true;
}

export function createHistory(initial: AppView): NavHistory {
  return { entries: [initial], index: 0 };
}

export function currentView(history: NavHistory): AppView {
  return history.entries[history.index];
}

export function pushView(history: NavHistory, view: AppView): NavHistory {
  const cur = currentView(history);
  if (viewsEqual(cur, view)) return history;
  const nextEntries = history.entries.slice(0, history.index + 1);
  nextEntries.push(view);
  const maxEntries = 50;
  if (nextEntries.length > maxEntries) {
    const trimmed = nextEntries.slice(nextEntries.length - maxEntries);
    return { entries: trimmed, index: trimmed.length - 1 };
  }
  return { entries: nextEntries, index: nextEntries.length - 1 };
}

export function canGoBack(history: NavHistory): boolean {
  return history.index > 0;
}

export function canGoForward(history: NavHistory): boolean {
  return history.index < history.entries.length - 1;
}

export function goBack(history: NavHistory): NavHistory {
  if (!canGoBack(history)) return history;
  return { ...history, index: history.index - 1 };
}

export function goForward(history: NavHistory): NavHistory {
  if (!canGoForward(history)) return history;
  return { ...history, index: history.index + 1 };
}
