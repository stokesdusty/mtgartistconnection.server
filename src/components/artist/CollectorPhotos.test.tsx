import { screen, waitFor, within } from '@testing-library/react';
import { MockedResponse } from '@apollo/client/testing';
import CollectorPhotos from './CollectorPhotos';
import { renderWithProviders } from '../../test-utils';
import { GET_ARTIST_COLLECTION_PHOTOS } from '../graphql/queries';

// "From collectors" on artist pages (SOCIAL_FEATURES.md, Part 3).

const photo = (id: string, extra: Record<string, unknown> = {}) => ({
  id, kind: 'signed', cardName: `Card ${id}`, creditName: '', signedAt: '', imageUrl: `https://cdn.test/${id}.jpg`, width: 10, height: 14,
  username: 'alice_cards', ...extra,
});
const mock = (photos: unknown[]): MockedResponse => ({
  request: { query: GET_ARTIST_COLLECTION_PHOTOS, variables: { artistId: 'ar1', limit: 8 } },
  result: { data: { artistCollectionPhotos: photos } },
});

const renderSection = (mocks: MockedResponse[]) =>
  renderWithProviders(<CollectorPhotos artistId="ar1" artistName="Mark Tedin" />, { mocks });

it('shows approved photos with their kind and a link to each collection', async () => {
  renderSection([mock([
    photo('p1', { cardName: 'Sol Ring', signedAt: 'MagicCon Chicago' }),
    photo('p2', { cardName: 'Time Walk', kind: 'painted_ap', creditName: 'Someone Else', username: 'casey_signs' }),
  ])]);
  const section = await screen.findByRole('region', { name: 'From collectors' });
  const tiles = within(section).getAllByRole('listitem');
  expect(tiles).toHaveLength(2);
  expect(tiles[0]).toHaveTextContent('Signed card');
  expect(tiles[0]).toHaveTextContent('Signed at MagicCon Chicago');
  expect(tiles[1]).toHaveTextContent('Artist proof');
  expect(within(tiles[1]).getByRole('link', { name: "casey_signs's collection" })).toHaveAttribute('href', '/u/casey_signs');
  expect(within(tiles[0]).getByRole('img')).toHaveAttribute('alt', "Signed card: Sol Ring, from alice_cards's collection");
  expect(section).toHaveTextContent("not examples from the artist");
});

it('is hidden when there are none', async () => {
  const { container } = renderSection([mock([])]);
  await waitFor(() => expect(container).toBeEmptyDOMElement());
});

it('is hidden when they cannot be loaded', async () => {
  const { container } = renderSection([{ request: { query: GET_ARTIST_COLLECTION_PHOTOS, variables: { artistId: 'ar1', limit: 8 } }, error: new Error('down') }]);
  await new Promise((r) => setTimeout(r, 20));
  expect(container).toBeEmptyDOMElement();
});
