import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import YourPhotos from './YourPhotos';
import { renderWithProviders } from '../../test-utils';
import { GET_MY_PHOTO_FOLDERS } from '../graphql/queries';
import { CREATE_PHOTO_FOLDER, DELETE_PHOTO_FOLDER, MOVE_PHOTOS_TO_FOLDER, RENAME_PHOTO_FOLDER } from '../graphql/mutations';
import { CollectionPhoto, PhotoFolder } from '../../utils/collectionPhotos';

// Folders and photo size on Your photos. Dragging to reorder is covered by reorderWithin's
// tests: jsdom has no layout, so dnd-kit can't be driven here.

const member = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'u1', email: 'me@test.local', name: 'Me', role: 'user' } } };

const photo = (id: string, extra: Partial<CollectionPhoto> = {}): CollectionPhoto => ({
  id, version: 1, kind: 'signed', scryfallId: null, cardName: `Card ${id}`, artistName: null, artistIds: [], set: null,
  collectorNumber: null, creditName: null, signedAt: null, note: null, isPublic: true, status: 'approved',
  rejectionReason: null, imageUrl: `https://private.test/${id}.jpg`, width: 700, height: 980,
  createdAt: '2026-12-01T00:00:00.000Z', folderId: null, ...extra,
});
const PHOTOS = [
  photo('p1', { cardName: 'Sol Ring', folderId: 'f1' }),
  photo('p2', { cardName: 'Mana Vault', kind: 'altered' }),
  photo('p3', { cardName: 'Time Walk' }),
];
const ALTERS: PhotoFolder = { id: 'f1', name: 'Alters' };

const foldersMock = (folders: PhotoFolder[] = [ALTERS]): MockedResponse => ({
  request: { query: GET_MY_PHOTO_FOLDERS },
  result: { data: { myPhotoFolders: folders } },
});
const moveMock = (ids: string[], folderId: string | null, result: Record<string, unknown> | Error = { success: true, message: null }): MockedResponse => ({
  request: { query: MOVE_PHOTOS_TO_FOLDER, variables: { ids, folderId } },
  ...(result instanceof Error ? { error: result } : { result: { data: { movePhotosToFolder: result } } }),
});

const renderPhotos = (mocks: MockedResponse[], { photos = PHOTOS, reload = jest.fn(async () => undefined) } = {}) => {
  renderWithProviders(<YourPhotos photos={photos} loading={false} failed={false} reload={reload} />, { mocks, preloadedState: member });
  return { reload };
};
const chips = () => within(screen.getByRole('group', { name: 'Show photos in' })).getAllByRole('button').map((b) => b.textContent?.trim());
const names = () => within(screen.getByRole('list', { name: 'Your photos' })).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it('offers folders and a drag handle on each photo', async () => {
  renderPhotos([foldersMock([])]);
  expect(chips()).toEqual(['All photos · 3', 'New folder']);
  expect(screen.getByRole('button', { name: 'Move your photo of Sol Ring' })).toBeInTheDocument();
  expect(screen.getByText(/Drag a photo by its handle to change the order. Your public page uses the same order./)).toBeInTheDocument();
  // No folders yet, so no folder menus.
  expect(screen.queryByRole('combobox', { name: /Folder for/ })).not.toBeInTheDocument();
});

it('has no drag handle for a single photo', async () => {
  renderPhotos([foldersMock([])], { photos: [PHOTOS[0]] });
  expect(screen.queryByRole('button', { name: /^Move your photo/ })).not.toBeInTheDocument();
});

it('shows a folder, the photos in none, and everything', async () => {
  renderPhotos([foldersMock()]);
  await waitFor(() => expect(chips()).toEqual(['All photos · 3', 'Alters · 1', 'Not in a folder · 2', 'New folder']));
  expect(screen.getByRole('combobox', { name: 'Folder for your photo of Sol Ring' })).toHaveValue('f1');

  userEvent.click(screen.getByRole('button', { name: /^Alters/ }));
  await waitFor(() => expect(names()).toEqual(['Sol Ring']));
  userEvent.click(screen.getByRole('button', { name: /^Not in a folder/ }));
  await waitFor(() => expect(names()).toEqual(['Mana Vault', 'Time Walk']));
  userEvent.click(screen.getByRole('button', { name: /^All photos/ }));
  await waitFor(() => expect(names()).toEqual(['Sol Ring', 'Mana Vault', 'Time Walk']));
});

it('makes a folder and opens it', async () => {
  const created = { id: 'f2', name: 'Proofs' };
  renderPhotos([
    foldersMock([]),
    { request: { query: CREATE_PHOTO_FOLDER, variables: { name: 'Proofs' } }, result: { data: { createPhotoFolder: created } } },
    foldersMock([created]),
  ]);
  userEvent.click(screen.getByRole('button', { name: 'New folder' }));
  userEvent.type(await screen.findByLabelText('New folder name'), 'Proofs');
  userEvent.click(screen.getByRole('button', { name: 'Create folder' }));

  await waitFor(() => expect(screen.getByRole('button', { name: /^Proofs/ })).toHaveAttribute('aria-pressed', 'true'));
  expect(screen.getByText('No photos in this folder yet. Use the Folder menu on a photo to move it here.')).toBeInTheDocument();
  expect(screen.queryByLabelText('New folder name')).not.toBeInTheDocument();
});

