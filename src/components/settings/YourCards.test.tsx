import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import YourCards from './YourCards';
import { renderWithProviders } from '../../test-utils';
import { GET_MY_CARD_COLLECTION, GET_MY_COLLECTION_PHOTOS, GET_MY_COLLECTION_PROFILE, GET_MY_PHOTO_FOLDERS } from '../graphql/queries';
import { DELETE_COLLECTION_PHOTO } from '../graphql/mutations';
import { CollectionPhoto } from '../../utils/collectionPhotos';
import YourPhotos from '../collection/YourPhotos';

// The "Your photos" section of Your collection.

const user = { id: 'u1', email: 'me@test.local', name: 'Real Name', role: 'user' };
const signedIn = { auth: { isLoggedIn: true, token: 'token', refreshToken: 'refresh', user } };
const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };

const photo = (id: string, extra: Partial<CollectionPhoto>): CollectionPhoto => ({
  id, version: 1, kind: 'signed', scryfallId: null, cardName: `Card ${id}`, artistName: 'Rebecca Guay', artistIds: [],
  set: 'leg', collectorNumber: '1', creditName: '', signedAt: '', note: '', isPublic: true, status: 'pending',
  rejectionReason: null, imageUrl: `https://private.test/${id}.jpg?sig=1`, width: 700, height: 980,
  createdAt: '2026-12-01T00:00:00.000Z', folderId: null, ...extra,
});
const PHOTOS = [
  photo('p1', { status: 'private', isPublic: false, cardName: 'Mana Vault', kind: 'altered' }),
  photo('p2', { status: 'pending', cardName: "Gaea's Liege" }),
  photo('p3', { status: 'approved', cardName: 'Sol Ring', kind: 'painted_ap' }),
  photo('p4', { status: 'rejected', cardName: 'Time Walk', rejectionReason: 'Too blurry to read the signature.' }),
];

const cardsMock = (cards: unknown[] = []): MockedResponse => ({
  request: { query: GET_MY_CARD_COLLECTION },
  result: { data: { myCardCollection: cards } },
});
const photosMock = (photos: CollectionPhoto[] = PHOTOS): MockedResponse => ({
  request: { query: GET_MY_COLLECTION_PHOTOS },
  result: { data: { myCollectionPhotos: photos } },
});

// The Public collection panel (PublicCollectionPanel.test.tsx covers it in detail).
const profileMock: MockedResponse = {
  request: { query: GET_MY_COLLECTION_PROFILE },
  result: { data: { me: { id: 'u1', username: 'alice_cards', bio: '', collectionPublic: false, checklistPublic: false } } },
};

// No folders yet (YourPhotos.test.tsx covers them).
const foldersMock: MockedResponse = { request: { query: GET_MY_PHOTO_FOLDERS }, result: { data: { myPhotoFolders: [] } } };

const renderPage = (mocks: MockedResponse[], preloadedState: Record<string, unknown> = signedIn, route = '/yourcards') =>
  renderWithProviders(<YourCards />, {
    mocks: preloadedState === signedIn ? [...mocks, profileMock, foldersMock] : mocks,
    route, path: '/yourcards', preloadedState,
  });
// The photo tests start on the Photos tab.
const renderPhotos = (mocks: MockedResponse[]) => renderPage(mocks, signedIn, '/yourcards?tab=photos');

const tile = (name: string) => screen.getByRole('heading', { name, level: 3 }).closest('li') as HTMLElement;

afterEach(() => jest.restoreAllMocks());

it('keeps the signed-out message', () => {
  renderPage([], signedOut);
  expect(screen.getByRole('alert')).toHaveTextContent('You must be logged in to access this page');
});

it('shows photos to someone with no tracked cards, labelled by who can see them', async () => {
  renderPage([cardsMock(), photosMock()]);
  expect(await screen.findByText('No cards tracked yet')).toBeInTheDocument();
  userEvent.click(screen.getByRole('tab', { name: /Photos/ }));

  const list = await screen.findByRole('list', { name: 'Your photos' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(4);
  expect(within(tile('Mana Vault')).getByText('Only you')).toBeInTheDocument();
  expect(within(tile('Mana Vault')).getByText('Altered card')).toBeInTheDocument();
  expect(within(tile("Gaea's Liege")).getByText('Waiting for approval')).toBeInTheDocument();
  expect(within(tile('Sol Ring')).getByText('Public')).toBeInTheDocument();
  expect(within(tile('Time Walk')).getByText('Declined')).toBeInTheDocument();
  expect(within(tile('Time Walk')).getByText(/Too blurry to read the signature\./)).toBeInTheDocument();
  expect(screen.getByAltText('Signed card: Time Walk')).toHaveAttribute('src', 'https://private.test/p4.jpg?sig=1');

  expect(screen.getByRole('link', { name: 'Add a photo' })).toHaveAttribute('href', '/yourcards/photos/new');
  expect(screen.getByRole('link', { name: 'Edit your photo of Sol Ring' })).toHaveAttribute('href', '/yourcards/photos/p3');
});

it('offers to add a first photo', async () => {
  renderPhotos([cardsMock(), photosMock([])]);
  expect(await screen.findByText("You haven't added any photos yet.")).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Add a photo' })).toBeInTheDocument();
});

it('deletes a photo after asking', async () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  const remove: MockedResponse = {
    request: { query: DELETE_COLLECTION_PHOTO, variables: { id: 'p3' } },
    result: { data: { deleteCollectionPhoto: { success: true, message: null } } },
  };
  renderPhotos([cardsMock(), photosMock(), remove, photosMock(PHOTOS.filter((p) => p.id !== 'p3'))]);

  userEvent.click(await screen.findByRole('button', { name: 'Delete your photo of Sol Ring' }));
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('It will also come off public pages.'));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Sol Ring' })).not.toBeInTheDocument());
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
});

