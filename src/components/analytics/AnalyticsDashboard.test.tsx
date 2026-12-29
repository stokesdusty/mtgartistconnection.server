import { screen, within } from '@testing-library/react';
import { MockedResponse } from '@apollo/client/testing';
import AnalyticsDashboard from './AnalyticsDashboard';
import { renderWithProviders } from '../../test-utils';
import { GET_ACTIVITY_STATS, GET_SOCIAL_STATS } from '../graphql/queries';

// The Social section of the admin analytics page. The other panels' queries aren't
// mocked here, so they show "No data".

const admin = { auth: { isLoggedIn: true, token: 't', refreshToken: 'r', user: { id: 'a1', email: 'admin@test.local', role: 'admin' } } };

const SOCIAL = [
    ['username_chosen', 4], ['attendee_name_shared', 3], ['photo_uploaded', 12], ['photo_approved', 7],
    ['photo_declined', 2], ['photo_taken_down', 0], ['collection_made_public', 5], ['collection_made_private', 1],
    ['collection_reported', 1], ['public_collection_view', 1500], ['total_usernames', 230],
    ['total_public_collections', 18], ['total_public_photos', 40], ['total_photos_waiting', 3], ['total_open_reports', 1],
].map(([key, count]) => ({ key, count }));

const mocks: MockedResponse[] = [
    { request: { query: GET_SOCIAL_STATS, variables: { range: '30d' } }, result: { data: { socialStats: SOCIAL } } },
    {
        request: { query: GET_ACTIVITY_STATS, variables: { range: '30d', type: 'photo_uploaded' } },
        result: { data: { activityStats: [{ key: 'signed', count: 9 }, { key: 'painted_ap', count: 3 }] } },
    },
];

const tile = (section: HTMLElement, label: string) => within(section).getByText(label).parentElement as HTMLElement;

it('shows what happened in the range and how things stand now', async () => {
    renderWithProviders(<AnalyticsDashboard />, { mocks, preloadedState: admin });
    const section = screen.getByRole('region', { name: 'Social' });

    expect(await within(section).findByText('1,500')).toBeInTheDocument();
    expect(tile(section, 'Public collection loads')).toHaveTextContent('1,500');
    expect(tile(section, 'Photos uploaded')).toHaveTextContent('12');
    expect(tile(section, 'Photos approved')).toHaveTextContent('7');
    expect(tile(section, 'Collections made public')).toHaveTextContent('5');
    expect(tile(section, 'Members with a username')).toHaveTextContent('230');
    expect(tile(section, 'Photos waiting for review')).toHaveTextContent('3');
    expect(tile(section, 'Open reports')).toHaveTextContent('1');
});

it('breaks photos down by type and lists review outcomes, leaving out zeros', async () => {
    renderWithProviders(<AnalyticsDashboard />, { mocks, preloadedState: admin });
    expect(await screen.findByText('Signed card')).toBeInTheDocument();
    expect(screen.getByText('Painted artist proof')).toBeInTheDocument();
    expect(await screen.findByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('Declined')).toBeInTheDocument();
    expect(screen.getByText('Collection turned off')).toBeInTheDocument();
    expect(screen.queryByText('Taken down after approval')).not.toBeInTheDocument();
});
