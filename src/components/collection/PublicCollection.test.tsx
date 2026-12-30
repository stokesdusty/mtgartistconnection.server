import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import { useLocation } from 'react-router-dom';
import PublicCollection from './PublicCollection';
import { renderWithProviders } from '../../test-utils';
import { GET_COLLECTION_COMMENTS, GET_PUBLIC_COLLECTION, GET_PUBLIC_COLLECTION_PHOTO } from '../graphql/queries';
import { ADD_COLLECTION_COMMENT, DELETE_COLLECTION_COMMENT, LIKE_COLLECTION, REPORT_COLLECTION } from '../graphql/mutations';
import { CollectionComment } from '../../utils/collectionSocial';
import { PhotoCounts, PublicFolder, PublicPhoto } from '../../utils/publicCollections';

// /u/:username, the public collection page (SOCIAL_FEATURES.md, Part 3).

const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };
const member = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'u1', email: 'me@test.local', name: 'Me', role: 'user' } } };

const photo = (id: string, extra: Partial<PublicPhoto> = {}): PublicPhoto => ({
  id, kind: 'signed', cardName: `Card ${id}`, artistName: 'Mark Tedin', artistIds: ['ar1'], set: 'lea', collectorNumber: '1',
  creditName: '', signedAt: '', note: '', imageUrl: `https://cdn.test/collection-photos/${id}.jpg`, width: 1000, height: 1400,
  createdAt: '2026-12-20T00:00:00.000Z', likeCount: 0, commentCount: 0, likedByMe: false, ...extra,
});
const PHOTOS = [
  photo('p1', { cardName: 'Sol Ring', signedAt: 'MagicCon Chicago' }),
  photo('p2', { cardName: 'Llanowar Elves', kind: 'altered', creditName: 'Kaja Foglio', artistName: 'Anson Maddocks' }),
  photo('p3', { cardName: 'Swords to Plowshares', kind: 'painted_ap', creditName: 'Terese Nielsen', artistName: 'Jeff A. Menges' }),
];
const COUNTS = { signed: 30, altered: 1, painted_ap: 1 };

const collectionMock = (
  { kind = null, folder = null, offset = 0, photos = PHOTOS, hasMore = false, bio = 'Old-border cards, mostly Tedin.', folders = [], counts = COUNTS,
    likeCount = 0, commentCount = 0, likedByMe = false }:
  { kind?: string | null; folder?: string | null; offset?: number; photos?: PublicPhoto[]; hasMore?: boolean; bio?: string; folders?: PublicFolder[]; counts?: PhotoCounts;
    likeCount?: number; commentCount?: number; likedByMe?: boolean } = {},
): MockedResponse => ({
  request: { query: GET_PUBLIC_COLLECTION, variables: { username: 'alice_cards', kind, folder, offset, limit: 24 } },
  result: { data: { publicCollection: { username: 'alice_cards', bio, counts, total: 32, folders, likeCount, commentCount, likedByMe, hasMore, photos } } },
});
const comment = (id: string, extra: Partial<CollectionComment> = {}): CollectionComment => ({
  id, username: 'bob_cards', body: `Comment ${id}`, createdAt: '2026-12-20T00:00:00.000Z', canDelete: false, ...extra,
});
const commentsMock = (photoId: string | null, comments: CollectionComment[] = [], hasMore = false): MockedResponse => ({
  request: { query: GET_COLLECTION_COMMENTS, variables: { username: 'alice_cards', photoId, offset: 0 } },
  result: { data: { collectionComments: { comments, hasMore } } },
  maxUsageCount: 5,
});
// Empty threads for the page and the usual photos, after any a test gives.
const EMPTY_THREADS = [null, 'p1', 'p2', 'p3'].map((id) => commentsMock(id));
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
    mocks: [...mocks, ...EMPTY_THREADS], route, path: '/u/:username', preloadedState: state,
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
        ...EMPTY_THREADS,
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


const likeMock = (photoId: string | null, liked: boolean, likeCount: number): MockedResponse => ({
  request: { query: LIKE_COLLECTION, variables: { username: 'alice_cards', photoId, liked } },
  result: { data: { likeCollection: { likeCount, likedByMe: liked } } },
});

