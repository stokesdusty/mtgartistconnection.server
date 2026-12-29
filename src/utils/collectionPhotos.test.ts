import {
  CollectionPhoto,
  matchArtists,
  photoFormError,
  photoShapeError,
  PhotoFormValues,
  photoToFormValues,
  SiteArtist,
  toPhotoInput,
} from './collectionPhotos';

const artists: SiteArtist[] = [
  { id: 'a1', name: 'Rebecca Guay' },
  { id: 'a2', name: 'Kaja Foglio' },
  { id: 'a3', name: 'Phil Foglio' },
  // Renamed on Scryfall: our name differs from the printing's credit.
  { id: 'a4', name: 'Old Display Name', scryfall_name: 'New Scryfall Name' },
  { id: 'a5', name: 'Jesper Ejsing', alternate_names: 'J. Ejsing, Ejsing' },
];

const printing = { id: '11111111-1111-1111-1111-111111111111', name: 'Mana Vault', set: 'ema', collector_number: '228', artist: 'Mark Tedin' };
const values = (extra: Partial<PhotoFormValues> = {}): PhotoFormValues => ({
  kind: 'signed', printing, artistIds: [], credit: '', note: '', isPublic: true, ...extra,
});

describe('matchArtists', () => {
  it('matches the printing artist by name, ignoring case, accents and punctuation', () => {
    expect(matchArtists('rebecca guay', artists).map((a) => a.id)).toEqual(['a1']);
    expect(matchArtists('Rébecca Guay', artists).map((a) => a.id)).toEqual(['a1']);
  });

  it('matches each artist of a shared credit', () => {
    expect(matchArtists('Kaja Foglio & Phil Foglio', artists).map((a) => a.id)).toEqual(['a2', 'a3']);
  });

  it("uses scryfall_name for artists renamed on Scryfall, as AllCards does", () => {
    expect(matchArtists('New Scryfall Name', artists).map((a) => a.id)).toEqual(['a4']);
  });

  it('falls back to alternate names', () => {
    expect(matchArtists('J. Ejsing', artists).map((a) => a.id)).toEqual(['a5']);
  });

  it('returns nothing for artists we do not have', () => {
    expect(matchArtists('Someone Else', artists)).toEqual([]);
    expect(matchArtists(undefined, artists)).toEqual([]);
  });
});

describe('toPhotoInput', () => {
  it('sends the credit as where it was signed for signed cards', () => {
    expect(toPhotoInput(values({ credit: '  MagicCon ', note: ' Silver ' }))).toEqual({
      kind: 'signed',
      scryfallId: printing.id,
      cardName: 'Mana Vault',
      artistName: 'Mark Tedin',
      artistIds: [],
      set: 'ema',
      collectorNumber: '228',
      creditName: '',
      signedAt: 'MagicCon',
      note: 'Silver',
      isPublic: true,
    });
  });

  it('sends the credit as who made it for alters and painted APs', () => {
    expect(toPhotoInput(values({ kind: 'altered', credit: 'Alter Ego' }))).toMatchObject({ creditName: 'Alter Ego', signedAt: '' });
    expect(toPhotoInput(values({ kind: 'painted_ap', credit: 'The Artist' }))).toMatchObject({ creditName: 'The Artist', signedAt: '' });
  });
});

describe('photoFormError', () => {
  it('needs a photo and a card', () => {
    expect(photoFormError(values(), false)).toBe('Choose a photo.');
    expect(photoFormError(values({ printing: null }), true)).toBe('Choose the card in the photo.');
    expect(photoFormError(values(), true)).toBeNull();
  });

  it('needs to know who altered or painted it, but not where a card was signed', () => {
    expect(photoFormError(values({ kind: 'altered' }), true)).toBe('Say who altered it.');
    expect(photoFormError(values({ kind: 'painted_ap', credit: '  ' }), true)).toBe('Say who painted it.');
    expect(photoFormError(values({ kind: 'signed' }), true)).toBeNull();
  });

  it('limits the credit and note', () => {
    expect(photoFormError(values({ credit: 'x'.repeat(81) }), true)).toMatch(/80 characters/);
    expect(photoFormError(values({ note: 'x'.repeat(141) }), true)).toMatch(/140 characters/);
  });
});

describe('photoToFormValues', () => {
  const photo: CollectionPhoto = {
    id: 'p1', version: 2, kind: 'altered', scryfallId: printing.id, cardName: 'Mana Vault', artistName: 'Mark Tedin',
    artistIds: ['a9'], set: 'ema', collectorNumber: '228', creditName: 'Alter Ego', signedAt: '', note: 'Nice',
    isPublic: true, status: 'approved', rejectionReason: null, imageUrl: 'x', width: 1, height: 1, createdAt: '',
  };

  it('round-trips through toPhotoInput unchanged', () => {
    const form = photoToFormValues(photo);
    expect(form.credit).toBe('Alter Ego');
    expect(toPhotoInput(form)).toEqual({
      kind: 'altered', scryfallId: printing.id, cardName: 'Mana Vault', artistName: 'Mark Tedin', artistIds: ['a9'],
      set: 'ema', collectorNumber: '228', creditName: 'Alter Ego', signedAt: '', note: 'Nice', isPublic: true,
    });
  });
});

describe('photoShapeError', () => {
  it('matches the API: each side at least 50px, long side at most 5x the short one', () => {
    expect(photoShapeError(49, 300)).toMatch('too small');
    expect(photoShapeError(30000, 30)).toMatch('too small');
    expect(photoShapeError(3000, 500)).toMatch('long and thin');
    expect(photoShapeError(50, 250)).toBeNull();
    expect(photoShapeError(3024, 4032)).toBeNull();
  });
});
