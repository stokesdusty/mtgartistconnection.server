import { screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import userEvent from '@testing-library/user-event';
import { InMemoryCache } from '@apollo/client';
import { MockedResponse } from '@apollo/client/testing';
import { GraphQLError } from 'graphql';
import { useLocation } from 'react-router-dom';
import EventDetail from './EventDetail';
import { renderWithProviders } from '../../test-utils';
import {
  GET_ARTISTSBYEVENTID,
  GET_ARTIST_NAMES,
  GET_CURRENT_USER,
  GET_EVENT_ATTENDEES,
  GET_EVENT_GOING_COUNT,
  GET_MY_EVENT_SHARING,
  GET_SIGNINGEVENTS,
} from '../graphql/queries';
import { SET_EVENT_ATTENDANCE, SET_EVENT_NAME_SHARING, SET_USERNAME } from '../graphql/mutations';

// The event page's Attendees tab: what signed-out visitors, signed-in people not going,
// and people going see, and showing or hiding your own name.

jest.mock('axios');
// The shop tab (passed on the way to Attendees with the arrow keys) asks Scryfall for cards.
beforeEach(() => (axios.get as jest.Mock).mockResolvedValue({ data: { data: [] } }));

const event = {
  id: 'e1', name: 'IX Art Show', city: 'Reading, PA',
  startDate: '2099-10-21T12:00:00', endDate: '2099-10-24T12:00:00', url: null,
};
const pastEvent = { ...event, startDate: '2001-10-21T12:00:00', endDate: '2001-10-24T12:00:00' };

const eventMock = (e = event): MockedResponse => ({ request: { query: GET_SIGNINGEVENTS }, result: { data: { signingEvent: [e] } } });
const artistsMock = (names = ['Rebecca Guay', 'Seb McKinnon']): MockedResponse => ({
  request: { query: GET_ARTISTSBYEVENTID, variables: { eventId: 'e1' } },
  result: { data: { mapArtistToEventByEventId: names.map((artistName) => ({ artistName })) } },
});
const namesMock: MockedResponse = {
  request: { query: GET_ARTIST_NAMES },
  result: { data: { artistNames: [{ name: 'Rebecca Guay', filename: null }, { name: 'Seb McKinnon', filename: null }] } },
};
const countMock = (count = 7): MockedResponse => ({
  request: { query: GET_EVENT_GOING_COUNT, variables: { eventId: 'e1' } },
  result: { data: { eventGoingCount: count } },
});
const pageMocks = (e = event) => [eventMock(e), artistsMock(), namesMock, countMock()];

const user = { id: 'u1', email: 'me@test.local', name: 'Real Name', role: 'user' };
const signedIn = { auth: { isLoggedIn: true, token: 'token', refreshToken: 'refresh', user } };
const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };

const currentUserMock = (attendingEvents: string[] = ['e1']): MockedResponse => ({
  request: { query: GET_CURRENT_USER },
  result: {
    data: {
      me: {
        ...user,
        emailPreferences: { siteUpdates: false, artistUpdates: false, localSigningEvents: false, newArtistNotifications: false, allArtistUpdates: false, collectionActivity: false },
        followedArtists: [], monitoredStates: [], attendingEvents, discordName: '', username: null, usernameChangeableAt: null, shareNameWhenGoing: true,
      },
    },
  },
});
const sharingMock = (username: string | null, sharedEvents: string[] = []): MockedResponse => ({
  request: { query: GET_MY_EVENT_SHARING },
  result: { data: { me: { id: 'u1', username, sharedEvents } } },
});

interface Row { username: string; isMe?: boolean; publicPhotoCount?: number | null }
const attendeesMock = (total: number, rows: Row[]): MockedResponse => ({
  request: { query: GET_EVENT_ATTENDEES, variables: { eventId: 'e1' } },
  result: {
    data: {
      eventAttendees: {
        total,
        sharedCount: rows.length,
        attendees: rows.map((r) => ({ username: r.username, isMe: r.isMe ?? false, publicPhotoCount: r.publicPhotoCount ?? null })),
      },
    },
  },
});
const sharingChangeMock = (sharing: boolean): MockedResponse => ({
  request: { query: SET_EVENT_NAME_SHARING, variables: { eventId: 'e1', sharing } },
  result: { data: { setEventNameSharing: { id: 'u1', sharedEvents: sharing ? ['e1'] : [] } } },
});

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

