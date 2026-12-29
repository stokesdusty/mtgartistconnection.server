// The message the API sent with an error. Usually it's in graphQLErrors. When the API answers
// with an error status (429 from a rate limit, or 500 if a non-null field fails), Apollo
// reports a network error ("Response not successful…") and the API's own message is in its
// body instead. Falls back to the error's own message.

interface ApolloLikeError {
  message?: string;
  graphQLErrors?: readonly { message: string }[];
  networkError?: unknown;
}

export function apiErrorMessage(err: unknown, fallback = 'Something went wrong. Try again.'): string {
  if (!err || typeof err !== 'object') return fallback;
  const e = err as ApolloLikeError;
  const body = (e.networkError as { result?: { errors?: { message: string }[] } } | null | undefined)?.result;
  const message = e.graphQLErrors?.[0]?.message ?? body?.errors?.[0]?.message ?? e.message;
  return message || fallback;
}
