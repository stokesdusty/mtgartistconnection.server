import { screen, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import Following from './Following';
import authReducer from '../../store/auth-slice';
import { GET_ARTIST_NAMES, GET_CURRENT_USER } from '../graphql/queries';
import { SET_ALL_ARTIST_UPDATES } from '../graphql/mutations';

const user = { id: 'u1', email: 'test@example.com', name: 'Test User', role: 'user' };

const loggedInState = {
  auth: { isLoggedIn: true, token: 'token', refreshToken: 'refresh', user },
};

// Typenames are kept (as in the app's cache) so the mutation result merges into the cached `me`
const prefs = {
  __typename: 'EmailPreferencesType',
  siteUpdates: false,
  artistUpdates: true,
  localSigningEvents: false,
  newArtistNotifications: false,
  allArtistUpdates: false,
  collectionActivity: false,
};

const meMock = (emailPreferences = prefs, followedArtists: string[] = ['Rebecca Guay']): MockedResponse => ({
  request: { query: GET_CURRENT_USER },
  result: {
    data: {
      me: {
        __typename: 'UserType',
        ...user,
        emailPreferences,
        followedArtists,
        monitoredStates: [],
        attendingEvents: [],
        discordName: '',
        username: null,
        usernameChangeableAt: null,
        shareNameWhenGoing: true,
      },
    },
  },
});

const artistNamesMock: MockedResponse = {
  request: { query: GET_ARTIST_NAMES },
  result: { data: { artistNames: [{ __typename: 'ArtistType', name: 'Rebecca Guay', filename: 'rg.jpg' }] } },
};

const setAllMock = (enabled: boolean): MockedResponse => ({
  request: { query: SET_ALL_ARTIST_UPDATES, variables: { enabled } },
  result: {
    data: {
      setAllArtistUpdates: { __typename: 'UserType', id: 'u1', emailPreferences: { ...prefs, allArtistUpdates: enabled } },
    },
  },
});

function renderFollowing(mocks: MockedResponse[]) {
  const store = configureStore({ reducer: { auth: authReducer }, preloadedState: loggedInState });
  return render(
    <Provider store={store}>
      <MockedProvider mocks={[artistNamesMock, ...mocks]}>
        <MemoryRouter>
          <Following />
        </MemoryRouter>
      </MockedProvider>
    </Provider>
  );
}

const followAllSwitch = () => screen.findByRole('checkbox', { name: 'Follow all artists' });

describe('Following: follow all artists', () => {
  it('shows the switch off and the followed count when not following all', async () => {
    renderFollowing([meMock()]);

    expect(await followAllSwitch()).not.toBeChecked();
    expect(screen.getByRole('heading', { name: 'Follow all artists' })).toBeInTheDocument();
    expect(screen.getByText(/1 artist ·/)).toBeInTheDocument();
    expect(screen.queryByText('Following all artists')).not.toBeInTheDocument();
  });

  it('makes it clear when the user is following all artists', async () => {
    renderFollowing([meMock({ ...prefs, allArtistUpdates: true })]);

    expect(await followAllSwitch()).toBeChecked();
    expect(screen.getByRole('heading', { name: "You're following all artists" })).toBeInTheDocument();
    expect(screen.getByText('Following all artists')).toBeInTheDocument();
    expect(screen.getByText(/All artists ·/)).toBeInTheDocument();
    expect(screen.getByText(/stay saved if you turn off following all artists/)).toBeInTheDocument();
  });

  it('turns following all on from the switch', async () => {
    renderFollowing([meMock(), setAllMock(true)]);

    userEvent.click(await followAllSwitch());

    expect(await screen.findByRole('heading', { name: "You're following all artists" })).toBeInTheDocument();
    expect(await followAllSwitch()).toBeChecked();
  });

  it('turns following all off from the switch', async () => {
    renderFollowing([meMock({ ...prefs, allArtistUpdates: true }), setAllMock(false)]);

    userEvent.click(await followAllSwitch());

    expect(await screen.findByRole('heading', { name: 'Follow all artists' })).toBeInTheDocument();
    expect(await followAllSwitch()).not.toBeChecked();
  });

  it('shows an error and leaves the switch alone when saving fails', async () => {
    renderFollowing([
      meMock(),
      { request: { query: SET_ALL_ARTIST_UPDATES, variables: { enabled: true } }, error: new Error('Network down') },
    ]);

    userEvent.click(await followAllSwitch());

    expect(await screen.findByRole('alert')).toHaveTextContent('Network down');
    expect(await followAllSwitch()).not.toBeChecked();
  });

  it('rewords the empty list when following all with no individual follows', async () => {
    renderFollowing([meMock({ ...prefs, allArtistUpdates: true }, [])]);

    expect(await screen.findByText('No individual artists followed')).toBeInTheDocument();
  });
});
