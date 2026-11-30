import type { CommentToken, RawPost, ThreadNode, ThreadTree } from "./types";

const ENTITY_MAP: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#039;": "'",
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#0?39);/g, (m) => ENTITY_MAP[m] ?? m)
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

export function stripHtmlToPlainText(html: string | undefined): string {
  if (!html) return "";
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<wbr\s*\/?>/gi, "")
    .replace(/<[^>]+>/g, "");
  return decodeHtmlEntities(withBreaks).trim();
}

export interface ParsedComment {
  tokens: CommentToken[];
  quotedNos: number[];
}

/**
 * Parses 4chan's HTML comment subset into structured tokens.
 * Handles quotelinks (same-thread and cross-board), greentext spans,
 * spoiler tags, code blocks, and line breaks.
 */
export function parseCommentHtml(
  html: string | undefined,
  opNo: number,
  validPostNos?: Set<number>,
): ParsedComment {
  if (!html) return { tokens: [], quotedNos: [] };

  const cleaned = html.replace(/<wbr\s*\/?>/gi, "");
  const quotedSet = new Set<number>();
  const tokens = tokenizeSegment(cleaned, opNo, validPostNos, quotedSet);

  return {
    tokens,
    quotedNos: Array.from(quotedSet),
  };
}

function tokenizeSegment(
  html: string,
  opNo: number,
  validPostNos: Set<number> | undefined,
  quotedSet: Set<number>,
): CommentToken[] {
  const tokens: CommentToken[] = [];
  let cursor = 0;

  while (cursor < html.length) {
    const lt = html.indexOf("<", cursor);
    if (lt === -1) {
      const text = decodeHtmlEntities(html.slice(cursor));
      if (text) tokens.push({ kind: "text", text });
      break;
    }

    if (lt > cursor) {
      const text = decodeHtmlEntities(html.slice(cursor, lt));
      if (text) tokens.push({ kind: "text", text });
    }

    const gt = html.indexOf(">", lt);
    if (gt === -1) {
      const text = decodeHtmlEntities(html.slice(lt));
      if (text) tokens.push({ kind: "text", text });
      break;
    }

    const tagRaw = html.slice(lt + 1, gt);
    const tagLower = tagRaw.toLowerCase();

    if (tagLower.startsWith("br")) {
      tokens.push({ kind: "break" });
      cursor = gt + 1;
      continue;
    }

    if (tagLower.startsWith("a ")) {
      const closeIdx = html.indexOf("</a>", gt + 1);
      const inner = closeIdx === -1 ? "" : html.slice(gt + 1, closeIdx);
      const innerText = decodeHtmlEntities(inner.replace(/<[^>]+>/g, ""));
      const hrefMatch = /href="([^"]+)"/i.exec(tagRaw);
      const href = hrefMatch ? hrefMatch[1] : "";

      const sameThreadMatch = /^#p(\d+)$/.exec(href);
      const crossMatch = /^\/([a-z0-9]+)\/thread\/(\d+)(?:#p(\d+))?/i.exec(href);

      if (sameThreadMatch) {
        const postNo = Number.parseInt(sameThreadMatch[1], 10);
        if (Number.isFinite(postNo)) {
          quotedSet.add(postNo);
          tokens.push({
            kind: "quotelink",
            postNo,
            isOp: postNo === opNo,
            isDead: validPostNos ? !validPostNos.has(postNo) : false,
          });
        }
      } else if (crossMatch) {
        const crossBoard = crossMatch[1];
        const crossThread = Number.parseInt(crossMatch[2], 10);
        const postNo = crossMatch[3]
          ? Number.parseInt(crossMatch[3], 10)
          : crossThread;
        tokens.push({
          kind: "quotelink",
          postNo,
          crossBoard,
          crossThread,
          isOp: false,
          isDead: false,
        });
      } else if (innerText) {
        tokens.push({ kind: "text", text: innerText });
      }

      cursor = closeIdx === -1 ? gt + 1 : closeIdx + 4;
      continue;
    }

    if (tagLower.startsWith("span")) {
      const closeIdx = findMatchingClose(html, "span", gt + 1);
      const inner = closeIdx === -1 ? "" : html.slice(gt + 1, closeIdx);
      const isQuote = /class="[^"]*\bquote\b[^"]*"/i.test(tagRaw);
      const isDeadlink = /class="[^"]*\bdeadlink\b[^"]*"/i.test(tagRaw);

      if (isDeadlink) {
        const plain = decodeHtmlEntities(inner.replace(/<[^>]+>/g, ""));
        const numMatch = />>(\d+)/.exec(plain);
        if (numMatch) {
          tokens.push({
            kind: "quotelink",
            postNo: Number.parseInt(numMatch[1], 10),
            isOp: false,
            isDead: true,
          });
        } else if (plain) {
          tokens.push({ kind: "text", text: plain });
        }
      } else if (isQuote) {
        const plain = decodeHtmlEntities(inner.replace(/<[^>]+>/g, ""));
        if (plain) tokens.push({ kind: "greentext", text: plain });
      } else {
        tokens.push(
          ...tokenizeSegment(inner, opNo, validPostNos, quotedSet),
        );
      }

      cursor = closeIdx === -1 ? gt + 1 : closeIdx + 7;
      continue;
    }

    if (tagLower === "s" || tagLower.startsWith("s ")) {
      const closeIdx = html.indexOf("</s>", gt + 1);
      const inner = closeIdx === -1 ? "" : html.slice(gt + 1, closeIdx);
      const children = tokenizeSegment(inner, opNo, validPostNos, quotedSet);
      if (children.length > 0) {
        tokens.push({ kind: "spoiler", children });
      }
      cursor = closeIdx === -1 ? gt + 1 : closeIdx + 4;
      continue;
    }

    if (tagLower.startsWith("pre")) {
      const closeIdx = html.indexOf("</pre>", gt + 1);
      const inner = closeIdx === -1 ? "" : html.slice(gt + 1, closeIdx);
      const plain = decodeHtmlEntities(
        inner.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""),
      );
      if (plain) tokens.push({ kind: "code", text: plain });
      cursor = closeIdx === -1 ? gt + 1 : closeIdx + 6;
      continue;
    }

    // Skip any other wrapper tag cleanly without losing inner text.
    cursor = gt + 1;
  }

  return tokens;
}

