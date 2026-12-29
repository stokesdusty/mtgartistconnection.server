import { normalizeArtistName } from './artistNames';

// Collection photos (SOCIAL_FEATURES.md, Part 2). Limits must match
// services/collectionPhotos.ts in the webservice.

export type PhotoKind = 'signed' | 'altered' | 'painted_ap';
export type PhotoStatus = 'private' | 'pending' | 'approved' | 'rejected';

export const MAX_NOTE_LENGTH = 140;
export const MAX_CREDIT_LENGTH = 80;
export const MAX_ARTISTS_PER_PHOTO = 4;
// The uploaded image's shape, as services/photoImages.ts checks it.
export const MIN_PHOTO_EDGE = 50;
export const MAX_PHOTO_ASPECT = 5;

/** Why an image of this size can't be a collection photo, or null if it can. */
export function photoShapeError(width: number, height: number): string | null {
  const short = Math.min(width, height);
  if (short < MIN_PHOTO_EDGE) return `That photo is too small. Each side needs to be at least ${MIN_PHOTO_EDGE} pixels.`;
  if (Math.max(width, height) > short * MAX_PHOTO_ASPECT) return "That photo is too long and thin. Crop it closer to the card.";
  return null;
}

export const PHOTO_KIND_OPTIONS: { value: PhotoKind; label: string }[] = [
  { value: 'signed', label: 'Signed card' },
  { value: 'altered', label: 'Altered card' },
  { value: 'painted_ap', label: 'Painted AP' },
];

export const kindLabel = (kind: string) =>
  PHOTO_KIND_OPTIONS.find((o) => o.value === kind)?.label ?? 'Photo';

/** The credit field changes with the kind: where a card was signed, or who made it. */
export const CREDIT: Record<PhotoKind, { label: string; field: 'signedAt' | 'creditName'; required: boolean }> = {
  signed: { label: 'Where was it signed? (optional)', field: 'signedAt', required: false },
  altered: { label: 'Who altered it?', field: 'creditName', required: true },
  painted_ap: { label: 'Who painted it?', field: 'creditName', required: true },
};

export const STATUS_LABELS: Record<PhotoStatus, string> = {
  private: 'Only you',
  pending: 'Waiting for approval',
  approved: 'Public',
  rejected: 'Declined',
};

export interface CollectionPhoto {
  id: string;
  version: number;
  kind: PhotoKind;
  scryfallId: string | null;
  cardName: string;
  artistName: string | null;
  artistIds: string[];
  set: string | null;
  collectorNumber: string | null;
  creditName: string | null;
  signedAt: string | null;
  note: string | null;
  isPublic: boolean;
  status: PhotoStatus;
  rejectionReason: string | null;
  imageUrl: string | null;
  width: number;
  height: number;
  createdAt: string;
}

/** An artist on this site, as artistNames returns it. */
export interface SiteArtist {
  id: string;
  name: string;
  scryfall_name?: string | null;
  alternate_names?: string | null;
}

/** One printing of a card, as Scryfall returns it. */
export interface ScryfallPrinting {
  id: string;
  name: string;
  set: string;
  set_name: string;
  collector_number: string;
  artist?: string;
  released_at?: string;
  image_uris?: { small?: string; normal?: string };
  card_faces?: { image_uris?: { small?: string; normal?: string } }[];
}

export const printingImage = (p: ScryfallPrinting) =>
  p.image_uris?.small ?? p.card_faces?.[0]?.image_uris?.small ?? null;

export const printingLabel = (p: ScryfallPrinting) =>
  `${p.set_name} (${p.set.toUpperCase()} #${p.collector_number})${p.artist ? ` · ${p.artist}` : ''}`;

/**
 * Our artists for a printing's Scryfall artist text. Scryfall credits several artists as
 * "A & B", so each part is matched on its own, the same way AllCards filters cards: by
 * normalized name, then by scryfall_name for artists renamed on Scryfall, then by
 * alternate_names.
 */
export function matchArtists(scryfallArtist: string | null | undefined, artists: SiteArtist[]): SiteArtist[] {
  if (!scryfallArtist) return [];
  const parts = scryfallArtist.split(/[&,]/).map((n) => normalizeArtistName(n.trim())).filter(Boolean);
  const found: SiteArtist[] = [];
  for (const part of parts) {
    const match =
      artists.find((a) => normalizeArtistName(a.name) === part) ??
      artists.find((a) => a.scryfall_name && normalizeArtistName(a.scryfall_name) === part) ??
      artists.find((a) =>
        (a.alternate_names ?? '').split(/[,;/\n]/).some((alt) => alt.trim() && normalizeArtistName(alt) === part));
    if (match && !found.includes(match)) found.push(match);
  }
  return found.slice(0, MAX_ARTISTS_PER_PHOTO);
}

/** What the form holds. Credit is one field whose meaning depends on the kind. */
export interface PhotoFormValues {
  kind: PhotoKind;
  printing: Pick<ScryfallPrinting, 'id' | 'name' | 'set' | 'collector_number' | 'artist'> | null;
  artistIds: string[];
  credit: string;
  note: string;
  isPublic: boolean;
}

export function toPhotoInput(values: PhotoFormValues) {
  const { printing } = values;
  const credit = values.credit.trim();
  const field = CREDIT[values.kind].field;
  return {
    kind: values.kind,
    scryfallId: printing?.id || null,
    cardName: printing?.name ?? '',
    artistName: printing?.artist ?? null,
    artistIds: values.artistIds,
    set: printing?.set ?? null,
    collectorNumber: printing?.collector_number ?? null,
    creditName: field === 'creditName' ? credit : '',
    signedAt: field === 'signedAt' ? credit : '',
    note: values.note.trim(),
    isPublic: values.isPublic,
  };
}

/** The first problem that stops the form being saved, or null. */
export function photoFormError(values: PhotoFormValues, hasImage: boolean): string | null {
  if (!hasImage) return 'Choose a photo.';
  if (!values.printing) return 'Choose the card in the photo.';
  if (CREDIT[values.kind].required && !values.credit.trim()) {
    return values.kind === 'altered' ? 'Say who altered it.' : 'Say who painted it.';
  }
  if (values.credit.trim().length > MAX_CREDIT_LENGTH) return `Keep the credit to ${MAX_CREDIT_LENGTH} characters.`;
  if (values.note.trim().length > MAX_NOTE_LENGTH) return `Keep the note to ${MAX_NOTE_LENGTH} characters.`;
  return null;
}

/** The form's starting values for an existing photo. */
export function photoToFormValues(photo: CollectionPhoto): PhotoFormValues {
  return {
    kind: photo.kind,
    printing: {
      id: photo.scryfallId ?? '',
      name: photo.cardName,
      set: photo.set ?? '',
      collector_number: photo.collectorNumber ?? '',
      artist: photo.artistName ?? undefined,
    },
    artistIds: photo.artistIds,
    credit: (CREDIT[photo.kind].field === 'signedAt' ? photo.signedAt : photo.creditName) ?? '',
    note: photo.note ?? '',
    isPublic: photo.isPublic,
  };
}
