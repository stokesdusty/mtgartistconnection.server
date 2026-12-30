import { collectionPath } from "./publicCollections";

// In-app notifications: likes and comments on your public collection and its photos.

export type NotificationKind = "collection_like" | "collection_comment";

export interface AppNotification {
  id: string;
  type: NotificationKind;
  /** Null when it's about the collection itself. */
  photoId: string | null;
  /** The photo's card; null for the collection, or a photo that's gone. */
  cardName: string | null;
  /** The most recent people, newest first. */
  actors: string[];
  /** Everyone, named or not. */
  actorCount: number;
  read: boolean;
  updatedAt: string;
}

/** The query param that opens one photo on a collection page. */
export const PHOTO_PARAM = "photo";
/** The id of the collection's comment thread on its page. */
export const COMMENTS_ANCHOR = "comments";

/** "bob_cards", "bob_cards and carol_cards", "bob_cards, carol_cards and 3 others". */
export function whoDidIt(actors: string[], actorCount: number): string {
  const named = actors.slice(0, 2);
  const others = Math.max(actorCount - named.length, 0);
  if (named.length === 0) return others === 1 ? "Someone" : `${others} people`;
  if (others === 0) return named.length === 1 ? named[0] : `${named[0]} and ${named[1]}`;
  const othersText = `${others} ${others === 1 ? "other" : "others"}`;
  return named.length === 1 ? `${named[0]} and ${othersText}` : `${named[0]}, ${named[1]} and ${othersText}`;
}

/** "bob_cards and 2 others liked your photo of Sol Ring". */
export function notificationText(n: AppNotification): string {
  const verb = n.type === "collection_like" ? "liked" : "commented on";
  const what = n.photoId ? (n.cardName ? `your photo of ${n.cardName}` : "your photo") : "your collection";
  return `${whoDidIt(n.actors, n.actorCount)} ${verb} ${what}`;
}

/** Where a notification goes: the photo, or the collection's comments. */
export function notificationLink(n: AppNotification, username: string | null): string {
  if (!username) return "/yourcards?tab=public";
  const page = collectionPath(username);
  if (n.photoId) return `${page}?${PHOTO_PARAM}=${encodeURIComponent(n.photoId)}`;
  return n.type === "collection_comment" ? `${page}#${COMMENTS_ANCHOR}` : page;
}
