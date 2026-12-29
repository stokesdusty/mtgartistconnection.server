import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import { useLocation } from 'react-router-dom';
import PublicCollection from './PublicCollection';
import { renderWithProviders } from '../../test-utils';
import { GET_PUBLIC_COLLECTION } from '../graphql/queries';
import { REPORT_COLLECTION } from '../graphql/mutations';
import { PublicPhoto } from '../../utils/publicCollections';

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
  { kind = null, offset = 0, photos = PHOTOS, hasMore = false, bio = 'Old-border cards, mostly Tedin.' }:
  { kind?: string | null; offset?: number; photos?: PublicPhoto[]; hasMore?: boolean; bio?: string } = {},
): MockedResponse => ({
  request: { query: GET_PUBLIC_COLLECTION, variables: { username: 'alice_cards', kind, offset, limit: 24 } },
  result: { data: { publicCollection: { username: 'alice_cards', bio, counts: COUNTS, hasMore, photos } } },
});
const notFoundMock = (username: string): MockedResponse => ({
  request: { query: GET_PUBLIC_COLLECTION, variables: { username, kind: null, offset: 0, limit: 24 } },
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
    expect(within(filters).getAllByRole('button').map((b) => b.textContent)).toEqual(['All · 32', 'Signed · 30', 'Altered · 1', 'Painted APs · 1']);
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
    expect(tiles[2]).toHaveTextContent('Painted by Terese Nielsen');
    expect(within(tiles[0]).getByRole('img', { hidden: true })).toHaveAttribute('src', 'https://cdn.test/collection-photos/p1.jpg');
  });

  it('sets the title and description', async () => {
    renderPage([collectionMock()]);
    await screen.findByRole('heading', { level: 1, name: 'alice_cards' });
    await waitFor(() => expect(document.title).toBe("alice_cards's collection | MtG Artist Connection"));
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute('content', 'Old-border cards, mostly Tedin. · 32 photos of signed cards, alters and painted artist proofs.');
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
    renderPage([{ request: { query: GET_PUBLIC_COLLECTION, variables: { username: 'casey_signs', kind: null, offset: 0, limit: 24 } }, error: networkError }], { route: '/u/casey_signs' });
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
    userEvent.click(await screen.findByRole('button', { name: 'Report the photo of Sol Ring' }));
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
