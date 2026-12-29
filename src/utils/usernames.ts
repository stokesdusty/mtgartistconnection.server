// Client-side copy of the API's username rules (webservice src/services/usernames.ts), for
// instant feedback. The API is the authority: it also refuses reserved and taken names.

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;

/** How the API will store it: trimmed and lowercased. */
export const normalizeUsername = (input: string) => input.trim().toLowerCase();

/** A message if the username can't be valid, else null. */
export function usernameError(input: string): string | null {
  const username = normalizeUsername(input);
  if (username.length < USERNAME_MIN_LENGTH || username.length > USERNAME_MAX_LENGTH) {
    return `Usernames must be ${USERNAME_MIN_LENGTH}-${USERNAME_MAX_LENGTH} characters.`;
  }
  if (!/^[a-z0-9_]+$/.test(username)) return 'Usernames can only use letters, numbers and underscores.';
  return null;
}

/** "March 23, 2027" for an ISO time, in the reader's time zone. */
export const formatChangeDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
