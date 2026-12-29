import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import CollectionReports, { CollectionReport } from './CollectionReports';
import { renderWithProviders } from '../../test-utils';
import { GET_COLLECTION_REPORTS } from '../graphql/queries';
import { RESOLVE_COLLECTION_REPORT, REVIEW_COLLECTION_PHOTO } from '../graphql/mutations';

// Open reports on /reviewphotos (SOCIAL_FEATURES.md, Part 3). PhotoReview.test.tsx checks
// that only admins get the page at all.

const admin = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'a1', email: 'admin@test.local', name: 'Admin', role: 'admin' } } };

const report = (id: string, extra: Partial<CollectionReport> = {}): CollectionReport => ({
  id, username: 'alice_cards', photoId: 'ph1', reason: 'This is not their photo.', reporterUsername: 'bob_cards',
  createdAt: '2026-12-20T00:00:00.000Z',
  photo: { id: 'ph1', version: 2, kind: 'signed', cardName: 'Sol Ring', status: 'approved', imageUrl: 'https://private.test/ph1.jpg' },
  ...extra,
});
const PAGE_REPORT = report('r2', { photoId: null, photo: null, reason: 'The bio is spam.', reporterUsername: null });

const reportsMock = (reports: CollectionReport[]): MockedResponse => ({
  request: { query: GET_COLLECTION_REPORTS },
  result: { data: { collectionReports: reports } },
});
const resolveMock = (id: string, outcome = { success: true, message: null as string | null }): MockedResponse => ({
  request: { query: RESOLVE_COLLECTION_REPORT, variables: { id } },
  result: { data: { resolveCollectionReport: outcome } },
});
const takeDownMock = (reason: string, outcome = { success: true, message: null as string | null }): MockedResponse => ({
  request: { query: REVIEW_COLLECTION_PHOTO, variables: { id: 'ph1', version: 2, status: 'rejected', rejectionReason: reason } },
  result: { data: { reviewCollectionPhoto: outcome } },
});

const renderReports = (mocks: MockedResponse[]) => renderWithProviders(<CollectionReports />, { mocks, preloadedState: admin });
const BLURRY = 'The photo is too blurry to see the card clearly. Try again in better light.';
const NOT_OWN = "This doesn't look like your own photo of your card.";

it('lists photo and page reports with what the admin needs', async () => {
  renderReports([reportsMock([report('r1'), PAGE_REPORT])]);
  expect(await screen.findByRole('heading', { name: 'Open reports (2)' })).toBeInTheDocument();
  const [photoReport, pageReport] = screen.getAllByRole('article');
  expect(within(photoReport).getByRole('heading', { name: 'Photo: Sol Ring' })).toBeInTheDocument();
  expect(photoReport).toHaveTextContent('This is not their photo.');
  expect(photoReport).toHaveTextContent('@bob_cards');
  expect(photoReport).toHaveTextContent('Public');
  expect(within(photoReport).getByRole('link', { name: '@alice_cards' })).toHaveAttribute('href', '/u/alice_cards');
  expect(within(photoReport).getByRole('img', { name: 'Signed card: Sol Ring' })).toBeInTheDocument();

  expect(within(pageReport).getByRole('heading', { name: "@alice_cards's whole page" })).toBeInTheDocument();
  expect(pageReport).toHaveTextContent('A member without a username');
  // A page can only be resolved here.
  expect(within(pageReport).queryByRole('button', { name: /Take photo down/ })).not.toBeInTheDocument();
});

it('takes a photo down with a reason the owner sees, and resolves every report about it', async () => {
  renderReports([
    reportsMock([report('r1'), report('r3', { reason: 'Someone else took this.' }), PAGE_REPORT]),
    takeDownMock(NOT_OWN), resolveMock('r1'), resolveMock('r3'),
  ]);
  const [first] = await screen.findAllByRole('article');
  userEvent.click(within(first).getByRole('button', { name: 'Take photo down…' }));
  userEvent.click(await within(first).findByRole('button', { name: 'Take photo down' }));
  expect(await within(first).findByRole('alert')).toHaveTextContent('Choose a reason. The owner will see it.');

  userEvent.click(within(first).getByRole('radio', { name: /Not their own photo/ }));
  userEvent.click(within(first).getByRole('button', { name: 'Take photo down' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Took down the photo of Sol Ring and resolved its 2 reports.');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  // Focus moves on to the next report rather than getting lost.
  await waitFor(() => expect(screen.getByRole('heading', { name: "@alice_cards's whole page" })).toHaveFocus());
});

it('resolves a report without changing anything, ending on the heading when none are left', async () => {
  renderReports([reportsMock([PAGE_REPORT]), resolveMock('r2')]);
  userEvent.click(await screen.findByRole('button', { name: 'Resolve report' }));
  expect(await screen.findByRole('status')).toHaveTextContent("Resolved the report about @alice_cards's page.");
  expect(screen.getByText('No open reports.')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Open reports (0)' })).toHaveFocus());
});

it('reloads and explains when the photo changed in the meantime', async () => {
  renderReports([
    reportsMock([report('r1')]),
    takeDownMock(BLURRY, { success: false, message: 'This photo changed. Reload and look again.' }),
    reportsMock([report('r1', { photo: { ...report('r1').photo!, version: 3, status: 'pending' } })]),
  ]);
  userEvent.click(await screen.findByRole('button', { name: 'Take photo down…' }));
  userEvent.click(await screen.findByRole('radio', { name: /Too blurry/ }));
  userEvent.click(screen.getByRole('button', { name: 'Take photo down' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Nothing was taken down: the photo of Sol Ring changed or was deleted.');
  // It's no longer public, so there's nothing to take down.
  await waitFor(() => expect(screen.getByText('Waiting for approval')).toBeInTheDocument());
  expect(screen.queryByRole('button', { name: /Take photo down/ })).not.toBeInTheDocument();
});

it('says when reports are empty', async () => {
  renderReports([reportsMock([])]);
  expect(await screen.findByText('No open reports.')).toBeInTheDocument();
});
