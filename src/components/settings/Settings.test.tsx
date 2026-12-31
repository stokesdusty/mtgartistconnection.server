import { screen, waitFor, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider, MockedResponse } from '@apollo/client/testing';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Settings from './Settings';
import authReducer from '../../store/auth-slice';
import { GET_CURRENT_USER } from '../graphql/queries';
import { SET_SHARE_NAME_WHEN_GOING, SET_USERNAME, UPDATE_DISCORD_NAME, UPDATE_EMAIL_PREFERENCES } from '../graphql/mutations';
import { GraphQLError } from 'graphql';

const user = { id: 'u1', email: 'test@example.com', name: 'Test User', role: 'user' };

const loggedInState = {
  auth: { isLoggedIn: true, token: 'token', refreshToken: 'refresh', user },
};
const loggedOutState = {
  auth: { isLoggedIn: false, token: null, refreshToken: null, user: null },
};

const prefs = {
  siteUpdates: true,
  artistUpdates: false,
  allArtistUpdates: false,
  localSigningEvents: true,
  newArtistNotifications: false,
  collectionActivity: false,
};

const meMock = (
  emailPreferences = prefs,
  { username = null, usernameChangeableAt = null, shareNameWhenGoing = true }: { username?: string | null; usernameChangeableAt?: string | null; shareNameWhenGoing?: boolean } = {},
): MockedResponse => ({
  request: { query: GET_CURRENT_USER },
  result: {
    data: {
      me: {
        ...user, emailPreferences, followedArtists: [], monitoredStates: [], attendingEvents: [], discordName: '',
        username, usernameChangeableAt, shareNameWhenGoing,
      },
    },
  },
});

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

function renderSettings(mocks: MockedResponse[], preloadedState: Record<string, unknown> = loggedInState) {
  const store = configureStore({ reducer: { auth: authReducer }, preloadedState });
  return render(
    <Provider store={store}>
      <MockedProvider mocks={mocks} addTypename={false}>
        <MemoryRouter initialEntries={['/settings']}>
          <Routes>
            <Route path="/settings" element={<Settings />} />
            <Route path="/auth" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      </MockedProvider>
    </Provider>
  );
}

// siteUpdates is true on the server but false in the initial state, so this proves the loaded values are applied
const waitForServerPrefs = () =>
  waitFor(() => expect(screen.getByRole('checkbox', { name: 'Receive site update emails' })).toBeChecked());

const allArtistsSwitch = () =>
  screen.getByRole('checkbox', { name: 'Get updates for every artist, not just ones you follow' });

const newArtistSwitch = () =>
  screen.getByRole('checkbox', { name: 'Receive new artist notifications' });

const activitySwitch = () =>
  screen.getByRole('checkbox', { name: 'Likes and comments on your public collection' });

