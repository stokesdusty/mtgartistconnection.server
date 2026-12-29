import { screen } from '@testing-library/react';
import PrivacyPolicy from './PrivacyPolicy';
import { renderWithProviders } from '../../test-utils';

// The policy covers card photos and public collections (SOCIAL_FEATURES.md, Parts 2 and 3).

it('explains what is stored for card photos, who sees them and how to delete them', () => {
  renderWithProviders(<PrivacyPolicy />);
  expect(screen.getByText('Last Updated: December 28, 2026')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Card Photos' })).toBeInTheDocument();
  expect(screen.getByText(/the artist credited on the card, and the artists on our site it's linked to/)).toBeInTheDocument();
  expect(screen.getByText(/without the location data, camera details and other information/)).toBeInTheDocument();
  expect(screen.getByText(/our admins see the photo, its details and your username so they can review it/)).toBeInTheDocument();
  expect(screen.getByText(/Your email address and other account details are never shown with a photo/)).toBeInTheDocument();
  expect(screen.getByText(/find it under Your photos and choose Delete/)).toBeInTheDocument();
  expect(screen.getByText(/sends what you type to Scryfall/)).toBeInTheDocument();
});

it('explains the public collection page and reports', () => {
  renderWithProviders(<PrivacyPolicy />);
  expect(screen.getByRole('heading', { name: 'Public Collection Page' })).toBeInTheDocument();
  expect(screen.getByText(/While the page is off, approved photos aren't shown to anyone else and have no public copy/)).toBeInTheDocument();
  expect(screen.getByText(/including people who don't have an account/)).toBeInTheDocument();
  expect(screen.getByText(/the preview shows your username, your bio, your photo counts and your newest approved photo/)).toBeInTheDocument();
  expect(screen.getByText(/link previews for up to a minute/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Reports' })).toBeInTheDocument();
  expect(screen.getByText(/The owner of the page isn't told who reported it/)).toBeInTheDocument();
});

it("says real names aren't collected, and who sees what in group orders", () => {
  renderWithProviders(<PrivacyPolicy />);
  expect(screen.getByText(/We don't ask for your real name/)).toBeInTheDocument();
  expect(screen.getByText(/It is separate from your email address, which we never show to other users/)).toBeInTheDocument();
  expect(screen.getByText(/its organizer sees your username, and your Discord name if you add one/)).toBeInTheDocument();
});