it('does nothing if deleting is cancelled', async () => {
  jest.spyOn(window, 'confirm').mockReturnValue(false);
  renderPhotos([cardsMock(), photosMock()]);
  userEvent.click(await screen.findByRole('button', { name: 'Delete your photo of Mana Vault' }));
  expect(screen.getByRole('heading', { name: 'Mana Vault' })).toBeInTheDocument();
});

it('reloads expired photo links once, however many images fail', async () => {
  const fresh = PHOTOS.map((p) => ({ ...p, imageUrl: p.imageUrl!.replace('sig=1', 'sig=2') }));
  renderPhotos([cardsMock(), photosMock(), photosMock(fresh)]);

  const first = await screen.findByAltText("Signed card: Gaea's Liege");
  fireEvent.error(first);
  fireEvent.error(screen.getByAltText('Signed card: Time Walk'));
  await waitFor(() => expect(screen.getByAltText("Signed card: Gaea's Liege")).toHaveAttribute('src', expect.stringContaining('sig=2')));
  expect(screen.getByAltText('Signed card: Time Walk')).toHaveAttribute('src', expect.stringContaining('sig=2'));
});

it('asks for fresh links only once while a reload is running', async () => {
  const reload = jest.fn(() => new Promise((resolve) => setTimeout(resolve, 20)));
  renderWithProviders(<YourPhotos photos={PHOTOS} loading={false} failed={false} reload={reload} />, { preloadedState: signedIn });
  fireEvent.error(screen.getByAltText("Signed card: Gaea's Liege"));
  fireEvent.error(screen.getByAltText('Signed card: Time Walk'));
  fireEvent.error(screen.getByAltText('Artist proof: Sol Ring'));
  await waitFor(() => expect(reload).toHaveBeenCalled());
  expect(reload).toHaveBeenCalledTimes(1);
  // No new links came back, so the images give up rather than retrying forever.
  expect(await screen.findAllByRole('img', { name: /couldn't load the photo/ })).toHaveLength(3);
});

it('has the Public collection panel, off until turned on', async () => {
  renderPage([cardsMock(), photosMock()], signedIn, '/yourcards?tab=public');
  expect(await screen.findByRole('region', { name: 'Public collection' })).toBeInTheDocument();
  expect(await screen.findByRole('checkbox', { name: 'Public collection' })).not.toBeChecked();
});

describe('tabs', () => {
  const CARDS = [
    { id: 'c1', scryfallId: 's1', cardName: 'Sol Ring', artistName: 'Mark Tedin', set: 'lea', collectorNumber: '1',
      signedNonfoil: true, signedFoil: false, wishlistSigned: false, artistProof: false, artistProofFoil: false },
    { id: 'c2', scryfallId: 's2', cardName: 'Time Walk', artistName: 'Amy Weber', set: 'lea', collectorNumber: '2',
      signedNonfoil: false, signedFoil: false, wishlistSigned: true, artistProof: false, artistProofFoil: false },
  ];

  it('opens on Cards, showing only the artist table, with counts on the tabs', async () => {
    renderPage([cardsMock(CARDS), photosMock()]);
    const cards = await screen.findByRole('tab', { name: /Cards/ });
    expect(cards).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: /Cards/ })).toHaveTextContent('Mark Tedin');
    expect(screen.queryByRole('heading', { name: 'Your photos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Signing wishlist' })).not.toBeInTheDocument();
    expect(cards).toHaveTextContent('2');
    expect(screen.getByRole('tab', { name: /Wishlist/ })).toHaveTextContent('1');
    await waitFor(() => expect(screen.getByRole('tab', { name: /Photos/ })).toHaveTextContent('4'));
  });

  it('switches to photos in one click', async () => {
    renderPage([cardsMock(CARDS), photosMock()]);
    userEvent.click(await screen.findByRole('tab', { name: /Photos/ }));
    await waitFor(() => expect(screen.getByRole('tab', { name: /Photos/ })).toHaveAttribute('aria-selected', 'true'));
    expect(await screen.findByRole('link', { name: 'Add a photo' })).toBeInTheDocument();
    expect(screen.queryByText('Mark Tedin')).not.toBeInTheDocument();
  });

  it('opens the tab named in the address, and falls back to Cards for an unknown one', async () => {
    const { unmount } = renderPage([cardsMock(CARDS), photosMock()], signedIn, '/yourcards?tab=wishlist');
    expect(await screen.findByRole('heading', { name: 'Signing wishlist' })).toBeInTheDocument();
    unmount();
    renderPage([cardsMock(CARDS), photosMock()], signedIn, '/yourcards?tab=nope');
    expect(await screen.findByRole('tab', { name: /Cards/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('says so when the wishlist is empty', async () => {
    renderPage([cardsMock(CARDS.slice(0, 1)), photosMock()], signedIn, '/yourcards?tab=wishlist');
    expect(await screen.findByText('Your wishlist is empty')).toBeInTheDocument();
  });

  it('moves between tabs with the arrow keys', async () => {
    renderPage([cardsMock(CARDS), photosMock()]);
    const cards = await screen.findByRole('tab', { name: /Cards/ });
    cards.focus();
    userEvent.keyboard('{arrowleft}');
    const publicTab = screen.getByRole('tab', { name: /Public page/ });
    expect(publicTab).toHaveFocus();
    await waitFor(() => expect(publicTab).toHaveAttribute('aria-selected', 'true'));
    userEvent.keyboard('{arrowright}');
    expect(screen.getByRole('tab', { name: /Cards/ })).toHaveFocus();
  });
});
