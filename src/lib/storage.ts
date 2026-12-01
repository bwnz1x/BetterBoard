import { useCallback, useState } from "react";

export const DEFAULT_PINNED_BOARDS = ["g", "v", "a", "wg", "mu", "sci", "diy", "lit"];

export function useStoredState<T>(key: string, fallback: T, parse: (raw: string) => T | null, serialize: (val: T) => string = JSON.stringify) {
  const [value, setValue] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); return raw !== null ? (parse(raw) ?? fallback) : fallback; } catch { return fallback; }
  });
  const update = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      try { localStorage.setItem(key, serialize(resolved)); } catch {}
      return resolved;
    });
  }, [key, serialize]);
  return [value, update] as const;
}
