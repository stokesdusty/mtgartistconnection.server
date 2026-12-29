import { CollectionPhoto } from './collectionPhotos';

// Admin review of collection photos (SOCIAL_FEATURES.md, Part 2). Must match
// MAX_REJECTION_REASON_LENGTH in the webservice's services/collectionPhotos.ts.

export const MAX_DECLINE_REASON_LENGTH = 280;

/** What the API says when the photo isn't the version the admin saw. */
export const PHOTO_CHANGED_MESSAGE = 'This photo changed. Reload and look again.';

export interface PendingPhoto extends CollectionPhoto {
  submitterUsername: string | null;
  submitterApprovedCount: number;
}

/** Common reasons, worded for the owner, who sees the one chosen. */
export const DECLINE_REASONS: { id: string; label: string; reason: string }[] = [
  { id: 'not-card', label: 'Not a card photo', reason: "This isn't a photo of a card." },
  { id: 'blurry', label: 'Too blurry', reason: 'The photo is too blurry to see the card clearly. Try again in better light.' },
  {
    id: 'personal',
    label: 'Personal information visible',
    reason: 'Personal information, like a name, address or phone number, is visible. Crop or cover it and try again.',
  },
  { id: 'not-own', label: 'Not their own photo', reason: "This doesn't look like your own photo of your card." },
];

export const CUSTOM_REASON = 'custom';

/** The reason to send, or an error to show. */
export function declineReason(choice: string | null, custom: string): { reason: string } | { error: string } {
  if (!choice) return { error: 'Choose a reason. The owner will see it.' };
  if (choice !== CUSTOM_REASON) {
    const preset = DECLINE_REASONS.find((r) => r.id === choice);
    return preset ? { reason: preset.reason } : { error: 'Choose a reason. The owner will see it.' };
  }
  const reason = custom.replace(/\s+/g, ' ').trim();
  if (!reason) return { error: 'Write a reason. The owner will see it.' };
  if (reason.length > MAX_DECLINE_REASON_LENGTH) return { error: `Keep the reason to ${MAX_DECLINE_REASON_LENGTH} characters.` };
  return { reason };
}

/**
 * Brings the queue up to date without moving things around: photos keep their place
 * (with fresh details and links), ones no longer waiting drop out, and new ones go at
 * the end.
 */
export function mergeQueue(current: PendingPhoto[], fresh: PendingPhoto[]): PendingPhoto[] {
  const byId = new Map(fresh.map((p) => [p.id, p]));
  const kept = current.filter((p) => byId.has(p.id)).map((p) => byId.get(p.id)!);
  const known = new Set(current.map((p) => p.id));
  return [...kept, ...fresh.filter((p) => !known.has(p.id))];
}

/** The position to show after the queue changed: the same photo if it's still there, else the same slot. */
export function nextPosition(queue: PendingPhoto[], currentId: string | null, previousIndex: number): number {
  if (queue.length === 0) return 0;
  const same = currentId ? queue.findIndex((p) => p.id === currentId) : -1;
  if (same >= 0) return same;
  return Math.min(previousIndex, queue.length - 1);
}
