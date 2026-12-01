import { decodeHtmlEntities, stripHtmlToPlainText } from "./parser";
import type { ThreadFilterState, ThreadNode, ThreadSort, ThreadTree } from "./types";

export function isFilterActive(filter: ThreadFilterState): boolean {
  return Boolean(filter.query.trim() || filter.mediaOnly || filter.posterId);
}

export function nodeMatchesFilter(node: ThreadNode, filter: ThreadFilterState): boolean {
  const { post } = node;
  if (filter.mediaOnly && (!post.tim || !post.ext || Boolean(post.filedeleted))) {
    return false;
  }
  if (filter.posterId && post.id !== filter.posterId) {
    return false;
  }
  const q = filter.query.trim().toLowerCase();
  if (!q) return true;

  if (String(post.no).includes(q)) return true;
  if (post.sub && decodeHtmlEntities(post.sub).toLowerCase().includes(q)) return true;
  if (post.name && post.name.toLowerCase().includes(q)) return true;
  if (post.trip && post.trip.toLowerCase().includes(q)) return true;
  if (post.id && post.id.toLowerCase().includes(q)) return true;
  if (post.filename && `${post.filename}${post.ext ?? ""}`.toLowerCase().includes(q)) return true;
  if (post.com && stripHtmlToPlainText(post.com).toLowerCase().includes(q)) return true;
  return false;
}

export function collectAllReplies(tree: ThreadTree): ThreadNode[] {
  const opNo = tree.op.post.no;
  const replies: ThreadNode[] = [];
  for (const node of tree.byNo.values()) {
    if (node.post.no !== opNo) replies.push(node);
  }
  return replies;
}

export function sortFlatReplies(replies: ThreadNode[], sort: ThreadSort): ThreadNode[] {
  const list = [...replies];
  if (sort === "newest") list.sort((a, b) => b.post.no - a.post.no);
  else if (sort === "chronological") list.sort((a, b) => a.post.no - b.post.no);
  else list.sort((a, b) => b.backlinkNos.length - a.backlinkNos.length || b.post.no - a.post.no);
  return list;
}

export function countPosterPosts(tree: ThreadTree, posterId: string): number {
  let count = 0;
  for (const node of tree.byNo.values()) {
    if (node.post.id === posterId) count++;
  }
  return count;
}

export function countMatchingNodes(tree: ThreadTree, filter: ThreadFilterState): number {
  const opNo = tree.op.post.no;
  let count = 0;
  for (const node of tree.byNo.values()) {
    if (node.post.no !== opNo && nodeMatchesFilter(node, filter)) count++;
  }
  return count;
}
