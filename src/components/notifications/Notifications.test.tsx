import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import Notifications from './Notifications';
import { renderWithProviders } from '../../test-utils';
import { GET_MY_NOTIFICATIONS, GET_UNREAD_NOTIFICATION_COUNT } from '../graphql/queries';
import { MARK_NOTIFICATIONS_READ } from '../graphql/mutations';
import { AppNotification } from '../../utils/notifications';

const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };
const member = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'u1', email: 'me@test.local', name: 'Me', role: 'user' } } };

const n = (id: string, extra: Partial<AppNotification> = {}): AppNotification => ({
  id, type: 'collection_like', photoId: null, cardName: null, actors: ['bob_cards'], actorCount: 1,
  read: true, updatedAt: '2026-12-01T00:00:00.000Z', ...extra,
});
const listMock = (notifications: AppNotification[], { offset = 0, unreadCount = 0, hasMore = false } = {}): MockedResponse => ({
  request: { query: GET_MY_NOTIFICATIONS, variables: { offset } },
  result: { data: { myNotifications: { username: 'alice_cards', unreadCount, hasMore, notifications } } },
});
const markMock = (marked: () => void): MockedResponse => ({
  request: { query: MARK_NOTIFICATIONS_READ, variables: {} },
  result: () => { marked(); return { data: { markNotificationsRead: 0 } }; },
});
const countMock: MockedResponse = { request: { query: GET_UNREAD_NOTIFICATION_COUNT }, result: { data: { unreadNotificationCount: 0 } } };

const renderPage = (mocks: MockedResponse[], state: Record<string, unknown> = member) =>
  renderWithProviders(<Notifications />, { mocks, route: '/notifications', path: '/notifications', preloadedState: state });

describe('Notifications', () => {
  it('lists likes and comments with links, highlights the new ones and marks them read', async () => {
    let marked = false;
    renderPage([
      listMock([
        n('n1', { type: 'collection_comment', photoId: 'p1', cardName: 'Sol Ring', actors: ['carol_cards', 'bob_cards'], actorCount: 4, read: false }),
        n('n2'),
        n('n3', { type: 'collection_comment' }),
      ], { unreadCount: 1 }),
      markMock(() => { marked = true; }),
      countMock,
    ]);
    const list = await screen.findByRole('list', { name: 'Notifications' });
    const links = within(list).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      expect.stringContaining('New: carol_cards, bob_cards and 2 others commented on your photo of Sol Ring'),
      expect.stringContaining('bob_cards liked your collection'),
      expect.stringContaining('bob_cards commented on your collection'),
    ]);
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/u/alice_cards?photo=p1', '/u/alice_cards', '/u/alice_cards#comments']);
    expect(screen.getByText('1 new')).toBeInTheDocument();
    await waitFor(() => expect(marked).toBe(true));
  });

  it("doesn't mark anything when nothing is new, and says when there's nothing", async () => {
    let marked = false;
    renderPage([listMock([]), markMock(() => { marked = true; })]);
    expect(await screen.findByText('Nothing yet')).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(marked).toBe(false);
  });

  it('loads more', async () => {
    renderPage([listMock([n('n1')], { hasMore: true }), listMock([n('n2', { actors: ['dave_cards'] })], { offset: 1 })]);
    userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText(/dave_cards liked your collection/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('asks signed-out visitors to sign in', () => {
    renderPage([], signedOut);
    expect(screen.getByText('Sign in to see your notifications')).toBeInTheDocument();
  });
});
