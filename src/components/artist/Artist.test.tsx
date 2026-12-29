import { screen, waitFor, within } from '@testing-library/react';
import Artist from './Artist';
import { renderWithProviders } from '../../test-utils';
import {
  GET_ARTIST_BY_NAME,
  GET_ARTIST_COLLECTION_PHOTOS,
  GET_SIGNINGEVENTS,
} from '../graphql/queries';

let artistByName: Record<string, unknown>;
let mocks: any[];

describe('Artist', () => {
  beforeEach(() => {
    artistByName = {
      id: '1',
      name: 'Test Artist',
      alternate_names: null,
      scryfall_name: null,
      email: null,
      artistProofs: null,
      facebook: null,
      haveSignature: 'false',
      instagram: null,
      signing: null,
      patreon: null,
      signingComment: null,
      twitter: null,
      url: null,
      youtube: null,
      mountainmage: null,
      markssignatureservice: null,
      filename: 'test-artist',
      artstation: null,
      location: null,
      bluesky: null,
      omalink: null,
      inprnt: null,
      signatureExamples: [],
    };

    mocks = [
      {
        request: { query: GET_ARTIST_BY_NAME, variables: { name: 'Test Artist' } },
        result: { data: { artistByName } },
      },
      {
        request: { query: GET_SIGNINGEVENTS },
        result: { data: { signingEvent: [] } },
      },
    ];
  });

  it('renders without crashing and shows the artist name', async () => {
    renderWithProviders(<Artist />, {
      mocks,
      route: '/artist/Test%20Artist',
      path: '/artist/:name',
    });

    await waitFor(() => {
      expect(screen.getAllByText('Test Artist').length).toBeGreaterThan(0);
    });
  });

  it("shows collectors' photos in their own section, apart from the signature examples", async () => {
    const photos = [{ id: 'cp1', kind: 'altered', cardName: 'Sol Ring', creditName: 'Kaja Foglio', signedAt: '', imageUrl: 'https://cdn.test/cp1.jpg', width: 10, height: 14, username: 'alice_cards' }];
    renderWithProviders(<Artist />, {
      mocks: [...mocks, { request: { query: GET_ARTIST_COLLECTION_PHOTOS, variables: { artistId: '1', limit: 8 } }, result: { data: { artistCollectionPhotos: photos } } }],
      route: '/artist/Test%20Artist',
      path: '/artist/:name',
    });
    const section = await screen.findByRole('region', { name: 'From collectors' });
    expect(within(section).getByText('Altered by Kaja Foglio')).toBeInTheDocument();
    expect(within(section).getByRole('link', { name: "alice_cards's collection" })).toHaveAttribute('href', '/u/alice_cards');
    const signatures = screen.getByRole('region', { name: /Example signature/ });
    expect(signatures).not.toContainElement(section);
    expect(section).not.toContainElement(signatures);
  });
});
