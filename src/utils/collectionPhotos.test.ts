import {
  CollectionPhoto,
  matchArtists,
  photoFormError,
  photoShapeError,
  PhotoFormValues,
  reorderWithin,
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
  kind: 'signed', printing, manual: null, artistIds: [], credit: '', note: '', isPublic: true, ...extra,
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

  it('sends the credit as who made it for alters and artist proofs', () => {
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
    isPublic: true, status: 'approved', rejectionReason: null, imageUrl: 'x', width: 1, height: 1, createdAt: '', folderId: null,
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

describe('a card typed in', () => {
  const typed = (name: string, artist = '') => values({ manual: { name, artist } });

  it('sends the typed name and artist with no Scryfall details, even if a printing was chosen first', () => {
    expect(toPhotoInput(typed('  Goblin   playmat ', ' Kaja Foglio '))).toMatchObject({
      scryfallId: null, cardName: 'Goblin playmat', artistName: 'Kaja Foglio', set: null, collectorNumber: null,
    });
    expect(toPhotoInput(typed('Goblin playmat')).artistName).toBeNull();
  });

  it('needs a name of up to 150 characters, and an artist of up to 150', () => {
    expect(photoFormError(typed('  '), true)).toBe("Type the card's name, or what it is.");
    expect(photoFormError(typed('x'.repeat(151)), true)).toBe('Keep the name to 150 characters.');
    expect(photoFormError(typed('Playmat', 'x'.repeat(151)), true)).toBe('Keep the artist to 150 characters.');
    expect(photoFormError(typed('Playmat'), true)).toBeNull();
  });

  it('reopens typed in when the photo has no Scryfall card', () => {
    const saved: CollectionPhoto = {
      id: 'p2', version: 1, kind: 'signed', scryfallId: null, cardName: 'Goblin playmat', artistName: null, artistIds: [],
      set: null, collectorNumber: null, creditName: '', signedAt: '', note: '', isPublic: false, status: 'private',
      rejectionReason: null, imageUrl: 'x', width: 1, height: 1, createdAt: '', folderId: null,
    };
    const form = photoToFormValues(saved);
    expect(form).toMatchObject({ printing: null, manual: { name: 'Goblin playmat', artist: '' } });
    expect(toPhotoInput(form)).toMatchObject({ scryfallId: null, cardName: 'Goblin playmat', artistName: null });
  });
});

describe('reorderWithin', () => {
  const all = ['a', 'b', 'c', 'd', 'e'];

  it('moves within the whole list', () => {
    expect(reorderWithin(all, all, 0, 3)).toEqual(['b', 'c', 'd', 'a', 'e']);
    expect(reorderWithin(all, all, 4, 0)).toEqual(['e', 'a', 'b', 'c', 'd']);
  });

  it('moves within one folder, leaving every other photo where it was', () => {
    // A folder holding b, d and e: dragging e to the front of the folder.
    expect(reorderWithin(all, ['b', 'd', 'e'], 2, 0)).toEqual(['a', 'e', 'c', 'b', 'd']);
    expect(reorderWithin(all, ['b', 'd'], 0, 1)).toEqual(['a', 'd', 'c', 'b', 'e']);
  });

  it('changes nothing when dropped where it started', () => {
    expect(reorderWithin(all, ['b', 'd'], 1, 1)).toEqual(all);
  });
});
