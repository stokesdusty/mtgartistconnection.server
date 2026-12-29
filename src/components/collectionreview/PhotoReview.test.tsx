import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import PhotoReview from './PhotoReview';
import { renderWithProviders } from '../../test-utils';
import { GET_ARTISTS_FOR_MATCHING, GET_COLLECTION_REPORTS, GET_PENDING_COLLECTION_PHOTOS } from '../graphql/queries';
import { REVIEW_COLLECTION_PHOTO } from '../graphql/mutations';
import { PendingPhoto } from '../../utils/photoReview';

// /reviewphotos: the admin queue for collection photos.

const admin = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'a1', email: 'admin@test.local', name: 'Admin', role: 'admin' } } };
const member = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'u1', email: 'me@test.local', name: 'Me', role: 'user' } } };
const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };

const photo = (id: string, extra: Partial<PendingPhoto> = {}): PendingPhoto => ({
  id, version: 1, kind: 'signed', scryfallId: null, cardName: `Card ${id}`, artistName: 'Rebecca Guay', artistIds: ['ar1'],
  set: 'leg', collectorNumber: '165', creditName: '', signedAt: 'MagicCon Chicago', note: 'Silver sharpie',
  isPublic: true, status: 'pending', rejectionReason: null, imageUrl: `https://private.test/${id}.jpg?sig=1`,
  width: 1400, height: 1000, createdAt: '2026-12-20T00:00:00.000Z', submitterUsername: 'quiet_owl', submitterApprovedCount: 2, folderId: null,
  ...extra,
});
const QUEUE = [
  photo('p1', { cardName: 'Sol Ring' }),
  photo('p2', { cardName: "Gaea's Liege", kind: 'altered', creditName: 'Alter Ego', signedAt: '', submitterUsername: 'loud_owl', submitterApprovedCount: 0 }),
  photo('p3', { cardName: 'Mana Vault' }),
];

const queueMock = (photos: PendingPhoto[] = QUEUE): MockedResponse => ({
  request: { query: GET_PENDING_COLLECTION_PHOTOS, variables: { limit: 200 } },
  result: { data: { pendingCollectionPhotos: photos } },
});
const artistsMock: MockedResponse = {
  request: { query: GET_ARTISTS_FOR_MATCHING },
  result: { data: { artistNames: [{ id: 'ar1', name: 'Rebecca Guay', scryfall_name: null, alternate_names: null }] } },
};
const reviewMock = (
  id: string, version: number, status: string, rejectionReason: string | null,
  outcome: { success: boolean; message: string | null } = { success: true, message: null },
): MockedResponse => ({
  request: { query: REVIEW_COLLECTION_PHOTO, variables: { id, version, status, rejectionReason } },
  result: { data: { reviewCollectionPhoto: outcome } },
});

// Admins also load open reports, under the queue (CollectionReports.test.tsx covers them).
const noReportsMock: MockedResponse = { request: { query: GET_COLLECTION_REPORTS }, result: { data: { collectionReports: [] } } };

const renderPage = (mocks: MockedResponse[], preloadedState: Record<string, unknown> = admin) =>
  renderWithProviders(<PhotoReview />, {
    mocks: preloadedState === admin ? [...mocks, noReportsMock] : mocks,
    route: '/reviewphotos', path: '/reviewphotos', preloadedState,
  });

const shown = () => screen.getByRole('article');

