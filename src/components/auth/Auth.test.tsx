import { screen, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider } from '@apollo/client/testing';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Auth from './Auth';
import authReducer from '../../store/auth-slice';
import { USER_LOGIN, USER_SIGNUP } from '../graphql/mutations';

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const loginMock = {
  request: { query: USER_LOGIN, variables: { email: 'test@example.com', password: 'password123' } },
  result: {
    data: {
      login: {
        token: 'token',
        refreshToken: 'refresh',
        user: { id: 'u1', email: 'test@example.com', role: 'user', username: 'test_user' },
      },
    },
  },
};

function renderAuthAndLogin(route: string) {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } },
  });
  render(
    <Provider store={store}>
      <MockedProvider mocks={[loginMock]} addTypename={false}>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="*" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      </MockedProvider>
    </Provider>
  );
  userEvent.type(screen.getByLabelText(/Email/), 'test@example.com');
  userEvent.type(screen.getByLabelText(/Password/), 'password123');
  userEvent.click(screen.getByRole('button', { name: 'Sign In' }));
}

describe('Auth redirect after login', () => {
  it('returns to the redirect path', async () => {
    renderAuthAndLogin('/auth?redirect=%2Fsettings');
    expect(await screen.findByTestId('location')).toHaveTextContent('/settings');
  });

  it('defaults to the dashboard with no redirect', async () => {
    renderAuthAndLogin('/auth');
    expect(await screen.findByTestId('location')).toHaveTextContent('/dashboard');
  });

  it('ignores redirects that would leave the site', async () => {
    renderAuthAndLogin('/auth?redirect=%2F%2Fevil.com');
    expect(await screen.findByTestId('location')).toHaveTextContent('/dashboard');
  });
});

describe('Auth signup', () => {
  const signupMock = {
    request: {
      query: USER_SIGNUP,
      variables: { email: 'new@example.com', password: 'password123', username: 'Quiet_Owl' },
    },
    result: {
      data: {
        signup: {
          token: 'token',
          refreshToken: 'refresh',
          user: { id: 'u2', email: 'new@example.com', role: 'user', username: 'quiet_owl' },
        },
      },
    },
  };

  function renderSignup() {
    const store = configureStore({
      reducer: { auth: authReducer },
      preloadedState: { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } },
    });
    render(
      <Provider store={store}>
        <MockedProvider mocks={[signupMock]} addTypename={false}>
          <MemoryRouter initialEntries={['/auth?tab=signup']}>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route path="*" element={<LocationDisplay />} />
            </Routes>
          </MemoryRouter>
        </MockedProvider>
      </Provider>
    );
  }

  const fillIn = (username: string) => {
    userEvent.type(screen.getByLabelText('Username'), username);
    userEvent.type(screen.getByLabelText(/Email/), 'new@example.com');
    userEvent.type(screen.getByLabelText(/Password/), 'password123');
    userEvent.click(screen.getByRole('button', { name: 'Create Account' }));
  };

  it('asks for a public username, not a real name, and sends it with the signup', async () => {
    renderSignup();
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveAccessibleDescription(/not your real name or email/);
    fillIn('Quiet_Owl');
    expect(await screen.findByTestId('location')).toHaveTextContent('/dashboard');
  });

  it('flags an invalid username before signing up', async () => {
    renderSignup();
    fillIn('no spaces');
    expect(await screen.findByText('Usernames can only use letters, numbers and underscores.')).toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });
});
