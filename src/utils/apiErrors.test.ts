import { ApolloError } from '@apollo/client';
import { apiErrorMessage } from './apiErrors';

// What express-graphql sends when a non-null field fails: HTTP 500 with the errors in the body.
const serverError = (message: string) =>
  Object.assign(new Error('Response not successful: Received status code 500'), {
    name: 'ServerError', statusCode: 500, response: {} as Response, result: { errors: [{ message }] },
  });

describe('apiErrorMessage', () => {
  it("finds the API's message in a 500 response's body", () => {
    expect(apiErrorMessage(new ApolloError({ networkError: serverError('Collection not found.') }))).toBe('Collection not found.');
  });

  it('reads GraphQL errors first', () => {
    expect(apiErrorMessage(new ApolloError({ graphQLErrors: [{ message: 'Choose a username first.' } as any] }))).toBe('Choose a username first.');
  });

  it('falls back to the error message, then the fallback', () => {
    expect(apiErrorMessage(new Error('Plain'))).toBe('Plain');
    expect(apiErrorMessage(null, 'Try again.')).toBe('Try again.');
  });
});