// Mocks run without __typename, so key the cache by id: mutation results then update `me`.
const newCache = () => new InMemoryCache({ addTypename: false, dataIdFromObject: (o: any) => (o.id ? String(o.id) : undefined) });

interface RenderTabOptions { route?: string; state?: Record<string, unknown>; cache?: InMemoryCache }
function renderTab(mocks: MockedResponse[], { route = '/calendar/e1?tab=attendees', state = signedIn, cache = newCache() }: RenderTabOptions = {}) {
  renderWithProviders(<EventDetail />, {
    route, path: '/calendar/:eventId', mocks, preloadedState: state, cache,
    extraRoutes: [{ path: '/auth', element: <LocationDisplay /> }],
  });
  return cache;
}

const tab = () => screen.findByRole('region', { name: "Who's going" });
const sharePanel = () => screen.findByRole('complementary', { name: "Let others know you'll be there?" });

describe('Attendees tab', () => {
  it('sits beside the artists with the going count, and opens from a link', async () => {
    renderTab(pageMocks(), { route: '/calendar/e1', state: signedOut });

    const attendees = await screen.findByRole('radio', { name: 'Attendees · 7' });
    expect(screen.getByRole('radio', { name: 'Artists · 2' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(attendees);
    expect(attendees).toHaveAttribute('aria-checked', 'true');
    expect(await tab()).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Artists attending' })).not.toBeInTheDocument();
  });

  it('opens straight to the tab from a ?tab=attendees link', async () => {
    renderTab(pageMocks(), { state: signedOut });
    expect(await tab()).toBeInTheDocument();
    expect(await screen.findByRole('radio', { name: 'Attendees · 7' })).toHaveAttribute('aria-checked', 'true');
  });

  it('is there before any artists are confirmed', async () => {
    renderTab([eventMock(), artistsMock([]), namesMock, countMock()], { route: '/calendar/e1', state: signedOut });

    expect(await screen.findByText('No artists confirmed yet')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Artists · 0' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Bring cards to sign' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('radio', { name: 'Attendees · 7' }));
    expect(await tab()).toBeInTheDocument();
  });

  it('is left out for past events, even from a link', async () => {
    renderTab(pageMocks(pastEvent), { state: signedOut });

    expect(await screen.findByRole('region', { name: 'Artists attending' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Attendees/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: "Who's going" })).not.toBeInTheDocument();
  });

  it('can be reached with the keyboard', async () => {
    renderTab(pageMocks(), { route: '/calendar/e1', state: signedOut });

    const artists = await screen.findByRole('radio', { name: 'Artists · 2' });
    const attendees = await screen.findByRole('radio', { name: 'Attendees · 7' });
    artists.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(attendees).toHaveFocus();
    expect(attendees).toHaveAttribute('aria-checked', 'true');
    expect(await tab()).toBeInTheDocument();
  });
});

describe('Attendees tab: not going', () => {
  it('shows signed-out visitors the count and sends them to sign in and back', async () => {
    renderTab(pageMocks(), { state: signedOut });

    const section = await tab();
    expect(await within(section).findByText('7 people going')).toBeInTheDocument();
    expect(within(section).getByText(/Names are only shown to signed-in people who have marked that they're going/)).toBeInTheDocument();
    expect(within(section).getByText(/asked to sign in first/)).toBeInTheDocument();
    await userEvent.click(within(section).getByRole('button', { name: "I'm going" }));
    expect(await screen.findByTestId('location')).toHaveTextContent('/auth?redirect=%2Fcalendar%2Fe1%3Ftab%3Dattendees');
  });

  it('shows signed-in people the count without asking for names', async () => {
    // No GET_EVENT_ATTENDEES mock: asking for names here would fail the test.
    renderTab([...pageMocks(), currentUserMock([])]);

    const section = await tab();
    expect(await within(section).findByText('7 people going')).toBeInTheDocument();
    expect(within(section).queryByRole('list')).not.toBeInTheDocument();
    expect(within(section).queryByText(/asked to sign in/)).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('shows who is going once they mark themselves going', async () => {
    renderTab([
      ...pageMocks(),
      currentUserMock([]),
      { request: { query: SET_EVENT_ATTENDANCE, variables: { eventId: 'e1', attending: true } }, result: { data: { setEventAttendance: { id: 'u1', attendingEvents: ['e1'], sharedEvents: [] } } } },
      countMock(8),
      attendeesMock(8, [{ username: 'gamma_ray' }]),
      sharingMock('me_user'),
    ]);

    const section = await tab();
    await userEvent.click(await within(section).findByRole('button', { name: "I'm going" }));
    expect(await within(section).findByText('gamma_ray')).toBeInTheDocument();
    expect(within(section).getByText('8 people going')).toBeInTheDocument();
  });
});

describe('Attendees tab: going', () => {
  it('lists the people showing their name, then how many are hidden', async () => {
    renderTab([...pageMocks(), currentUserMock(), attendeesMock(4, [{ username: 'gamma_ray' }, { username: 'quiet_owl' }]), sharingMock('me_user')]);

    const section = await tab();
    const list = await within(section).findByRole('list', { name: 'People showing their name' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['ggamma_ray', 'qquiet_owl']);
    expect(within(section).getByText('4 people going')).toBeInTheDocument();
    expect(within(section).getByText(/2 people are going with their name hidden, including you\./)).toBeInTheDocument();
    // The account's real name and email are never shown.
    expect(section).not.toHaveTextContent('Real Name');
    expect(section).not.toHaveTextContent('me@test.local');
  });

  it('says so when no one is showing their name', async () => {
    renderTab([...pageMocks(), currentUserMock(), attendeesMock(1, []), sharingMock('me_user')]);

    const section = await tab();
    expect(await within(section).findByText('No one is showing their name yet.')).toBeInTheDocument();
    expect(within(section).getByText(/1 person is going with their name hidden, including you\./)).toBeInTheDocument();
  });

  it('links to a collection only when there is a public photo count', async () => {
    renderTab([
      ...pageMocks(), currentUserMock(), sharingMock('me_user'),
      attendeesMock(2, [{ username: 'gamma_ray', publicPhotoCount: 3 }, { username: 'quiet_owl', publicPhotoCount: null }]),
    ]);

    const section = await tab();
    const link = await within(section).findByRole('link', { name: "gamma_ray's collection, 3 photos" });
    expect(link).toHaveAttribute('href', '/u/gamma_ray');
    expect(within(section).getAllByRole('link')).toHaveLength(1);
  });

  it('keeps other people\'s names out of the Apollo cache', async () => {
    const cache = renderTab([...pageMocks(), currentUserMock(), attendeesMock(2, [{ username: 'gamma_ray' }]), sharingMock('me_user')]);

    expect(await within(await tab()).findByText('gamma_ray')).toBeInTheDocument();
    expect(JSON.stringify(cache.extract())).not.toContain('gamma_ray');
  });

  it('offers to try again when the list fails to load', async () => {
    renderTab([
      ...pageMocks(), currentUserMock(), sharingMock('me_user'),
      { request: { query: GET_EVENT_ATTENDEES, variables: { eventId: 'e1' } }, error: new Error('Network down') },
      attendeesMock(2, [{ username: 'gamma_ray' }]),
    ]);

    const section = await tab();
    expect(await within(section).findByText("Couldn't load who's going.")).toBeInTheDocument();
    await userEvent.click(within(section).getByRole('button', { name: 'Try again' }));
    expect(await within(section).findByText('gamma_ray')).toBeInTheDocument();
  });
});

describe('Attendees tab: showing your name', () => {
  it('asks for a username first when there is none, then shows it', async () => {
    renderTab([
      ...pageMocks(), currentUserMock(), sharingMock(null),
      attendeesMock(3, [{ username: 'gamma_ray' }]),
      { request: { query: SET_USERNAME, variables: { username: 'New_Name' } }, result: { data: { setUsername: { id: 'u1', username: 'new_name', usernameChangeableAt: null } } } },
      sharingChangeMock(true),
      attendeesMock(3, [{ username: 'gamma_ray' }, { username: 'new_name', isMe: true }]),
    ]);

    const panel = await sharePanel();
    const field = await within(panel).findByLabelText('Username');
    await userEvent.click(within(panel).getByRole('button', { name: 'Show my name for this event' }));
    expect(field).toHaveAccessibleDescription(/3-24 characters/);

    await userEvent.type(field, 'New_Name');
    await userEvent.click(within(panel).getByRole('button', { name: 'Show my name for this event' }));

    expect(await within(panel).findByRole('button', { name: 'Hide my name' })).toBeInTheDocument();
    expect(panel).toHaveTextContent("You're showing your username, new_name.");
    const section = await tab();
    expect(await within(section).findByText('You')).toBeInTheDocument();
    expect(within(section).getByText('1 person is going with their name hidden.')).toBeInTheDocument();
  });

  it('shows the error when the username is taken', async () => {
    renderTab([
      ...pageMocks(), currentUserMock(), sharingMock(null), attendeesMock(1, []),
      { request: { query: SET_USERNAME, variables: { username: 'quiet_owl' } }, result: { errors: [new GraphQLError('That username is taken.')] } },
    ]);

    const panel = await sharePanel();
    await userEvent.type(await within(panel).findByLabelText('Username'), 'quiet_owl');
    await userEvent.click(within(panel).getByRole('button', { name: 'Show my name for this event' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('That username is taken.');
    expect(within(panel).getByRole('button', { name: 'Show my name for this event' })).toBeInTheDocument();
  });

  it('shows an existing username with one button', async () => {
    renderTab([
      ...pageMocks(), currentUserMock(), sharingMock('me_user'), attendeesMock(2, []),
      sharingChangeMock(true),
      attendeesMock(2, [{ username: 'me_user', isMe: true }]),
    ]);

    const panel = await sharePanel();
    expect(await within(panel).findByText('me_user')).toBeInTheDocument();
    expect(within(panel).queryByLabelText('Username')).not.toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: 'Show my name for this event' }));
    expect(await within(panel).findByRole('button', { name: 'Hide my name' })).toBeInTheDocument();
  });

  it('says who can see your name, and hides it again', async () => {
    renderTab([
      ...pageMocks(), currentUserMock(), sharingMock('me_user', ['e1']),
      attendeesMock(3, [{ username: 'me_user', isMe: true }]),
      sharingChangeMock(false),
      attendeesMock(3, []),
    ]);

    const panel = await sharePanel();
    await waitFor(() => expect(panel).toHaveTextContent(
      "Only signed-in people who've marked they're going to this event can see it (2 other people right now).",
    ));
    expect(panel).toHaveTextContent("It's hidden from everyone once the event ends.");

    await userEvent.click(within(panel).getByRole('button', { name: 'Hide my name' }));
    expect(await within(panel).findByRole('button', { name: 'Show my name for this event' })).toBeInTheDocument();
    expect(await within(await tab()).findByText('No one is showing their name yet.')).toBeInTheDocument();
  });

  it('offers nothing to change if your own settings fail to load', async () => {
    renderTab([
      ...pageMocks(), currentUserMock(), attendeesMock(1, []),
      { request: { query: GET_MY_EVENT_SHARING }, error: new Error('Network down') },
    ]);

    const panel = await sharePanel();
    expect(await within(panel).findByRole('alert')).toHaveTextContent("Couldn't load your sharing settings.");
    expect(within(panel).queryByLabelText('Username')).not.toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: /Show my name/ })).not.toBeInTheDocument();
  });
});