describe('likes', () => {
  const liked = [photo('p1', { cardName: 'Sol Ring', likeCount: 4, commentCount: 2, likedByMe: true }), PHOTOS[1]];

  it('shows likes and comment counts on the page and each tile', async () => {
    renderPage([collectionMock({ photos: liked, likeCount: 7, commentCount: 3 })]);
    const pageLike = await screen.findByRole('button', { name: "Like alice_cards's collection, 7 likes" });
    expect(pageLike).toHaveAttribute('aria-pressed', 'false');
    const tiles = within(screen.getByRole('list', { name: "alice_cards's photos" })).getAllByRole('listitem');
    expect(within(tiles[0]).getByRole('button', { name: 'Like Sol Ring, 4 likes' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(tiles[0]).getByRole('button', { name: /^2 comments on Sol Ring/ })).toBeInTheDocument();
    expect(within(tiles[1]).getByRole('button', { name: 'Like Llanowar Elves, 0 likes' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Comments (3)' })).toBeInTheDocument();
  });

  it('sends signed-out visitors to sign in and back to the page', async () => {
    renderPage([collectionMock()]);
    userEvent.click(await screen.findByRole('button', { name: /^Like alice_cards's collection/ }));
    expect(await screen.findByText(/Sign in page/)).toHaveTextContent(`Sign in page?redirect=${encodeURIComponent('/u/alice_cards')}`);
  });

  it('likes and unlikes the collection and a photo', async () => {
    renderPage([collectionMock({ photos: liked, likeCount: 7 }), likeMock(null, true, 8), likeMock('p1', false, 3)], { state: member });
    userEvent.click(await screen.findByRole('button', { name: "Like alice_cards's collection, 7 likes" }));
    expect(await screen.findByRole('button', { name: "Like alice_cards's collection, 8 likes" })).toHaveAttribute('aria-pressed', 'true');
    userEvent.click(screen.getByRole('button', { name: 'Like Sol Ring, 4 likes' }));
    expect(await screen.findByRole('button', { name: 'Like Sol Ring, 3 likes' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('puts a like back and says so when it fails', async () => {
    renderPage([collectionMock({ likeCount: 7 }), { request: likeMock(null, true, 8).request, result: { errors: [{ message: 'Collection not found.' } as any] } }], { state: member });
    userEvent.click(await screen.findByRole('button', { name: "Like alice_cards's collection, 7 likes" }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Collection not found.');
    expect(screen.getByRole('button', { name: "Like alice_cards's collection, 7 likes" })).toHaveAttribute('aria-pressed', 'false');
  });

  it('likes a photo from its larger view, which shows the same count as the tile', async () => {
    renderPage([collectionMock({ photos: liked }), likeMock('p2', true, 1)], { state: member });
    userEvent.click(await screen.findByRole('button', { name: 'View larger: Altered card, Llanowar Elves' }));
    const dialog = await screen.findByRole('dialog');
    userEvent.click(within(dialog).getByRole('button', { name: 'Like this photo, 0 likes' }));
    expect(await within(dialog).findByRole('button', { name: 'Like this photo, 1 like' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Like Llanowar Elves, 1 like', hidden: true })).toBeInTheDocument();
  });
});

describe('comments', () => {
  it('lists the collection’s comments for anyone, and asks signed-out visitors to sign in to comment', async () => {
    renderPage([collectionMock({ commentCount: 2 }), commentsMock(null, [comment('c1', { body: 'Great binder!' }), comment('c2', { username: null })])]);
    const thread = await screen.findByRole('region', { name: 'Comments (2)' });
    expect(await within(thread).findByText('Great binder!')).toBeInTheDocument();
    expect(within(thread).getByText('bob_cards')).toBeInTheDocument();
    expect(within(thread).getByText('Former member')).toBeInTheDocument();
    expect(within(thread).queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
    expect(within(thread).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', `/auth?redirect=${encodeURIComponent('/u/alice_cards')}`);
  });

  it('posts a comment and counts it', async () => {
    renderPage([
      collectionMock(),
      { request: { query: ADD_COLLECTION_COMMENT, variables: { username: 'alice_cards', photoId: null, body: 'Lovely Tedins.' } },
        result: { data: { addCollectionComment: comment('new', { username: 'me_cards', body: 'Lovely Tedins.', canDelete: true }) } } },
    ], { state: member });
    expect(await screen.findByText('No comments yet.')).toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText('Write a comment first.')).toBeInTheDocument();
    userEvent.type(screen.getByLabelText('Add a comment'), '  Lovely Tedins. ');
    userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText('Lovely Tedins.')).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Comments (1)" })).toBeInTheDocument();
    expect(screen.getByLabelText('Add a comment')).toHaveValue('');
  });

  it('shows why a comment was refused', async () => {
    renderPage([
      collectionMock(),
      { request: { query: ADD_COLLECTION_COMMENT, variables: { username: 'alice_cards', photoId: null, body: 'mail me' } },
        result: { errors: [{ message: 'Choose a username before commenting. Comments show your username.' } as any] } },
    ], { state: member });
    userEvent.type(await screen.findByLabelText('Add a comment'), 'mail me');
    userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText(/Choose a username before commenting/)).toBeInTheDocument();
  });

  it('removes a comment the viewer may remove, after asking', async () => {
    renderPage([
      collectionMock({ commentCount: 2 }),
      commentsMock(null, [comment('c1', { body: 'Mine', canDelete: true }), comment('c2', { body: 'Theirs' })]),
      { request: { query: DELETE_COLLECTION_COMMENT, variables: { id: 'c1' } }, result: { data: { deleteCollectionComment: { success: true, message: null } } } },
    ], { state: member });
    expect(await screen.findByText('Mine')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Remove comment/ })).toHaveLength(1);
    userEvent.click(screen.getByRole('button', { name: 'Remove comment by bob_cards' }));
    userEvent.click(await screen.findByRole('button', { name: 'Yes, remove' }));
    await waitFor(() => expect(screen.queryByText('Mine')).not.toBeInTheDocument());
    expect(screen.getByText('Theirs')).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Comments (1)" })).toBeInTheDocument();
  });

  it('shows a photo’s own comments in its larger view and counts new ones on the tile', async () => {
    renderPage([
      collectionMock({ photos: [photo('p1', { cardName: 'Sol Ring', commentCount: 1 })] }),
      commentsMock('p1', [comment('c9', { body: 'Crisp signature' })]),
      { request: { query: ADD_COLLECTION_COMMENT, variables: { username: 'alice_cards', photoId: 'p1', body: 'Agreed!' } },
        result: { data: { addCollectionComment: comment('c10', { body: 'Agreed!', canDelete: true }) } } },
    ], { state: member });
    userEvent.click(await screen.findByRole('button', { name: /^1 comment on Sol Ring/ }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Crisp signature')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Comments (1)' })).toBeInTheDocument();
    userEvent.type(within(dialog).getByLabelText('Add a comment'), 'Agreed!');
    userEvent.click(within(dialog).getByRole('button', { name: 'Post comment' }));
    expect(await within(dialog).findByText('Agreed!')).toBeInTheDocument();
    expect(await within(dialog).findByRole('heading', { name: 'Comments (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^2 comments on Sol Ring/, hidden: true })).toBeInTheDocument();
  });
});

describe('links to one photo', () => {
  it('opens a linked photo that is on the page', async () => {
    renderPage([collectionMock()], { route: '/u/alice_cards?photo=p2' });
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Llanowar Elves' })).toBeInTheDocument();
    expect(within(dialog).getByText('Photo 2 of 3')).toBeInTheDocument();
  });

  it('fetches and opens a linked photo that is not on the first page', async () => {
    renderPage([
      collectionMock(),
      { request: { query: GET_PUBLIC_COLLECTION_PHOTO, variables: { username: 'alice_cards', photoId: 'old1' } },
        result: { data: { publicCollectionPhoto: photo('old1', { cardName: 'Black Lotus', likeCount: 2 }) } } },
      commentsMock('old1'),
    ], { route: '/u/alice_cards?photo=old1' });
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Black Lotus' })).toBeInTheDocument();
    expect(within(dialog).getByText('Photo 1 of 1')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Like this photo, 2 likes' })).toBeInTheDocument();
    userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
