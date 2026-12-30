// Likes and comments on public collections and their photos. The API checks everything
// again; these keep the page honest about what it'll accept.

export const MAX_COMMENT_LENGTH = 500;

export interface Engagement {
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
}

export interface CollectionComment {
  id: string;
  /** Null when the author no longer has a username. */
  username: string | null;
  body: string;
  createdAt: string;
  /** The viewer wrote it, owns the collection, or is an admin. */
  canDelete: boolean;
}

/** The key for the collection itself in per-target state; photos use their id. */
export const COLLECTION_TARGET = "collection";
export const targetKey = (photoId: string | null) => photoId ?? COLLECTION_TARGET;

/** The first problem with a comment, or null. */
export function commentError(body: string): string | null {
  const clean = body.trim();
  if (!clean) return "Write a comment first.";
  if (clean.length > MAX_COMMENT_LENGTH) return `Keep comments to ${MAX_COMMENT_LENGTH} characters.`;
  return null;
}

/** "3 likes", "1 comment". */
export const countLabel = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** "Just now", "5 min ago", "3 h ago", then the date. */
export function commentTime(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
