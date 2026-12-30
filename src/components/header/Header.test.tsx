import { fireEvent, screen } from '@testing-library/react';
import { GET_ADMIN_REVIEW_COUNTS, GET_UNREAD_NOTIFICATION_COUNT } from '../graphql/queries';
import { renderWithProviders } from '../../test-utils';
import Header from './Header';
import Footer from '../home/Footer';

const loggedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };
const loggedIn = {
  auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { email: 'fan@example.com', role: 'user' } },
};

describe('Header', () => {
  it('marks Artists as the current page on artist routes', () => {
    renderWithProviders(<Header />, { route: '/artist/Seb%20McKinnon', path: '/artist/:name', preloadedState: loggedOut });
    expect(screen.getByRole('link', { name: 'Artists' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
  });

  it('marks Collections as the current page on the directory and on each collection', () => {
    for (const [route, path] of [['/collections', '/collections'], ['/u/alice_cards', '/u/:username']]) {
      const { unmount } = renderWithProviders(<Header />, { preloadedState: loggedOut, route, path });
      expect(screen.getByRole('link', { name: 'Collections' })).toHaveAttribute('aria-current', 'page');
      unmount();
    }
  });

  it('maps nav items to the existing routes', () => {
    renderWithProviders(<Header />, { preloadedState: loggedOut });
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/calendar');
    expect(screen.getByRole('link', { name: 'Services' })).toHaveAttribute('href', '/signingservices');
    expect(screen.getByRole('link', { name: 'Collections' })).toHaveAttribute('href', '/collections');
    expect(screen.queryByRole('link', { name: 'News' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows Dashboard and the account drawer when logged in', () => {
    renderWithProviders(<Header />, { preloadedState: loggedIn });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    fireEvent.click(screen.getByRole('button', { name: 'open account menu' }));
    expect(screen.getByText('fan@example.com')).toBeInTheDocument();
    expect(screen.getByText('Your Collection')).toBeInTheDocument();
    expect(screen.queryByText('Add Artist')).toBeNull();
    expect(screen.queryByText('Review Photos')).toBeNull();
  });

  const unreadMocks = (n: number) => Array.from({ length: 3 }, () => ({
    request: { query: GET_UNREAD_NOTIFICATION_COUNT },
    result: { data: { unreadNotificationCount: n } },
  }));

  it('shows the notifications bell with the number unread, only when signed in', async () => {
    renderWithProviders(<Header />, { preloadedState: loggedIn, mocks: unreadMocks(3) });
    expect(await screen.findByRole('link', { name: 'Notifications, 3 new' })).toHaveAttribute('href', '/notifications');
    expect(screen.getByRole('link', { name: 'Notifications, 3 new' })).toHaveTextContent('3');
  });

  it('shows a plain bell with nothing unread, and none signed out', async () => {
    const { unmount } = renderWithProviders(<Header />, { preloadedState: loggedIn, mocks: unreadMocks(0) });
    expect(await screen.findByRole('link', { name: 'Notifications' })).toBeInTheDocument();
    unmount();
    renderWithProviders(<Header />, { preloadedState: loggedOut });
    expect(screen.queryByRole('link', { name: /Notifications/ })).toBeNull();
  });

  const admin = {
    auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { email: 'admin@example.com', role: 'admin' } },
  };
  // Fetched on load, and again when the drawer opens.
  const countMocks = (photos: number, reports: number) => Array.from({ length: 3 }, () => ({
    request: { query: GET_ADMIN_REVIEW_COUNTS },
    result: { data: { pendingCollectionPhotoCount: photos, pendingSigningReportCount: reports } },
  }));

  it('highlights the account button for admins with the total waiting, and counts each review link', async () => {
    renderWithProviders(<Header />, { preloadedState: admin, mocks: countMocks(3, 2) });
    const account = await screen.findByRole('button', { name: 'open account menu, 5 to review' });
    expect(account).toHaveTextContent('5');
    fireEvent.click(account);
    expect(await screen.findByRole('button', { name: 'Review Photos, 3 waiting' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review Signing Reports, 2 waiting' })).toBeInTheDocument();
  });

  it('counts only what is waiting', async () => {
    renderWithProviders(<Header />, { preloadedState: admin, mocks: countMocks(0, 4) });
    fireEvent.click(await screen.findByRole('button', { name: 'open account menu, 4 to review' }));
    expect(await screen.findByRole('button', { name: 'Review Signing Reports, 4 waiting' })).toBeInTheDocument();
    expect(screen.getByText('Review Photos')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Review Photos, / })).toBeNull();
  });

  it('shows no number or highlight when nothing is waiting', async () => {
    renderWithProviders(<Header />, { preloadedState: admin, mocks: countMocks(0, 0) });
    fireEvent.click(screen.getByRole('button', { name: 'open account menu' }));
    expect(await screen.findByText('Review Photos')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /waiting|to review/ })).toBeNull();
  });
});

describe('Footer', () => {
  afterEach(() => {
    delete (window as any).gtag;
    jest.useRealTimers();
  });

  it('keeps the legal links and affiliate disclosure', () => {
    renderWithProviders(<Footer />);
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacypolicy');
    expect(screen.getByRole('link', { name: 'Affiliate Disclosure' })).toHaveAttribute('href', '/affiliate-disclosure');
    expect(screen.getByText(/participant in affiliate programs/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Manapool Partner' })).toHaveAttribute('href', 'https://www.manapool.com?ref=mtgartistconnection');
  });

  it('tracks the Ko-fi click and opens the page exactly once', () => {
    jest.useFakeTimers();
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    const gtag = jest.fn((_cmd, _name, params) => params.event_callback());
    (window as any).gtag = gtag;

    renderWithProviders(<Footer />);
    fireEvent.click(screen.getByRole('link', { name: /Support us/ }));
    jest.advanceTimersByTime(500);

    expect(gtag).toHaveBeenCalledWith('event', 'kofi_support_click', expect.objectContaining({ event_label: 'kofi_footer' }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][0]).toContain('ko-fi.com/Y8Y71T8GEF');
    open.mockRestore();
  });
});
