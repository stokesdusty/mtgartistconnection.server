import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import PublicCollections from './PublicCollections';
import { renderWithProviders } from '../../test-utils';
import { GET_PUBLIC_COLLECTIONS } from '../graphql/queries';
import { PublicCollectionSummary } from '../../utils/publicCollections';

// /collections, the directory of public collections.

const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };

const summary = (username: string, extra: Partial<PublicCollectionSummary> = {}): PublicCollectionSummary => ({
  username, bio: '', photoCount: 0, coverUrl: null, coverWidth: null, coverHeight: null, ...extra,
});
const listMock = (collections: PublicCollectionSummary[], { offset = 0, hasMore = false } = {}): MockedResponse => ({
  request: { query: GET_PUBLIC_COLLECTIONS, variables: { offset, limit: 48 } },
  result: { data: { publicCollections: { hasMore, collections } } },
});
const renderPage = (mocks: MockedResponse[]) =>
  renderWithProviders(<PublicCollections />, { mocks, route: '/collections', path: '/collections', preloadedState: signedOut });

const names = () => within(screen.getByRole('list', { name: 'Public collections' })).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

it('works signed out, listing each collection with its photo count, bio and first photo, linked to its page', async () => {
  renderPage([listMock([
    summary('alice_cards', { photoCount: 3, bio: 'Old-border cards, mostly Tedin.', coverUrl: 'https://cdn.test/a.jpg', coverWidth: 700, coverHeight: 980 }),
    summary('bob_cards', { photoCount: 1 }),
    summary('carol_cards'),
  ])]);
  expect(await screen.findByRole('heading', { level: 1, name: 'Public collections' })).toBeInTheDocument();
  await waitFor(() => expect(names()).toEqual(['alice_cards', 'bob_cards', 'carol_cards']));

  const alice = screen.getByRole('link', { name: /alice_cards/ });
  expect(alice).toHaveAttribute('href', '/u/alice_cards');
  expect(alice).toHaveTextContent('3 photos');
  expect(alice).toHaveTextContent('Old-border cards, mostly Tedin.');
  expect(within(alice).getByRole('img', { hidden: true })).toHaveAttribute('src', 'https://cdn.test/a.jpg');
  expect(screen.getByRole('link', { name: /bob_cards/ })).toHaveTextContent('1 photo');
  expect(screen.getByRole('link', { name: /carol_cards/ })).toHaveTextContent('No photos yet');
  await waitFor(() => expect(document.title).toBe('Public collections | MtG Artist Connection'));
});

it('loads more', async () => {
  const first = Array.from({ length: 48 }, (_, i) => summary(`user_${String(i).padStart(2, '0')}`));
  renderPage([listMock(first, { hasMore: true }), listMock([summary('zed_cards')], { offset: 48 })]);
  userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  // 49 cards take a moment to render in jsdom.
  expect(await screen.findByRole('link', { name: /zed_cards/ }, { timeout: 4000 })).toBeInTheDocument();
  expect(names()).toHaveLength(49);
  expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
});

it('says when there are none yet', async () => {
  renderPage([listMock([])]);
  expect(await screen.findByText('No public collections yet')).toBeInTheDocument();
});

it('offers to try again when loading fails', async () => {
  renderPage([{ request: { query: GET_PUBLIC_COLLECTIONS, variables: { offset: 0, limit: 48 } }, error: new Error('down') }, listMock([summary('alice_cards')])]);
  userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('link', { name: /alice_cards/ })).toBeInTheDocument();
});
