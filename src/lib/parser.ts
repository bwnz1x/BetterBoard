import type { CommentToken, RawPost, ThreadNode, ThreadTree } from "./types";

const ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#039;": "'", "&#39;": "'", "&apos;": "'", "&nbsp;": " ",
};

export const decodeHtmlEntities = (input: string): string =>
  input
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#0?39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number.parseInt(d, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)));

export const stripHtmlToPlainText = (html?: string): string =>
  html ? decodeHtmlEntities(html.replace(/<br\s*\/?>/gi, "\n").replace(/<wbr\s*\/?>/gi, "").replace(/<[^>]+>/g, "")).trim() : "";

export function parseCommentHtml(html: string | undefined, opNo: number, validPostNos?: Set<number>) {
  if (!html) return { tokens: [] as CommentToken[], quotedNos: [] as number[] };
  const quoted = new Set<number>();
  return { tokens: tokenize(html.replace(/<wbr\s*\/?>/gi, ""), opNo, validPostNos, quoted), quotedNos: Array.from(quoted) };
}

function tokenize(html: string, opNo: number, valid: Set<number> | undefined, quoted: Set<number>): CommentToken[] {
  const tokens: CommentToken[] = [];
  const pushText = (s: string) => { const t = decodeHtmlEntities(s); if (t) tokens.push({ kind: "text", text: t }); };

  for (let i = 0; i < html.length; ) {
    const lt = html.indexOf("<", i);
    if (lt === -1) { pushText(html.slice(i)); break; }
    if (lt > i) pushText(html.slice(i, lt));
    const gt = html.indexOf(">", lt);
    if (gt === -1) { pushText(html.slice(lt)); break; }

    const tag = html.slice(lt + 1, gt);
    const low = tag.toLowerCase();

    if (low.startsWith("br")) {
      tokens.push({ kind: "break" });
      i = gt + 1;
    } else if (low.startsWith("a ")) {
      const close = html.indexOf("</a>", gt + 1);
      const inner = close === -1 ? "" : html.slice(gt + 1, close);
      const href = /href="([^"]+)"/i.exec(tag)?.[1] ?? "";
      const same = /^#p(\d+)$/.exec(href);
      const cross = /^\/([a-z0-9]+)\/thread\/(\d+)(?:#p(\d+))?/i.exec(href);
      if (same) {
        const postNo = +same[1];
        quoted.add(postNo);
        tokens.push({ kind: "quotelink", postNo, isOp: postNo === opNo, isDead: valid ? !valid.has(postNo) : false });
      } else if (cross) {
        const crossThread = +cross[2];
        tokens.push({ kind: "quotelink", postNo: cross[3] ? +cross[3] : crossThread, crossBoard: cross[1], crossThread, isOp: false, isDead: false });
      } else {
        pushText(inner.replace(/<[^>]+>/g, ""));
      }
      i = close === -1 ? gt + 1 : close + 4;
    } else if (low.startsWith("span")) {
      const close = matchClose(html, "span", gt + 1);
      const inner = close === -1 ? "" : html.slice(gt + 1, close);
      const plain = decodeHtmlEntities(inner.replace(/<[^>]+>/g, ""));
      if (/class="[^"]*\bdeadlink\b[^"]*"/i.test(tag)) {
        const m = />>(\d+)/.exec(plain);
        if (m) tokens.push({ kind: "quotelink", postNo: +m[1], isOp: false, isDead: true });
        else if (plain) tokens.push({ kind: "text", text: plain });
      } else if (/class="[^"]*\bquote\b[^"]*"/i.test(tag)) {
        if (plain) tokens.push({ kind: "greentext", text: plain });
      } else {
        tokens.push(...tokenize(inner, opNo, valid, quoted));
      }
      i = close === -1 ? gt + 1 : close + 7;
    } else if (low === "s" || low.startsWith("s ")) {
      const close = html.indexOf("</s>", gt + 1);
      const children = tokenize(close === -1 ? "" : html.slice(gt + 1, close), opNo, valid, quoted);
      if (children.length) tokens.push({ kind: "spoiler", children });
      i = close === -1 ? gt + 1 : close + 4;
    } else if (low.startsWith("pre")) {
      const close = html.indexOf("</pre>", gt + 1);
      const text = stripHtmlToPlainText(close === -1 ? "" : html.slice(gt + 1, close));
      if (text) tokens.push({ kind: "code", text });
      i = close === -1 ? gt + 1 : close + 6;
    } else {
      i = gt + 1;
    }
  }
  return tokens;
}

function matchClose(html: string, tag: string, from: number): number {
  const open = `<${tag}`, close = `</${tag}>`;
  for (let depth = 1, pos = from; pos < html.length; ) {
    const o = html.indexOf(open, pos), c = html.indexOf(close, pos);
    if (c === -1) return -1;
    if (o !== -1 && o < c) { depth++; pos = o + open.length; }
    else if (--depth === 0) return c;
    else pos = c + close.length;
  }
  return -1;
}

export function buildThreadTree(posts: RawPost[], prevSeen?: Set<number>): ThreadTree | null {
  if (!posts.length) return null;
  const opNo = posts[0].no;
  const validNos = new Set(posts.map((p) => p.no));
  const byNo = new Map<number, ThreadNode>();
  const uniqueIds = new Set<string>();
  const mediaPosts: RawPost[] = [];

  for (const post of posts) {
    if (post.id) uniqueIds.add(post.id);
    if (post.tim && post.ext && !post.filedeleted) mediaPosts.push(post);
    const { tokens, quotedNos } = parseCommentHtml(post.com, opNo, validNos);
    byNo.set(post.no, {
      post, tokens, parentNo: null, quotedNos, backlinkNos: [], children: [], depth: 0, descendantCount: 0,
      isNew: Boolean(prevSeen && prevSeen.size > 0 && !prevSeen.has(post.no)),
    });
  }

  const topLevelReplies: ThreadNode[] = [];
  for (let i = 1; i < posts.length; i++) {
    const node = byNo.get(posts[i].no)!;
    for (const q of node.quotedNos) {
      const target = byNo.get(q);
      if (target && target.post.no !== node.post.no) target.backlinkNos.push(node.post.no);
    }
    const parents = node.quotedNos.filter((q) => q !== opNo && q < node.post.no && byNo.has(q));
    if (parents.length) {
      node.parentNo = Math.max(...parents);
      byNo.get(node.parentNo)!.children.push(node);
    } else {
      topLevelReplies.push(node);
    }
  }

  topLevelReplies.sort((a, b) => b.post.no - a.post.no);
  const finalize = (node: ThreadNode, depth: number): number => {
    node.depth = depth;
    node.children.sort((a, b) => a.post.no - b.post.no);
    return (node.descendantCount = node.children.reduce((n, c) => n + 1 + finalize(c, depth + 1), 0));
  };
  topLevelReplies.forEach((n) => finalize(n, 0));

  return { op: byNo.get(opNo)!, topLevelReplies, byNo, mediaPosts, totalReplies: Math.max(0, posts.length - 1), totalImages: mediaPosts.length, uniquePosters: uniqueIds.size };
}

export function formatRelativeTime(unixSeconds: number, nowMs = Date.now()): string {
  const s = Math.max(0, Math.floor(nowMs / 1000) - unixSeconds);
  if (s < 45) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.round(kb)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}