describe('Settings email preferences', () => {
  it('saves the likes and comments preference', async () => {
    const saved = { ...prefs, collectionActivity: true };
    renderSettings([
      meMock(),
      {
        request: { query: UPDATE_EMAIL_PREFERENCES, variables: saved },
        result: { data: { updateEmailPreferences: { success: true, message: 'ok' } } },
      },
      meMock(saved),
    ]);

    await waitForServerPrefs();
    expect(activitySwitch()).not.toBeChecked();
    userEvent.click(activitySwitch());
    userEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));

    expect(await screen.findByText('Email preferences updated successfully')).toBeInTheDocument();
    expect(activitySwitch()).toBeChecked();
  });

  it('redirects logged-out users to login with a return path', async () => {
    renderSettings([], loggedOutState);
    expect(await screen.findByTestId('location')).toHaveTextContent('/auth?redirect=%2Fsettings');
  });

  it('starts each toggle from the server value', async () => {
    renderSettings([meMock({ ...prefs, newArtistNotifications: true })]);
    await waitFor(() => expect(newArtistSwitch()).toBeChecked());
    expect(screen.getByRole('checkbox', { name: 'Receive site update emails' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Receive artist update emails' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Receive local signing event notifications' })).toBeChecked();
    expect(allArtistsSwitch()).not.toBeChecked();
  });

  it('saves the every-artist preference', async () => {
    const saved = { ...prefs, allArtistUpdates: true };
    renderSettings([
      meMock(),
      {
        request: { query: UPDATE_EMAIL_PREFERENCES, variables: saved },
        result: { data: { updateEmailPreferences: { success: true, message: 'ok' } } },
      },
      meMock(saved),
    ]);

    await waitForServerPrefs();
    userEvent.click(allArtistsSwitch());
    userEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));

    expect(await screen.findByText('Email preferences updated successfully')).toBeInTheDocument();
    expect(allArtistsSwitch()).toBeChecked();
  });

  it('sends every preference, keeping the untouched ones, and shows success', async () => {
    const saved = { ...prefs, newArtistNotifications: true };
    renderSettings([
      meMock(),
      {
        request: { query: UPDATE_EMAIL_PREFERENCES, variables: saved },
        result: { data: { updateEmailPreferences: { success: true, message: 'ok' } } },
      },
      meMock(saved),
    ]);

    await waitForServerPrefs();
    expect(newArtistSwitch()).not.toBeChecked();
    userEvent.click(newArtistSwitch());
    userEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));

    // MockedProvider only matches when the variables are exactly `saved`
    expect(await screen.findByText('Email preferences updated successfully')).toBeInTheDocument();
    expect(newArtistSwitch()).toBeChecked();
  });

  it('shows the server message when success is false', async () => {
    renderSettings([
      meMock(),
      {
        request: { query: UPDATE_EMAIL_PREFERENCES, variables: prefs },
        result: { data: { updateEmailPreferences: { success: false, message: 'Could not save preferences' } } },
      },
    ]);

    await waitForServerPrefs();
    userEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));

    expect(await screen.findByText('Could not save preferences')).toBeInTheDocument();
    expect(screen.queryByText('Email preferences updated successfully')).not.toBeInTheDocument();
  });

  it('shows an error when the request fails', async () => {
    renderSettings([
      meMock(),
      {
        request: { query: UPDATE_EMAIL_PREFERENCES, variables: prefs },
        error: new Error('Network down'),
      },
    ]);

    await waitForServerPrefs();
    userEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));

    expect(await screen.findByText('Network down')).toBeInTheDocument();
  });
});

