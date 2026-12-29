import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import { useLocation } from 'react-router-dom';
import PublicCollection from './PublicCollection';
import { renderWithProviders } from '../../test-utils';
import { GET_PUBLIC_COLLECTION } from '../graphql/queries';
import { REPORT_COLLECTION } from '../graphql/mutations';
import { PhotoCounts, PublicFolder, PublicPhoto } from '../../utils/publicCollections';

// /u/:username, the public collection page (SOCIAL_FEATURES.md, Part 3).

const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };
const member = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'u1', email: 'me@test.local', name: 'Me', role: 'user' } } };

const photo = (id: string, extra: Partial<PublicPhoto> = {}): PublicPhoto => ({
  id, kind: 'signed', cardName: `Card ${id}`, artistName: 'Mark Tedin', artistIds: ['ar1'], set: 'lea', collectorNumber: '1',
  creditName: '', signedAt: '', note: '', imageUrl: `https://cdn.test/collection-photos/${id}.jpg`, width: 1000, height: 1400,
  createdAt: '2026-12-20T00:00:00.000Z', ...extra,
});
const PHOTOS = [
  photo('p1', { cardName: 'Sol Ring', signedAt: 'MagicCon Chicago' }),
  photo('p2', { cardName: 'Llanowar Elves', kind: 'altered', creditName: 'Kaja Foglio', artistName: 'Anson Maddocks' }),
  photo('p3', { cardName: 'Swords to Plowshares', kind: 'painted_ap', creditName: 'Terese Nielsen', artistName: 'Jeff A. Menges' }),
];
const COUNTS = { signed: 30, altered: 1, painted_ap: 1 };

const collectionMock = (
  { kind = null, folder = null, offset = 0, photos = PHOTOS, hasMore = false, bio = 'Old-border cards, mostly Tedin.', folders = [], counts = COUNTS }:
  { kind?: string | null; folder?: string | null; offset?: number; photos?: PublicPhoto[]; hasMore?: boolean; bio?: string; folders?: PublicFolder[]; counts?: PhotoCounts } = {},
): MockedResponse => ({
  request: { query: GET_PUBLIC_COLLECTION, variables: { username: 'alice_cards', kind, folder, offset, limit: 24 } },
  result: { data: { publicCollection: { username: 'alice_cards', bio, counts, total: 32, folders, hasMore, photos } } },
});
const notFoundMock = (username: string): MockedResponse => ({
  request: { query: GET_PUBLIC_COLLECTION, variables: { username, kind: null, folder: null, offset: 0, limit: 24 } },
  result: { errors: [{ message: 'Collection not found.' } as any] },
});
const reportMock = (photoId: string | null, reason: string, outcome = { success: true, message: 'Thanks. An admin will look at this.' }): MockedResponse => ({
  request: { query: REPORT_COLLECTION, variables: { username: 'alice_cards', photoId, reason } },
  result: { data: { reportCollection: outcome } },
});

const AuthStandIn = () => {
  const { search } = useLocation();
  return <p>Sign in page{search}</p>;
};

const renderPage = (mocks: MockedResponse[], { state = signedOut as Record<string, unknown>, route = '/u/alice_cards' } = {}) =>
  renderWithProviders(<PublicCollection />, {
    mocks, route, path: '/u/:username', preloadedState: state,
    extraRoutes: [{ path: '/auth', element: <AuthStandIn /> }],
  });