describe('access', () => {
  it.each([['members', member], ['signed-out visitors', signedOut]])("can't be opened by %s", async (_who, state) => {
    // No mocks: asking for the queue would fail the test with a missing-mock error.
    renderPage([], state);
    expect(screen.getByRole('alert')).toHaveTextContent('This page is only for admins.');
    expect(screen.queryByText('Loading photos…')).not.toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
});

describe('the queue', () => {
  it('shows the oldest photo first with everything needed to judge it', async () => {
    renderPage([queueMock(), artistsMock]);
    expect(screen.getByRole('status')).toHaveTextContent('Loading photos…');

    expect(await screen.findByRole('heading', { name: 'Sol Ring', level: 2 })).toBeInTheDocument();
    expect(screen.getByText(/Photo/)).toHaveTextContent('Photo 1 of 3 waiting · oldest first');
    expect(within(shown()).getByAltText('Signed card: Sol Ring')).toHaveAttribute('src', 'https://private.test/p1.jpg?sig=1');
    const facts = within(shown());
    expect(facts.getByText('Signed card')).toBeInTheDocument();
    expect(facts.getByText('LEG #165')).toBeInTheDocument();
    expect(facts.getAllByText('Rebecca Guay')).toHaveLength(2);   // Scryfall's credit and the linked page
    expect(facts.getByText('MagicCon Chicago')).toBeInTheDocument();
    expect(facts.getByText('Silver sharpie')).toBeInTheDocument();
    expect(facts.getByText('@quiet_owl')).toBeInTheDocument();
    expect(facts.getByText('2 photos')).toBeInTheDocument();
  });

  it('labels the credit by kind', async () => {
    renderPage([queueMock(), artistsMock]);
    userEvent.click(await screen.findByRole('button', { name: /Next/ }));
    expect(await screen.findByRole('heading', { name: "Gaea's Liege" })).toBeInTheDocument();
    expect(screen.getByText('Altered by')).toBeInTheDocument();
    expect(screen.getByText('Alter Ego')).toBeInTheDocument();
    expect(screen.getByText('@loud_owl')).toBeInTheDocument();
    expect(screen.getByText('0 photos')).toBeInTheDocument();
  });

  it('opens a full-size view', async () => {
    renderPage([queueMock(), artistsMock]);
    userEvent.click(await screen.findByRole('button', { name: 'View full size' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByAltText('Signed card: Sol Ring, full size')).toHaveAttribute('src', 'https://private.test/p1.jpg?sig=1');
    expect(within(dialog).getByText('Sol Ring · 1400×1000')).toBeInTheDocument();
    userEvent.click(within(dialog).getByRole('button', { name: 'Close full size view' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('says when nothing is waiting', async () => {
    renderPage([queueMock([]), artistsMock]);
    expect(await screen.findByText(/Nothing waiting for review/)).toBeInTheDocument();
  });

  it('shows an error and can try again', async () => {
    renderPage([{ ...queueMock(), error: new Error('Network down') }, queueMock(), artistsMock]);
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the photos waiting for review: Network down");
    userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Sol Ring' })).toBeInTheDocument();
  });
});

describe('deciding', () => {
  it('approves the version shown and moves to the next photo in the same place', async () => {
    renderPage([queueMock(), artistsMock, reviewMock('p2', 1, 'approved', null)]);
    userEvent.click(await screen.findByRole('button', { name: /Next/ }));
    await screen.findByRole('heading', { name: "Gaea's Liege" });

    userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('status')).toHaveTextContent("Approved Gaea's Liege.");
    const next = await screen.findByRole('heading', { name: 'Mana Vault' });
    await waitFor(() => expect(next).toHaveFocus());
    expect(screen.getByText(/Photo/)).toHaveTextContent('Photo 2 of 2 waiting');
  });

  it('needs a reason to decline, and offers common ones', async () => {
    const blurry = 'The photo is too blurry to see the card clearly. Try again in better light.';
    renderPage([queueMock(), artistsMock, reviewMock('p1', 1, 'rejected', blurry)]);
    userEvent.click(await screen.findByRole('button', { name: 'Decline' }));

    const reasons = await screen.findByRole('group', { name: 'Why are you declining it?' });
    for (const label of ['Not a card photo', 'Too blurry', 'Personal information visible', 'Not their own photo', 'Another reason']) {
      expect(within(reasons).getByRole('radio', { name: new RegExp(label) })).toBeInTheDocument();
    }
    userEvent.click(screen.getByRole('button', { name: 'Decline photo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a reason. The owner will see it.');

    userEvent.click(within(reasons).getByRole('radio', { name: /Too blurry/ }));
    userEvent.click(screen.getByRole('button', { name: 'Decline photo' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Declined Sol Ring.');
    expect(await screen.findByRole('heading', { name: "Gaea's Liege" })).toBeInTheDocument();
  });

  it('sends a custom reason', async () => {
    renderPage([queueMock(), artistsMock, reviewMock('p1', 1, 'rejected', 'Shows a store receipt.')]);
    userEvent.click(await screen.findByRole('button', { name: 'Decline' }));
    userEvent.click(await screen.findByRole('radio', { name: 'Another reason' }));
    userEvent.type(await screen.findByRole('textbox', { name: 'Your reason' }), '  Shows a  store receipt. ');
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Your reason' })).toHaveValue('  Shows a  store receipt. '));
    userEvent.click(screen.getByRole('button', { name: 'Decline photo' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Declined Sol Ring.');
  });

  it('reloads a photo that changed while it was shown, and explains', async () => {
    const changed = QUEUE.map((p) => (p.id === 'p1' ? { ...p, version: 2, note: 'Swapped in a new photo', imageUrl: 'https://private.test/p1.jpg?sig=2' } : p));
    renderPage([
      queueMock(), artistsMock,
      reviewMock('p1', 1, 'approved', null, { success: false, message: 'This photo changed. Reload and look again.' }),
      queueMock(changed),
      reviewMock('p1', 2, 'approved', null),
    ]);
    userEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Nothing was saved: the owner changed this photo of Sol Ring while you were looking at it.');
    expect(await screen.findByText('Swapped in a new photo')).toBeInTheDocument();
    expect(screen.getByAltText('Signed card: Sol Ring')).toHaveAttribute('src', 'https://private.test/p1.jpg?sig=2');
    expect(screen.getByText(/Photo/)).toHaveTextContent('Photo 1 of 3');

    // Approving now sends the new version.
    userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Approved Sol Ring.')).toBeInTheDocument();
  });

  it('explains when a photo stopped waiting, and moves on', async () => {
    renderPage([
      queueMock(), artistsMock,
      reviewMock('p1', 1, 'approved', null, { success: false, message: 'This photo changed. Reload and look again.' }),
      queueMock(QUEUE.slice(1)),
    ]);
    userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('status')).toHaveTextContent("Nothing was saved: Sol Ring isn't waiting for review any more.");
    expect(await screen.findByRole('heading', { name: "Gaea's Liege" })).toBeInTheDocument();
    expect(screen.getByText(/Photo/)).toHaveTextContent('Photo 1 of 2');
  });

  it('keeps the photo when publishing fails', async () => {
    const failed = "Couldn't publish the photo, so it's still waiting for review. Try again.";
    renderPage([queueMock(), artistsMock, reviewMock('p1', 1, 'approved', null, { success: false, message: failed })]);
    userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(failed);
    expect(screen.getByRole('heading', { name: 'Sol Ring' })).toBeInTheDocument();
    expect(screen.getByText(/Photo/)).toHaveTextContent('Photo 1 of 3');
  });
});
