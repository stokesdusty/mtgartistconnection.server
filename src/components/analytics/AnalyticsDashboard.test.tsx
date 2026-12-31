import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import AnalyticsDashboard from './AnalyticsDashboard';
import { renderWithProviders } from '../../test-utils';
import { GET_ACTIVITY_STATS, GET_EMAIL_STATS, GET_SOCIAL_STATS } from '../graphql/queries';

// The admin analytics page: its tabs, and the Collections, Likes & comments and Email numbers.
// Only the open tab's queries run; ones not mocked here show "No data".

const admin = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'a1', email: 'admin@test.local', role: 'admin' } } };

const SOCIAL = [
    ['username_chosen', 4], ['attendee_name_shared', 3], ['photo_uploaded', 12], ['photo_approved', 7],
    ['photo_declined', 2], ['photo_taken_down', 0], ['collection_made_public', 5], ['collection_made_private', 1],
    ['collection_reported', 1], ['public_collection_view', 1500], ['total_usernames', 230],
    ['total_public_collections', 18], ['total_public_photos', 40], ['total_photos_waiting', 3], ['total_open_reports', 1],
    ['like_page', 6], ['like_photo', 14], ['comment_page', 2], ['comment_photo', 5],
    ['comment_removed_author', 1], ['comment_removed_owner', 0], ['comment_removed_admin', 2],
    ['notifications_read', 9], ['total_likes', 120], ['total_comments', 33],
    ['collections_directory_view', 80], ['photo_folder_created', 4], ['photos_reordered', 0],
].map(([key, count]) => ({ key, count }));

const EMAIL = [
    ['daily_email_sent', 310], ['section:artists', 200], ['section:activity', 40], ['section:events', 90],
    ['unsubscribed:all_updates', 3], ['unsubscribed:local_events', 2],
    ['subscribers:collectionActivity', 55], ['subscribers:artistUpdates', 400], ['subscribers:allArtistUpdates', 12],
    ['subscribers:localSigningEvents', 150], ['subscribers:newArtistNotifications', 70],
].map(([key, count]) => ({ key, count }));

const mocks: MockedResponse[] = [
    { request: { query: GET_EMAIL_STATS, variables: { range: '30d' } }, result: { data: { emailStats: EMAIL } } },
    { request: { query: GET_SOCIAL_STATS, variables: { range: '30d' } }, result: { data: { socialStats: SOCIAL } } },
    {
        request: { query: GET_ACTIVITY_STATS, variables: { range: '30d', type: 'photo_uploaded' } },
        result: { data: { activityStats: [{ key: 'signed', count: 9 }, { key: 'painted_ap', count: 3 }] } },
    },
];

const open = (tab?: string) => renderWithProviders(<AnalyticsDashboard />, {
    mocks, preloadedState: admin, path: '/analytics', route: tab ? `/analytics?tab=${tab}` : '/analytics',
});
const tile = (label: string) => screen.getByRole('group', { name: label });

it('opens on the overview, and switches tabs from the tab bar', async () => {
    open();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('310')).toBeInTheDocument();
    expect(tile('Daily emails sent')).toHaveTextContent('310');
    expect(tile('Likes and comments')).toHaveTextContent('27');

    await userEvent.click(screen.getByRole('tab', { name: 'Email' }));
    expect(screen.getByRole('tab', { name: 'Email' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Email' })).toBeInTheDocument();
    expect(await screen.findByText('Everything in the daily email')).toBeInTheDocument();
});

it('moves between tabs with the arrow keys', async () => {
    open('email');
    screen.getByRole('tab', { name: 'Email' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveFocus();
});

it('shows collections in the range and how things stand now', async () => {
    open('collections');
    expect(await screen.findByText('1,500')).toBeInTheDocument();
    expect(tile('Public collection loads')).toHaveTextContent('1,500');
    expect(tile('Collections page loads')).toHaveTextContent('80');
    expect(tile('Photos uploaded')).toHaveTextContent('12');
    expect(tile('Members with a username')).toHaveTextContent('230');
    expect(tile('Photos waiting for review')).toHaveTextContent('3');
    expect(tile('Open reports')).toHaveTextContent('1');
});

it('breaks photos down by type and lists outcomes and tools, leaving out zeros', async () => {
    open('collections');
    expect(await screen.findByText('Signed card')).toBeInTheDocument();
    expect(screen.getByText('Artist proof')).toBeInTheDocument();
    expect(await screen.findByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('Collection turned off')).toBeInTheDocument();
    expect(screen.queryByText('Taken down after approval')).not.toBeInTheDocument();
    expect(screen.getByText('Photo folders made')).toBeInTheDocument();
    expect(screen.queryByText('Photo orders saved')).not.toBeInTheDocument();
});

it('adds up likes and comments, and breaks them down by kind', async () => {
    open('engagement');
    expect(await screen.findByText('120')).toBeInTheDocument();
    expect(tile('Likes')).toHaveTextContent('20');
    expect(tile('Comments')).toHaveTextContent('7');
    expect(tile('Comments removed')).toHaveTextContent('3');
    expect(tile('Notification visits')).toHaveTextContent('9');
    expect(tile('Comments now')).toHaveTextContent('33');
    expect(screen.getByText('Removed by an admin')).toBeInTheDocument();
    expect(screen.queryByText('Removed by the collection owner')).not.toBeInTheDocument();
});

it('shows daily emails, sections, unsubscribes and who has each email on', async () => {
    open('email');
    expect(await screen.findByText('310')).toBeInTheDocument();
    expect(tile('Unsubscribes')).toHaveTextContent('5');
    expect(tile('Local events')).toHaveTextContent('150');
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Everything in the daily email')).toBeInTheDocument();
    expect(within(panel).getAllByText('Signing events')).toHaveLength(2);
});