describe('the page', () => {
  it('works signed out, with the username, bio, kind filters with counts and each photo’s details', async () => {
    renderPage([collectionMock()]);
    expect(await screen.findByRole('heading', { level: 1, name: 'alice_cards' })).toBeInTheDocument();
    expect(screen.getByText('Old-border cards, mostly Tedin.')).toBeInTheDocument();
    expect(screen.getByText('Collection · 32 photos')).toBeInTheDocument();

    const filters = screen.getByRole('group', { name: 'Show photos of' });
    expect(within(filters).getAllByRole('button').map((b) => b.textContent)).toEqual(['All · 32', 'Signed · 30', 'Altered · 1', 'Artist proofs · 1']);
    expect(within(filters).getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'true');

    const grid = screen.getByRole('list', { name: "alice_cards's photos" });
    const tiles = within(grid).getAllByRole('listitem');
    expect(tiles).toHaveLength(3);
    expect(tiles[0]).toHaveTextContent('Signed card');
    expect(tiles[0]).toHaveTextContent('Sol Ring');
    expect(tiles[0]).toHaveTextContent('Mark Tedin');
    expect(tiles[0]).toHaveTextContent('Signed at MagicCon Chicago');
    expect(tiles[1]).toHaveTextContent('Altered card');
    expect(tiles[1]).toHaveTextContent('Altered by Kaja Foglio');
    expect(tiles[2]).toHaveTextContent('Artist proof');
    // Who painted it isn't shown.
    expect(tiles[2]).not.toHaveTextContent('Terese Nielsen');
    expect(within(tiles[0]).getByRole('img', { hidden: true })).toHaveAttribute('src', 'https://cdn.test/collection-photos/p1.jpg');
  });

  it('sets the title and description', async () => {
    renderPage([collectionMock()]);
    await screen.findByRole('heading', { level: 1, name: 'alice_cards' });
    await waitFor(() => expect(document.title).toBe("alice_cards's collection | MtG Artist Connection"));
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute('content', 'Old-border cards, mostly Tedin. · 32 photos of signed cards, alters and artist proofs.');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.mtgartistconnection.com/u/alice_cards');
  });

  it('shows one not-found state for unknown usernames and collections that are off', async () => {
    renderPage([notFoundMock('nobody_here')], { route: '/u/nobody_here' });
    expect(await screen.findByText("This collection isn't available")).toBeInTheDocument();
    expect(screen.getByText("The link may be wrong, or the collection isn't public.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Report/ })).not.toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Collection not found | MtG Artist Connection'));
  });

  it('recognises not found as the real API sends it: HTTP 500 with the message in the body', async () => {
    const networkError = Object.assign(new Error('Response not successful: Received status code 500'), {
      name: 'ServerError', statusCode: 500, result: { errors: [{ message: 'Collection not found.' }] },
    });
    renderPage([{ request: { query: GET_PUBLIC_COLLECTION, variables: { username: 'casey_signs', kind: null, folder: null, offset: 0, limit: 24 } }, error: networkError }], { route: '/u/casey_signs' });
    expect(await screen.findByText("This collection isn't available")).toBeInTheDocument();
  });

  it('looks the username up in lower case', async () => {
    renderPage([collectionMock()], { route: '/u/Alice_Cards' });
    expect(await screen.findByRole('heading', { level: 1, name: 'alice_cards' })).toBeInTheDocument();
  });

  it('filters by kind', async () => {
    renderPage([collectionMock(), collectionMock({ kind: 'altered', photos: [PHOTOS[1]] })]);
    await screen.findByRole('heading', { level: 1, name: 'alice_cards' });
    userEvent.click(screen.getByRole('button', { name: /^Altered/ }));
    await waitFor(() => expect(within(screen.getByRole('list', { name: "alice_cards's photos" })).getAllByRole('listitem')).toHaveLength(1));
    expect(screen.getByRole('button', { name: /^Altered/ })).toHaveAttribute('aria-pressed', 'true');
    // The header and counts stay put while switching.
    expect(screen.getByRole('heading', { level: 1, name: 'alice_cards' })).toBeInTheDocument();
  });

  it('loads more', async () => {
    const first = Array.from({ length: 24 }, (_, i) => photo(`a${i}`));
    renderPage([collectionMock({ photos: first, hasMore: true }), collectionMock({ offset: 24, photos: [photo('b1', { cardName: 'Last one' })] })]);
    userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Last one')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: "alice_cards's photos" })).getAllByRole('listitem')).toHaveLength(25);
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('copies the /u/ address locally', async () => {
    let copied = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { copied = text; } }, configurable: true });
    renderPage([collectionMock()]);
    userEvent.click(await screen.findByRole('button', { name: 'Copy link' }));
    expect(await screen.findByRole('button', { name: 'Link copied' })).toBeInTheDocument();
    expect(copied).toBe(`${window.location.origin}/u/alice_cards`);
  });
});

describe('folders', () => {
  const FOLDERS = [{ id: 'f1', name: 'Tedin alters', count: 2 }, { id: 'f2', name: 'Proofs', count: 1 }];
  const FOLDER_COUNTS = { signed: 0, altered: 2, painted_ap: 0 };
  const LocationProbe = () => <p data-testid="search">{useLocation().search}</p>;

  it('lists folders with counts, shows one, and keeps it in the address', async () => {
    renderWithProviders(<><PublicCollection /><LocationProbe /></>, {
      mocks: [
        collectionMock({ folders: FOLDERS }),
        collectionMock({ folder: 'f1', folders: FOLDERS, counts: FOLDER_COUNTS, photos: [PHOTOS[1], photo('p4', { cardName: 'Mox Pearl', kind: 'altered' })] }),
        collectionMock({ folders: FOLDERS }),
      ],
      route: '/u/alice_cards', path: '/u/:username', preloadedState: signedOut,
    });
    const folders = await screen.findByRole('group', { name: 'Folders' });
    expect(within(folders).getAllByRole('button').map((b) => b.textContent)).toEqual(['All photos · 32', 'Tedin alters · 2', 'Proofs · 1']);

    userEvent.click(within(folders).getByRole('button', { name: /Tedin alters/ }));
    const grid = await screen.findByRole('list', { name: "alice_cards's photos in Tedin alters" });
    expect(within(grid).getAllByRole('listitem').map((li) => within(li).getByRole('heading').textContent)).toEqual(['Llanowar Elves', 'Mox Pearl']);
    expect(screen.getByTestId('search')).toHaveTextContent('?folder=f1');
    // The header keeps the whole collection's count; the kinds count this folder.
    expect(screen.getByText('Collection · 32 photos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Altered/ })).toHaveTextContent('Altered · 2');

    userEvent.click(within(folders).getByRole('button', { name: /All photos/ }));
    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent(/^$/));
    expect(await screen.findByRole('list', { name: "alice_cards's photos" })).toBeInTheDocument();
  });

  it('opens a linked folder, and shows everything for one that is gone', async () => {
    renderPage([collectionMock({ folder: 'f2', folders: FOLDERS, photos: [PHOTOS[2]] })], { route: '/u/alice_cards?folder=f2' });
    expect(await screen.findByRole('list', { name: "alice_cards's photos in Proofs" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Proofs/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('treats a folder that is gone as the whole collection', async () => {
    renderPage([collectionMock({ folder: 'gone', folders: FOLDERS })], { route: '/u/alice_cards?folder=gone' });
    expect(await screen.findByRole('list', { name: "alice_cards's photos" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /All photos/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('has no folder row when there are no folders', async () => {
    renderPage([collectionMock()]);
    await screen.findByRole('heading', { level: 1, name: 'alice_cards' });
    expect(screen.queryByRole('group', { name: 'Folders' })).not.toBeInTheDocument();
  });
});

describe('photo size', () => {
  afterEach(() => localStorage.clear());

  it('switches to compact tiles with just the card name, and remembers it', async () => {
    const { unmount } = renderPage([collectionMock()]);
    const grid = await screen.findByRole('list', { name: "alice_cards's photos" });
    expect(screen.getByRole('radio', { name: 'Large' })).toHaveAttribute('aria-checked', 'true');
    expect(within(grid).getAllByRole('listitem')[0]).toHaveTextContent('Signed at MagicCon Chicago');

    userEvent.click(screen.getByRole('radio', { name: 'Compact' }));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Compact' })).toHaveAttribute('aria-checked', 'true'));
    const tile = within(screen.getByRole('list', { name: "alice_cards's photos" })).getAllByRole('listitem')[0];
    expect(tile).toHaveTextContent('Sol Ring');
    expect(tile).not.toHaveTextContent('Signed at MagicCon Chicago');
    expect(tile).not.toHaveTextContent('Mark Tedin');
    // Report is still in the larger view.
    expect(within(tile).getByRole('button', { name: 'View larger: Signed card, Sol Ring' })).toBeInTheDocument();
    unmount();

    renderPage([collectionMock()]);
    await screen.findByRole('list', { name: "alice_cards's photos" });
    expect(screen.getByRole('radio', { name: 'Compact' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('the photo viewer', () => {
  it('opens larger, moves with the arrow keys and returns focus to the photo it ended on', async () => {
    renderPage([collectionMock()]);
    const first = await screen.findByRole('button', { name: 'View larger: Signed card, Sol Ring' });
    userEvent.click(first);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByRole('heading', { name: 'Sol Ring' })).toHaveFocus());
    expect(within(dialog).getByRole('img', { name: 'Signed card: Sol Ring' })).toBeInTheDocument();
    expect(within(dialog).getByText('Signed at MagicCon Chicago')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Previous photo' })).toBeDisabled();

    userEvent.keyboard('{arrowright}');
    await waitFor(() => expect(within(dialog).getByRole('heading', { name: 'Llanowar Elves' })).toHaveFocus());
    expect(within(dialog).getByText('Photo 2 of 3', { exact: false })).toBeInTheDocument();
    userEvent.keyboard('{arrowleft}');
    await waitFor(() => expect(within(dialog).getByRole('heading', { name: 'Sol Ring' })).toHaveFocus());
    userEvent.click(within(dialog).getByRole('button', { name: 'Next photo' }));
    await waitFor(() => expect(within(dialog).getByRole('heading', { name: 'Llanowar Elves' })).toBeInTheDocument());

    userEvent.keyboard('{esc}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'View larger: Altered card, Llanowar Elves' })).toHaveFocus());
  });
});

describe('reporting', () => {
  it('sends signed-out visitors to sign in, and back to the report', async () => {
    renderPage([collectionMock()]);
    // Tiles have no Report link of their own; one photo is reported from its larger view.
    expect(screen.queryByRole('button', { name: /Report the photo/ })).not.toBeInTheDocument();
    userEvent.click(await screen.findByRole('button', { name: 'View larger: Signed card, Sol Ring' }));
    userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Report this photo' }));
    expect(await screen.findByText(/Sign in page/)).toHaveTextContent(`Sign in page?redirect=${encodeURIComponent('/u/alice_cards?report=p1')}`);
  });

  it('opens the report a visitor started once they come back signed in', async () => {
    renderPage([collectionMock(), reportMock('p1', 'Not their photo at all.')], { state: member, route: '/u/alice_cards?report=p1' });
    const dialog = await screen.findByRole('dialog', { name: 'Report this photo of Sol Ring' });
    userEvent.type(within(dialog).getByLabelText(/What's wrong/), 'Not their photo at all.');
    userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }));
    expect(await within(dialog).findByRole('status')).toHaveTextContent('Thanks. An admin will look at this.');
  });

  it('reports the whole page with a reason, and says why it was refused', async () => {
    renderPage([collectionMock(), reportMock(null, 'The bio is spam for a store.', { success: false, message: "You've already reported this collection. An admin will look at it." })], { state: member });
    const button = await screen.findByRole('button', { name: 'Report' });
    userEvent.click(button);
    const dialog = await screen.findByRole('dialog', { name: "Report alice_cards's collection" });
    userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Tell us what's wrong in a sentence or two.");

    userEvent.type(within(dialog).getByLabelText(/What's wrong/), 'The bio is spam for a store.');
    userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(within(dialog).getByRole('alert')).toHaveTextContent("You've already reported this collection."));

    userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(button).toHaveFocus());
  });
});