describe('Settings Discord name', () => {
  it('saves a cleaned-up Discord name', async () => {
    renderSettings([
      meMock(),
      {
        request: { query: UPDATE_DISCORD_NAME, variables: { discordName: 'Card.Collector' } },
        result: { data: { updateDiscordName: { id: 'u1', discordName: 'card.collector' } } },
      },
    ]);

    const input = await screen.findByLabelText('Discord username');
    userEvent.type(input, 'Card.Collector');
    userEvent.click(screen.getByRole('button', { name: 'Save Discord Name' }));

    expect(await screen.findByText('Discord name saved')).toBeInTheDocument();
    expect(input).toHaveValue('card.collector');
  });

  it('flags a malformed name without sending it', async () => {
    renderSettings([meMock()]);

    userEvent.type(await screen.findByLabelText('Discord username'), 'has space');
    userEvent.click(screen.getByRole('button', { name: 'Save Discord Name' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Discord names are 2–32 characters');
  });
});

describe('Settings public username', () => {
  const usernameInput = () => screen.findByLabelText('Username');

  it('saves a first username, as the server stores it', async () => {
    renderSettings([
      meMock(),
      {
        request: { query: SET_USERNAME, variables: { username: 'Quiet_Owl' } },
        result: { data: { setUsername: { id: 'u1', username: 'quiet_owl', usernameChangeableAt: null } } },
      },
    ]);

    const input = await usernameInput();
    expect(screen.queryByText(/breaks any links to your collection/)).not.toBeInTheDocument();
    userEvent.type(input, 'Quiet_Owl');
    userEvent.click(screen.getByRole('button', { name: 'Save Username' }));

    expect(await screen.findByText('Username saved')).toBeInTheDocument();
    expect(input).toHaveValue('quiet_owl');
  });

  it('warns that changing it breaks shared collection links, then locks for 30 days', async () => {
    const nextChange = '2099-03-23T12:00:00.000Z';
    renderSettings([
      meMock(prefs, { username: 'quiet_owl' }),
      {
        request: { query: SET_USERNAME, variables: { username: 'loud_owl' } },
        result: { data: { setUsername: { id: 'u1', username: 'loud_owl', usernameChangeableAt: nextChange } } },
      },
    ]);

    const input = await usernameInput();
    expect(input).toHaveValue('quiet_owl');
    expect(screen.getByText(/Changing it breaks any links to your collection that you've already shared/)).toBeInTheDocument();
    // Nothing to save until it changes.
    expect(screen.getByRole('button', { name: 'Change Username' })).toBeDisabled();

    userEvent.clear(input);
    userEvent.type(input, 'loud_owl');
    userEvent.click(screen.getByRole('button', { name: 'Change Username' }));

    expect(await screen.findByText('Username changed')).toBeInTheDocument();
    expect(input).toBeDisabled();
    expect(input).toHaveAccessibleDescription(/You can change it again on March 2[23], 2099./);
  });

  it('stays locked while the server says a change has to wait', async () => {
    renderSettings([meMock(prefs, { username: 'quiet_owl', usernameChangeableAt: '2099-01-10T12:00:00.000Z' })]);

    const input = await usernameInput();
    expect(input).toBeDisabled();
    expect(input).toHaveAccessibleDescription(/You can change it again on January (9|10|11), 2099./);
    expect(screen.getByRole('button', { name: 'Change Username' })).toBeDisabled();
  });

  it('flags an invalid username without sending it', async () => {
    renderSettings([meMock()]);

    userEvent.type(await usernameInput(), 'no spaces');
    userEvent.click(screen.getByRole('button', { name: 'Save Username' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Usernames can only use letters, numbers and underscores.');
  });

  it("shows the server's reason when the name is taken", async () => {
    renderSettings([
      meMock(),
      {
        request: { query: SET_USERNAME, variables: { username: 'quiet_owl' } },
        result: { errors: [new GraphQLError('That username is taken.')] },
      },
    ]);

    userEvent.type(await usernameInput(), 'quiet_owl');
    userEvent.click(screen.getByRole('button', { name: 'Save Username' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('That username is taken.');
  });
});

describe('Settings going lists', () => {
  const toggle = () => screen.findByRole('checkbox', { name: 'Show my username to others going to the same events' });
  const shareMock = (share: boolean, error = false): MockedResponse => ({
    request: { query: SET_SHARE_NAME_WHEN_GOING, variables: { share } },
    ...(error
      ? { result: { errors: [new GraphQLError('Server error')] } }
      : { result: { data: { setShareNameWhenGoing: { id: 'u1', shareNameWhenGoing: share, sharedEvents: [] } } } }),
  });

  it('is on by default, and turning it off saves straight away', async () => {
    renderSettings([meMock(prefs, { username: 'quiet_owl' }), shareMock(false)]);
    const sw = await toggle();
    expect(sw).toBeChecked();
    userEvent.click(sw);
    expect(await screen.findByText('Your username is hidden on going lists')).toBeInTheDocument();
    expect(sw).not.toBeChecked();
  });

  it('shows the saved choice and can turn it back on', async () => {
    renderSettings([meMock(prefs, { username: 'quiet_owl', shareNameWhenGoing: false }), shareMock(true)]);
    const sw = await toggle();
    expect(sw).not.toBeChecked();
    userEvent.click(sw);
    expect(await screen.findByText('Your username will show on going lists')).toBeInTheDocument();
    expect(sw).toBeChecked();
  });

  it('puts the switch back when saving fails', async () => {
    renderSettings([meMock(prefs, { username: 'quiet_owl' }), shareMock(false, true)]);
    const sw = await toggle();
    userEvent.click(sw);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(sw).toBeChecked();
  });

  it('says a username is needed first', async () => {
    renderSettings([meMock()]);
    await toggle();
    expect(screen.getByText(/You'll need a username first/)).toBeInTheDocument();
  });
});
