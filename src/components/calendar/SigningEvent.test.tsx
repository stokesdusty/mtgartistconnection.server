import { screen } from '@testing-library/react';
import SigningEvent from './SigningEvent';
import { renderWithProviders } from '../../test-utils';
import { GET_ARTISTSBYEVENTID } from '../graphql/queries';

const event = { id: 'e1', name: 'Spring Con', city: 'Portland, OR', startDate: '2099-03-10T12:00:00', endDate: '2099-03-12T12:00:00', url: null };
const mocks = [
  { request: { query: GET_ARTISTSBYEVENTID, variables: { eventId: 'e1' } }, result: { data: { mapArtistToEventByEventId: [] } } },
];

const renderRow = (attending: boolean, goingCount: number) =>
  renderWithProviders(
    <ul><SigningEvent props={event} attending={attending} goingCount={goingCount} /></ul>,
    { mocks },
  );

describe('SigningEvent going chip', () => {
  it.each([
    [true, 1, "You're going"],
    [true, 2, 'You and 1 other are going'],
    [true, 5, 'You and 4 others are going'],
    [false, 1, '1 user is going'],
    [false, 12, '12 users are going'],
  ])('attending=%s, count=%i shows "%s"', async (attending, count, label) => {
    renderRow(attending, count);
    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it('shows no chip when nobody is going', async () => {
    renderRow(false, 0);
    await screen.findByText('Spring Con');
    expect(screen.queryByText(/going/)).not.toBeInTheDocument();
  });
});
