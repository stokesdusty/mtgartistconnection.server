import { bioError, collectionPath, collectionShareUrl, creditLine, filterCount, reportReasonError } from './publicCollections';

describe('collectionShareUrl', () => {
  it('uses the /c/ link on the live site, which Amplify sends to the Discord preview', () => {
    expect(collectionShareUrl('alice_cards', { hostname: 'www.mtgartistconnection.com', origin: 'https://www.mtgartistconnection.com' }))
      .toBe('https://www.mtgartistconnection.com/c/alice_cards');
    expect(collectionShareUrl('alice_cards', { hostname: 'mtgartistconnection.com', origin: 'https://mtgartistconnection.com' }))
      .toBe('https://www.mtgartistconnection.com/c/alice_cards');
  });

  it('uses the /u/ page itself locally, where there is no rewrite', () => {
    expect(collectionShareUrl('alice_cards', { hostname: 'localhost', origin: 'http://localhost:3000' }))
      .toBe('http://localhost:3000/u/alice_cards');
  });

  it('encodes the username', () => {
    expect(collectionPath('a b')).toBe('/u/a%20b');
  });
});

describe('creditLine', () => {
  it('words the credit for each kind', () => {
    expect(creditLine({ kind: 'signed', signedAt: 'MagicCon Chicago', creditName: null })).toBe('Signed at MagicCon Chicago');
    expect(creditLine({ kind: 'signed', signedAt: '', creditName: null })).toBeNull();
    expect(creditLine({ kind: 'altered', signedAt: null, creditName: 'Kaja Foglio' })).toBe('Altered by Kaja Foglio');
    // Who painted an artist proof isn't shown publicly.
    expect(creditLine({ kind: 'painted_ap', signedAt: null, creditName: 'Terese Nielsen' })).toBeNull();
  });
});

describe('filterCount', () => {
  it('adds up every kind for All', () => {
    const counts = { signed: 3, altered: 1, painted_ap: 2 };
    expect(filterCount(counts, 'all')).toBe(6);
    expect(filterCount(counts, 'painted_ap')).toBe(2);
  });
});

describe('bioError', () => {
  it('allows 160 characters and no contact details', () => {
    expect(bioError('x'.repeat(240))).toBeNull();
    expect(bioError('x'.repeat(241))).toBe('Keep your bio to 240 characters.');
    for (const bio of ['mail me@example.com', 'see https://x.test', 'www.example.com', 'call 916 555 0134']) {
      expect(bioError(bio)).toBe("Your bio can't include emails, phone numbers, addresses or links.");
    }
    expect(bioError('Looking for 4th Edition artist proofs')).toBeNull();
  });
});

describe('reportReasonError', () => {
  it('needs a sentence', () => {
    expect(reportReasonError(' short ')).toBe("Tell us what's wrong in a sentence or two.");
    expect(reportReasonError('This is not their photo.')).toBeNull();
  });
});
