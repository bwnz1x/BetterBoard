import { describe, expect, test } from "bun:test";
import { buildThreadTree, parseCommentHtml } from "./parser";
import type { RawPost } from "./types";

describe("parseCommentHtml", () => {
  test("parses quotelinks, greentext, spoilers, and line breaks", () => {
    const html =
      '<a href="#p100" class="quotelink">&gt;&gt;100</a><br><span class="quote">&gt;be me</span><br>plain text <s>secret</s>';
    const result = parseCommentHtml(html, 100, new Set([100, 101]));

    expect(result.quotedNos).toEqual([100]);
    expect(result.tokens).toEqual([
      { kind: "quotelink", postNo: 100, isOp: true, isDead: false },
      { kind: "break" },
      { kind: "greentext", text: ">be me" },
      { kind: "break" },
      { kind: "text", text: "plain text " },
      { kind: "spoiler", children: [{ kind: "text", text: "secret" }] },
    ]);
  });
});

describe("buildThreadTree", () => {
  test("anchors OP, sorts top-level newest-first, nested oldest-first, and attaches multi-quotes to latest parent", () => {
    const posts: RawPost[] = [
      { no: 100, time: 1000, sub: "Thread OP", com: "OP text" },
      { no: 101, time: 1010, com: '<a href="#p100" class="quotelink">&gt;&gt;100</a> first top' },
      { no: 102, time: 1020, com: "second top no quote" },
      { no: 103, time: 1030, com: '<a href="#p101" class="quotelink">&gt;&gt;101</a> child A of 101' },
      { no: 104, time: 1040, com: '<a href="#p101" class="quotelink">&gt;&gt;101</a> child B of 101' },
      {
        no: 105,
        time: 1050,
        com: '<a href="#p101" class="quotelink">&gt;&gt;101</a> <a href="#p103" class="quotelink">&gt;&gt;103</a> multi-quote attaches to 103',
      },
      { no: 106, time: 1060, com: "newest top level" },
    ];

    const tree = buildThreadTree(posts);
    expect(tree).not.toBeNull();
    if (!tree) return;

    expect(tree.op.post.no).toBe(100);
    // Top-level replies are newest-first: 106, 102, 101.
    expect(tree.topLevelReplies.map((n) => n.post.no)).toEqual([106, 102, 101]);

    // Children of 101 are oldest-first: 103, 104.
    const node101 = tree.byNo.get(101)!;
    expect(node101.children.map((n) => n.post.no)).toEqual([103, 104]);
    expect(node101.descendantCount).toBe(3);

    // Multi-quote post 105 attaches to latest non-OP parent (103), not duplicated under 101.
    const node103 = tree.byNo.get(103)!;
    expect(node103.children.map((n) => n.post.no)).toEqual([105]);
    expect(node103.depth).toBe(1);
    expect(tree.byNo.get(105)!.depth).toBe(2);

    // Backlinks still record every quote, including 105 -> 101.
    expect(node101.backlinkNos).toEqual([103, 104, 105]);
    expect(tree.op.backlinkNos).toEqual([101]);
  });
});
