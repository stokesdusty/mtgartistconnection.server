import { screen } from '@testing-library/react';
import TermsOfService from './TermsOfService';
import { renderWithProviders } from '../../test-utils';

// Section 6 covers collection photos (SOCIAL_FEATURES.md, Part 2).

it('sets the rules and a limited license for collection photos', () => {
  renderWithProviders(<TermsOfService />);
  expect(screen.getByText('Last Updated: December 28, 2026')).toBeInTheDocument();
  expect(screen.getByText(/only upload a photo that you own or have permission to post/)).toBeInTheDocument();
  expect(screen.getByText(/If someone else altered or painted the card, you must credit them/)).toBeInTheDocument();
  expect(screen.getByText(/We may decline any photo, or remove a photo we have already approved/)).toBeInTheDocument();
  expect(screen.getByText(/The perpetual license above does not apply to collection photos/)).toBeInTheDocument();
  expect(screen.getByText(/This license ends when you delete the photo/)).toBeInTheDocument();
  expect(screen.getByText(/contact us as described in Section 9/)).toBeInTheDocument();
});

it('covers public collection pages, bios and reports', () => {
  renderWithProviders(<TermsOfService />);
  expect(screen.getByText(/while your public collection page is on, show it on the website/)).toBeInTheDocument();
  expect(screen.getByText(/Your bio on it must meet the Content Standards in Section 8/)).toBeInTheDocument();
  expect(screen.getByText(/we don't tell the page's owner who reported it/)).toBeInTheDocument();
});
