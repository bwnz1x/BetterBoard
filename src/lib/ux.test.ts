import { describe, expect, test } from "bun:test";
import { canGoBack, canGoForward, createHistory, currentView, goBack, goForward, pushView } from "./navigation";
import { buildThreadTree } from "./parser";
import { collectAllReplies, countMatchingNodes, countPosterPosts, nodeMatchesFilter, sortFlatReplies } from "./threadFilter";
import type { RawPost } from "./types";

describe("navigation history", () => {
  test("pushes distinct views, ignores consecutive duplicates, and navigates back/forward", () => {
    let h = createHistory({ kind: "catalog", board: "g" });
    expect(canGoBack(h)).toBe(false);
    expect(canGoForward(h)).toBe(false);

    h = pushView(h, { kind: "catalog", board: "g" });
    expect(h.entries.length).toBe(1);

    h = pushView(h, { kind: "thread", board: "g", threadId: 100 });
    h = pushView(h, { kind: "thread", board: "v", threadId: 200 });
    expect(h.entries.length).toBe(3);
    expect(canGoBack(h)).toBe(true);
    expect(canGoForward(h)).toBe(false);

    h = goBack(h);
    expect(currentView(h)).toEqual({ kind: "thread", board: "g", threadId: 100 });
    expect(canGoForward(h)).toBe(true);

    h = pushView(h, { kind: "catalog", board: "a" });
    expect(h.entries.length).toBe(3);
    expect(canGoForward(h)).toBe(false);
    expect(currentView(h)).toEqual({ kind: "catalog", board: "a" });

    h = goBack(h);
    h = goForward(h);
    expect(currentView(h)).toEqual({ kind: "catalog", board: "a" });
  });
});

describe("thread filtering and flat sorting", () => {
  const posts: RawPost[] = [
    { no: 100, time: 1000, sub: "Linux desktop", com: "OP post", id: "AAA111" },
    { no: 101, time: 1010, com: '<a href="#p100">&gt;&gt;100</a> Arch btw', id: "BBB222", tim: 12345, filename: "rice", ext: ".png" },
    { no: 102, time: 1020, com: '<a href="#p101">&gt;&gt;101</a> nice rice', id: "AAA111" },
    { no: 103, time: 1030, com: '<a href="#p101">&gt;&gt;101</a> video clip', id: "CCC333", tim: 12346, filename: "demo", ext: ".webm" },
  ];

  test("filters by text, media, and poster ID", () => {
    const tree = buildThreadTree(posts)!;
    expect(countPosterPosts(tree, "AAA111")).toBe(2);
    expect(countMatchingNodes(tree, { query: "", mediaOnly: true, posterId: null })).toBe(2);
    expect(countMatchingNodes(tree, { query: "rice", mediaOnly: false, posterId: null })).toBe(2);
    expect(countMatchingNodes(tree, { query: "", mediaOnly: false, posterId: "AAA111" })).toBe(1);
    expect(nodeMatchesFilter(tree.byNo.get(103)!, { query: "demo.webm", mediaOnly: true, posterId: null })).toBe(true);
  });

  test("sorts flat replies by newest, chronological, and most-replied", () => {
    const tree = buildThreadTree(posts)!;
    const all = collectAllReplies(tree);
    expect(sortFlatReplies(all, "newest").map((n) => n.post.no)).toEqual([103, 102, 101]);
    expect(sortFlatReplies(all, "chronological").map((n) => n.post.no)).toEqual([101, 102, 103]);
    expect(sortFlatReplies(all, "most-replied").map((n) => n.post.no)).toEqual([101, 103, 102]);
  });
});
