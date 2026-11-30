export interface BoardSummary {
  board: string;
  title: string;
  ws_board: number;
  meta_description: string;
  pages: number;
}

export interface RawPost {
  no: number;
  resto?: number;
  sticky?: number;
  closed?: number;
  now?: string;
  time: number;
  name?: string;
  trip?: string;
  id?: string;
  capcode?: string;
  country?: string;
  country_name?: string;
  sub?: string;
  com?: string;
  tim?: number;
  filename?: string;
  ext?: string;
  fsize?: number;
  w?: number;
  h?: number;
  tn_w?: number;
  tn_h?: number;
  replies?: number;
  images?: number;
  bumplimit?: number;
  imagelimit?: number;
  last_modified?: number;
  filedeleted?: number;
  spoiler?: number;
}

export interface ThreadFetchResult {
  board: string;
  thread_id: number;
  posts: RawPost[];
  not_modified: boolean;
  archived_or_missing: boolean;
}

export type CommentToken =
  | { kind: "text"; text: string }
  | { kind: "greentext"; text: string }
  | {
      kind: "quotelink";
      postNo: number;
      crossBoard?: string;
      crossThread?: number;
      isOp: boolean;
      isDead: boolean;
    }
  | { kind: "spoiler"; children: CommentToken[] }
  | { kind: "code"; text: string }
  | { kind: "break" };

export interface ThreadNode {
  post: RawPost;
  tokens: CommentToken[];
  parentNo: number | null;
  quotedNos: number[];
  backlinkNos: number[];
  children: ThreadNode[];
  depth: number;
  descendantCount: number;
  isNew: boolean;
}

export interface ThreadTree {
  op: ThreadNode;
  topLevelReplies: ThreadNode[];
  byNo: Map<number, ThreadNode>;
  mediaPosts: RawPost[];
  totalReplies: number;
  totalImages: number;
  uniquePosters: number;
}

export type CatalogViewMode = "feed" | "grid";
export type CatalogSort = "bump" | "replies" | "newest" | "images";
export type ThreadSort = "newest" | "chronological" | "most-replied";

export type AppView =
  | { kind: "catalog"; board: string }
  | { kind: "thread"; board: string; threadId: number };

export interface SavedThread {
  board: string;
  threadId: number;
  subject: string;
  replies: number;
  savedAt: number;
}
