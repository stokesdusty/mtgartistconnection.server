import type { ApolloClient } from "@apollo/client";

// What a signed-in person leaves in this browser, cleared on every way of signing out
// (the menu, and the automatic sign-out when a session can't be refreshed), so the next
// person on a shared computer can't find it.

/** The key index.tsx persists the Apollo cache under (with apollo3-cache-persist). */
export const APOLLO_CACHE_KEY = "apollo-cache";
/** Per-account flags, each followed by the account id. */
export const PER_ACCOUNT_KEY_PREFIXES = ["publicCollectionAcknowledged:"];

export function clearUserData(client: Pick<ApolloClient<unknown>, "clearStore">): void {
  // Drops cached results (e.g. `me`, with the email address and Discord name) from memory.
  client.clearStore().catch(() => { /* nothing left to clear */ });
  try {
    // clearStore() isn't picked up by apollo3-cache-persist, so drop the saved copy too.
    localStorage.removeItem(APOLLO_CACHE_KEY);
    Object.keys(localStorage)
      .filter((key) => PER_ACCOUNT_KEY_PREFIXES.some((prefix) => key.startsWith(prefix)))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Storage unavailable (private browsing): nothing was saved.
  }
}
