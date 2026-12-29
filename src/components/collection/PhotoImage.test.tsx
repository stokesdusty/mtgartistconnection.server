import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PhotoImage from './PhotoImage';

// Signed photo links expire after 10 minutes: reload once, then give up.

it('asks for a fresh link once, shows it, and gives up if that fails too', async () => {
  const onExpired = jest.fn();
  const { rerender } = render(<PhotoImage src="https://p.test/a.jpg?sig=old" alt="Signed card: Sol Ring" onExpired={onExpired} />);

  fireEvent.error(screen.getByAltText('Signed card: Sol Ring'));
  await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(1));

  rerender(<PhotoImage src="https://p.test/a.jpg?sig=new" alt="Signed card: Sol Ring" onExpired={onExpired} />);
  const fresh = await screen.findByAltText('Signed card: Sol Ring');
  expect(fresh).toHaveAttribute('src', 'https://p.test/a.jpg?sig=new');

  fireEvent.error(fresh);
  expect(await screen.findByRole('img', { name: "Signed card: Sol Ring (couldn't load the photo)" })).toBeInTheDocument();
  expect(onExpired).toHaveBeenCalledTimes(1);
});

it('shows a placeholder when there is no link', () => {
  render(<PhotoImage src={null} alt="Altered card: Mana Vault" onExpired={jest.fn()} />);
  expect(screen.getByRole('img', { name: "Altered card: Mana Vault (couldn't load the photo)" })).toBeInTheDocument();
});
