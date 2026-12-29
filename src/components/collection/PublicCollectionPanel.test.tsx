import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import PublicCollectionPanel from './PublicCollectionPanel';
import { renderWithProviders } from '../../test-utils';
import { GET_MY_COLLECTION_PROFILE } from '../graphql/queries';
import { SET_COLLECTION_PROFILE } from '../graphql/mutations';
import { CollectionPhoto } from '../../utils/collectionPhotos';

// The "Public collection" panel on Your collection (SOCIAL_FEATURES.md, Part 3).

const member = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'u1', email: 'me@test.local', name: 'Me', role: 'user' } } };

const profile = (extra: Record<string, unknown> = {}) => ({
  id: 'u1', username: 'alice_cards', bio: '', collectionPublic: false, checklistPublic: false, ...extra,
});
const profileMock = (extra: Record<string, unknown> = {}): MockedResponse => ({
  request: { query: GET_MY_COLLECTION_PROFILE },
  result: { data: { me: profile(extra) } },
});
const saveMock = (variables: { bio: string | null; isPublic: boolean; showChecklist?: boolean }, result: Record<string, unknown> | Error): MockedResponse => ({
  request: { query: SET_COLLECTION_PROFILE, variables: { showChecklist: false, ...variables } },
  ...(result instanceof Error ? { error: result } : { result: { data: { setCollectionProfile: profile(result) } } }),
});

const photo = (id: string, status: CollectionPhoto['status']): CollectionPhoto => ({
  id, version: 1, kind: 'signed', scryfallId: null, cardName: `Card ${id}`, artistName: null, artistIds: [], set: null,
  collectorNumber: null, creditName: null, signedAt: null, note: null, isPublic: status !== 'private', status,
  rejectionReason: null, imageUrl: `https://private.test/${id}.jpg`, width: 10, height: 14, createdAt: '2026-12-20T00:00:00.000Z', folderId: null,
});

const renderPanel = (mocks: MockedResponse[], photos: CollectionPhoto[] = []) =>
  renderWithProviders(<PublicCollectionPanel photos={photos} reloadPhotos={() => undefined} />, { mocks, preloadedState: member });

beforeEach(() => localStorage.clear());

describe('turning it on', () => {
  it('explains who can see it before the first time, then saves', async () => {
    renderPanel([profileMock(), saveMock({ bio: null, isPublic: true }, { collectionPublic: true })]);
    const toggle = await screen.findByRole('checkbox', { name: 'Public collection' });
    expect(toggle).not.toBeChecked();

    userEvent.click(toggle);
    const warning = await screen.findByRole('alertdialog', { name: 'Before you make it public' });
    expect(warning).toHaveTextContent('Anyone can see your page, including people without an account.');
    expect(warning).toHaveTextContent("Your approved photos also appear on the artists' pages");
    expect(within(warning).getByRole('button', { name: 'Make it public' })).toHaveFocus();

    userEvent.click(within(warning).getByRole('button', { name: 'Make it public' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Your collection is public.');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(localStorage.getItem('publicCollectionAcknowledged:u1')).toBe('1');
  });

  it('can be cancelled without saving', async () => {
    renderPanel([profileMock()]);
    userEvent.click(await screen.findByRole('checkbox', { name: 'Public collection' }));
    userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByRole('checkbox', { name: 'Public collection' })).not.toBeChecked();
  });

  it("doesn't warn again once it has been read", async () => {
    localStorage.setItem('publicCollectionAcknowledged:u1', '1');
    renderPanel([profileMock(), saveMock({ bio: null, isPublic: true }, { collectionPublic: true })]);
    userEvent.click(await screen.findByRole('checkbox', { name: 'Public collection' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent('Your collection is public.');
  });

  it('asks for a username first', async () => {
    renderPanel([profileMock({ username: null })]);
    expect(await screen.findByText(/Choose a username before making your collection public/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose a username' })).toHaveAttribute('href', '/settings');
    expect(screen.queryByRole('checkbox', { name: 'Public collection' })).not.toBeInTheDocument();
  });

  it('keeps the checklist setting it is not showing', async () => {
    localStorage.setItem('publicCollectionAcknowledged:u1', '1');
    renderPanel([profileMock({ checklistPublic: true }), saveMock({ bio: null, isPublic: true, showChecklist: true }, { collectionPublic: true, checklistPublic: true })]);
    userEvent.click(await screen.findByRole('checkbox', { name: 'Public collection' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Your collection is public.');
  });
});

describe('when it is on', () => {
  it('shows the link, and can be turned off', async () => {
    renderPanel([profileMock({ collectionPublic: true }), saveMock({ bio: null, isPublic: false }, { collectionPublic: false })]);
    expect(await screen.findByText(`${window.location.origin}/u/alice_cards`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View your page' })).toHaveAttribute('href', '/u/alice_cards');

    userEvent.click(screen.getByRole('checkbox', { name: 'Public collection' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Your collection is private again.');
  });
});

describe('the bio', () => {
  it('saves, and catches contact details first', async () => {
    renderPanel([profileMock({ bio: 'Old' }), saveMock({ bio: 'Mostly Tedin.', isPublic: false }, { bio: 'Mostly Tedin.' })]);
    const bio = await screen.findByLabelText('Bio');
    await waitFor(() => expect(bio).toHaveValue('Old'));
    userEvent.clear(bio);
    userEvent.type(bio, 'Mail me at me@example.com');
    userEvent.click(screen.getByRole('button', { name: 'Save bio' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Your bio can't include emails, phone numbers, addresses or links.");

    userEvent.clear(bio);
    userEvent.type(bio, 'Mostly Tedin.');
    userEvent.click(screen.getByRole('button', { name: 'Save bio' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Bio saved.');
  });

  it('shows what the server refused', async () => {
    renderPanel([profileMock(), saveMock({ bio: 'At 123 Main Street', isPublic: false }, new Error("Your bio can't include emails, phone numbers, addresses or links."))]);
    userEvent.type(await screen.findByLabelText('Bio'), 'At 123 Main Street');
    userEvent.click(screen.getByRole('button', { name: 'Save bio' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("can't include");
  });
});

describe('the preview', () => {
  it('shows approved photos only', async () => {
    renderPanel([profileMock()], [photo('a', 'approved'), photo('b', 'pending'), photo('c', 'private'), photo('d', 'approved')]);
    const strip = await screen.findByRole('list', { name: 'Your approved photos' });
    expect(within(strip).getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Signed card: Card a', 'Signed card: Card d']);
    expect(screen.getByText('2 approved photos.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('What visitors would see')).toBeInTheDocument());
  });
});
