import { PhotoKind } from './collectionPhotos';
import { siteOrigin } from './groupOrders';

// Public collections (SOCIAL_FEATURES.md, Part 3). Limits must match
// services/publicCollections.ts in the webservice.

export const MAX_BIO_LENGTH = 240;
export const COLLECTION_PAGE_SIZE = 24;
export const ARTIST_PAGE_PHOTOS = 8;
export const MIN_REPORT_REASON = 10;
export const MAX_REPORT_REASON = 1000;

/** What the API says for an unknown username and for a collection that's off alike. */
export const COLLECTION_NOT_FOUND = 'Collection not found.';

export interface PublicPhoto {
  id: string;
  kind: PhotoKind;
  cardName: string;
  artistName: string | null;
  artistIds: string[];
  set: string | null;
  collectorNumber: string | null;
  creditName: string | null;
  signedAt: string | null;
  note: string | null;
  imageUrl: string;
  width: number;
  height: number;
  createdAt: string;
  /** On the collection page only (not artist pages). */
  likeCount?: number;
  commentCount?: number;
  likedByMe?: boolean;
}

export type PhotoCounts = Record<PhotoKind, number>;

export interface PublicFolder {
  id: string;
  name: string;
  count: number;
}

export interface PublicCollection {
  username: string;
  bio: string;
  /** Kinds in the chosen folder, or the whole collection. */
  counts: PhotoCounts;
  /** Every public photo, whatever the filters. */
  total: number;
  folders: PublicFolder[];
  /** Likes and comments on the collection itself. */
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  hasMore: boolean;
  photos: PublicPhoto[];
}

export type KindFilter = 'all' | PhotoKind;

export const KIND_FILTERS: { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'signed', label: 'Signed' },
  { value: 'altered', label: 'Altered' },
  { value: 'painted_ap', label: 'Artist proofs' },
];

export const filterCount = (counts: PhotoCounts, filter: KindFilter) =>
  filter === 'all' ? counts.signed + counts.altered + counts.painted_ap : counts[filter];

const LIVE_SITE = 'https://www.mtgartistconnection.com';

/** One collection in the directory at /collections. */
export interface PublicCollectionSummary {
  username: string;
  bio: string;
  photoCount: number;
  coverUrl: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
}

export const DIRECTORY_PAGE_SIZE = 48;

/** The search param holding the folder shown on a public page, so a folder can be linked to. */
export const FOLDER_PARAM = 'folder';

/** The address of the page on this site. */
export const collectionPath = (username: string) => `/u/${encodeURIComponent(username)}`;

/**
 * The link to share. On the live site it's www.mtgartistconnection.com/c/<username>, which an
 * Amplify rewrite sends to the webservice for the Discord preview before it forwards to /u/.
 * Local testing has no rewrite, so it's the /u/ page itself, as inviteUrl does it.
 */
export const collectionShareUrl = (username: string, location: Pick<Location, 'hostname' | 'origin'> = window.location) => {
  const origin = siteOrigin(location);
  return origin === LIVE_SITE ? `${LIVE_SITE}/c/${encodeURIComponent(username)}` : `${origin}${collectionPath(username)}`;
};

/** "Signed at GP Vegas", "Altered by Kaja Foglio", or null. */
export function creditLine(photo: Pick<PublicPhoto, 'kind' | 'creditName' | 'signedAt'>): string | null {
  if (photo.kind === 'signed') return photo.signedAt ? `Signed at ${photo.signedAt}` : null;
  // Who painted an artist proof is kept, but public pages don't show it.
  if (photo.kind !== 'altered' || !photo.creditName) return null;
  return `Altered by ${photo.creditName}`;
}

/** The first problem with a report's reason, or null. */
export function reportReasonError(reason: string): string | null {
  const clean = reason.trim();
  if (clean.length < MIN_REPORT_REASON) return "Tell us what's wrong in a sentence or two.";
  if (clean.length > MAX_REPORT_REASON) return `Keep it to ${MAX_REPORT_REASON} characters.`;
  return null;
}

/**
 * The first problem with a bio, or null. Mirrors the webservice's checks closely enough to
 * catch the usual mistakes before saving; the server has the final say.
 */
export function bioError(bio: string): string | null {
  const clean = bio.trim();
  if (clean.length > MAX_BIO_LENGTH) return `Keep your bio to ${MAX_BIO_LENGTH} characters.`;
  if (/\S+@\S+\.\S+/.test(clean) || /https?:\/\/|www\./i.test(clean) || /(\d[\s.-]?){7,}/.test(clean)) {
    return "Your bio can't include emails, phone numbers, addresses or links.";
  }
  return null;
}

/** Which report a signed-out visitor was making, kept in the address while they sign in. */
export const REPORT_PARAM = 'report';
export const PAGE_REPORT = 'page';
