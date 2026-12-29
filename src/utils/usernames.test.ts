import { normalizeUsername, usernameError } from './usernames';

describe('usernameError', () => {
  it('accepts letters, digits and underscores in any capitals', () => {
    expect(usernameError('Card_Runner42')).toBeNull();
    expect(usernameError('  abc  ')).toBeNull();
  });

  it.each(['', '  ', 'ab', 'x'.repeat(25)])('rejects the length of %p', (input) => {
    expect(usernameError(input)).toMatch(/3-24 characters/);
  });

  it.each(['card runner', 'card.runner', 'zoë_cards', '@runner'])('rejects the characters in %p', (input) => {
    expect(usernameError(input)).toMatch(/letters, numbers and underscores/);
  });
});

describe('normalizeUsername', () => {
  it('trims and lowercases like the API', () => {
    expect(normalizeUsername('  Quiet_Owl ')).toBe('quiet_owl');
  });
});