function findMatchingClose(html: string, tag: string, fromIndex: number): number {
  const openToken = `<${tag}`;
  const closeToken = `</${tag}>`;
  let depth = 1;
  let pos = fromIndex;

  while (pos < html.length) {
    const nextOpen = html.indexOf(openToken, pos);
    const nextClose = html.indexOf(closeToken, pos);
    if (nextClose === -1) return -1;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      pos = nextOpen + openToken.length;
    } else {
      depth -= 1;
      if (depth === 0) return nextClose;
      pos = nextClose + closeToken.length;
    }
  }
  return -1;
}

/**
 * Builds the Reddit-style nested thread tree from a flat 4chan posts array:
 * - OP is anchored at the root.
 * - Multi-quote replies attach to their latest non-OP quoted parent (preventing duplicates).
 * - Top-level replies are sorted newest-first.
 * - Nested sub-replies are sorted oldest-first so sub-conversations read naturally.
 */
export function buildThreadTree(
  posts: RawPost[],
  previouslySeenNos?: Set<number>,
): ThreadTree | null {
  if (posts.length === 0) return null;

  const opPost = posts[0];
  const validNos = new Set(posts.map((p) => p.no));
  const byNo = new Map<number, ThreadNode>();
  const uniqueIds = new Set<string>();
  const mediaPosts: RawPost[] = [];
  let totalImages = 0;

  for (const post of posts) {
    if (post.id) uniqueIds.add(post.id);
    if (post.tim && post.ext && !post.filedeleted) {
      totalImages += 1;
      mediaPosts.push(post);
    }

    const parsed = parseCommentHtml(post.com, opPost.no, validNos);
    const node: ThreadNode = {
      post,
      tokens: parsed.tokens,
      parentNo: null,
      quotedNos: parsed.quotedNos,
      backlinkNos: [],
      children: [],
      depth: 0,
      descendantCount: 0,
      isNew: previouslySeenNos
        ? previouslySeenNos.size > 0 && !previouslySeenNos.has(post.no)
        : false,
    };
    byNo.set(post.no, node);
  }

  const opNode = byNo.get(opPost.no)!;
  const topLevelReplies: ThreadNode[] = [];

  for (let i = 1; i < posts.length; i += 1) {
    const node = byNo.get(posts[i].no)!;

    // Record backlinks on every valid post quoted by this node (including OP).
    for (const targetNo of node.quotedNos) {
      const target = byNo.get(targetNo);
      if (target && target.post.no !== node.post.no) {
        target.backlinkNos.push(node.post.no);
      }
    }

    // Choose the latest valid non-OP quoted post with postNo < node.post.no as parent.
    const validParents = node.quotedNos.filter(
      (q) => q !== opPost.no && q < node.post.no && byNo.has(q),
    );

    if (validParents.length > 0) {
      const parentNo = Math.max(...validParents);
      const parent = byNo.get(parentNo)!;
      node.parentNo = parentNo;
      parent.children.push(node);
    } else {
      topLevelReplies.push(node);
    }
  }

  // Sort top-level replies newest-first.
  topLevelReplies.sort((a, b) => b.post.no - a.post.no);

  // Recursively sort nested children oldest-first, assign depths, and count descendants.
  const finalizeBranch = (node: ThreadNode, depth: number): number => {
    node.depth = depth;
    node.children.sort((a, b) => a.post.no - b.post.no);
    let count = 0;
    for (const child of node.children) {
      count += 1 + finalizeBranch(child, depth + 1);
    }
    node.descendantCount = count;
    return count;
  };

  for (const top of topLevelReplies) {
    finalizeBranch(top, 0);
  }

  return {
    op: opNode,
    topLevelReplies,
    byNo,
    mediaPosts,
    totalReplies: Math.max(0, posts.length - 1),
    totalImages,
    uniquePosters: uniqueIds.size,
  };
}

export function formatRelativeTime(unixSeconds: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor(nowMs / 1000) - unixSeconds);
  if (diffSec < 45) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatFileSize(bytes: number | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