it('checks a new name before sending it', async () => {
  renderPhotos([foldersMock()]);
  await screen.findByRole('button', { name: /^Alters/ });
  userEvent.click(screen.getByRole('button', { name: 'New folder' }));
  userEvent.click(await screen.findByRole('button', { name: 'Create folder' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Give the folder a name.');
  userEvent.type(screen.getByLabelText('New folder name'), 'alters');
  userEvent.click(screen.getByRole('button', { name: 'Create folder' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('You already have a folder called "alters".'));
});

it('says why the API refused a name', async () => {
  renderPhotos([
    foldersMock([]),
    { request: { query: CREATE_PHOTO_FOLDER, variables: { name: 'www.shop.test' } }, result: { errors: [{ message: "Folder names can't include emails, phone numbers, addresses or links." } as any] } },
  ]);
  userEvent.click(screen.getByRole('button', { name: 'New folder' }));
  userEvent.type(await screen.findByLabelText('New folder name'), 'www.shop.test');
  userEvent.click(screen.getByRole('button', { name: 'Create folder' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Folder names can't include emails, phone numbers, addresses or links.");
  expect(screen.getByLabelText('New folder name')).toHaveValue('www.shop.test');
});

it('moves a photo into a folder at once', async () => {
  renderPhotos([foldersMock(), moveMock(['p2'], 'f1')]);
  const menu = await screen.findByRole('combobox', { name: 'Folder for your photo of Mana Vault' });
  await waitFor(() => expect(within(menu).getAllByRole('option')).toHaveLength(2));
  userEvent.selectOptions(menu, 'f1');
  await waitFor(() => expect(chips()).toEqual(['All photos · 3', 'Alters · 2', 'Not in a folder · 1', 'New folder']));
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
});

it('reloads from the server when a move fails', async () => {
  const { reload } = renderPhotos([foldersMock(), moveMock(['p1'], null, new Error('Network down'))]);
  const menu = await screen.findByRole('combobox', { name: 'Folder for your photo of Sol Ring' });
  await waitFor(() => expect(menu).toHaveValue('f1'));
  userEvent.selectOptions(menu, '');
  expect(await screen.findByRole('alert')).toHaveTextContent('Network down');
  expect(reload).toHaveBeenCalledTimes(1);
});

it('renames a folder', async () => {
  renderPhotos([
    foldersMock(),
    { request: { query: RENAME_PHOTO_FOLDER, variables: { id: 'f1', name: 'Kaja alters' } }, result: { data: { renamePhotoFolder: { id: 'f1', name: 'Kaja alters' } } } },
    foldersMock([{ id: 'f1', name: 'Kaja alters' }]),
  ]);
  userEvent.click(await screen.findByRole('button', { name: /^Alters/ }));
  userEvent.click(await screen.findByRole('button', { name: 'Rename folder' }));
  const field = await screen.findByLabelText('Folder name');
  expect(field).toHaveValue('Alters');
  userEvent.clear(field);
  userEvent.type(field, 'Kaja alters');
  userEvent.click(screen.getByRole('button', { name: 'Save name' }));
  expect(await screen.findByRole('button', { name: /^Kaja alters/ })).toHaveAttribute('aria-pressed', 'true');
  await waitFor(() => expect(screen.queryByLabelText('Folder name')).not.toBeInTheDocument());
});

it('deletes a folder after asking, keeping its photos', async () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  renderPhotos([
    foldersMock(),
    { request: { query: DELETE_PHOTO_FOLDER, variables: { id: 'f1' } }, result: { data: { deletePhotoFolder: { success: true, message: null } } } },
    foldersMock([]),
  ]);
  userEvent.click(await screen.findByRole('button', { name: /^Alters/ }));
  userEvent.click(await screen.findByRole('button', { name: 'Delete folder' }));
  expect(confirm).toHaveBeenCalledWith('Delete the folder "Alters"? The photo in it will stay in your collection, outside any folder.');
  await waitFor(() => expect(chips()).toEqual(['All photos · 3', 'New folder']));
  expect(names()).toEqual(['Sol Ring', 'Mana Vault', 'Time Walk']);
});

it('switches to compact tiles and remembers it', async () => {
  renderPhotos([foldersMock([])]);
  expect(screen.getByRole('radio', { name: 'Large' })).toHaveAttribute('aria-checked', 'true');
  const tile = () => within(screen.getByRole('list', { name: 'Your photos' })).getAllByRole('listitem')[1];
  expect(tile()).toHaveTextContent('Altered card');

  userEvent.click(screen.getByRole('radio', { name: 'Compact' }));
  await waitFor(() => expect(tile()).not.toHaveTextContent('Altered card'));
  expect(within(tile()).getByRole('link', { name: 'Edit your photo of Mana Vault' })).toBeInTheDocument();
  expect(localStorage.getItem('mtgac-photo-size')).toBe('compact');
});
