import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedResponse } from '@apollo/client/testing';
import { GraphQLError } from 'graphql';
import axios from 'axios';
import { useLocation } from 'react-router-dom';
import CollectionPhotoPage from './CollectionPhotoPage';
import { renderWithProviders } from '../../test-utils';
import { GET_ARTISTS_FOR_MATCHING, GET_MY_COLLECTION_PHOTOS, GET_MY_USERNAME } from '../graphql/queries';
import { ADD_COLLECTION_PHOTO, SET_USERNAME, UPDATE_COLLECTION_PHOTO } from '../graphql/mutations';
import { CollectionPhoto } from '../../utils/collectionPhotos';

// These tests type a lot; with every suite running in parallel they can pass Jest's 5s default.
jest.setTimeout(20000);

// Adding and editing a collection photo at /yourcards/photos/new and /yourcards/photos/:id.

jest.mock('axios');
jest.mock('../../utils/imageUpload', () => ({
  // A plain function: CRA's resetMocks would clear a jest.fn() implementation between tests.
  prepareUploadImage: async () => ({ base64Data: 'data:image/jpeg;base64,AAAA', contentType: 'image/jpeg' }),
}));

const get = axios.get as jest.Mock;
const user = { id: 'u1', email: 'me@test.local', name: 'Real Name', role: 'user' };
const signedIn = { auth: { isLoggedIn: true, token: 'token', refreshToken: 'refresh', user } };
const signedOut = { auth: { isLoggedIn: false, token: null, refreshToken: null, user: null } };

const LEGENDS = {
  id: '11111111-1111-1111-1111-111111111111', name: "Gaea's Liege", set: 'leg', set_name: 'Legends',
  collector_number: '165', artist: 'Rebecca Guay', image_uris: { small: 'https://cards.test/leg.jpg' },
};
const FOURTH = { ...LEGENDS, id: '22222222-2222-2222-2222-222222222222', set: '4ed', set_name: 'Fourth Edition', collector_number: '240' };

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url: string) => {
    if (url.includes('/cards/autocomplete')) return { data: { data: ["Gaea's Liege", "Gaea's Cradle"] } };
    if (url.includes('/cards/search')) return { data: { data: [FOURTH, LEGENDS], has_more: false } };
    throw new Error(`unexpected ${url}`);
  });
  (global as any).URL.createObjectURL = jest.fn(() => 'blob:preview');
  (global as any).URL.revokeObjectURL = jest.fn();
});

const artistsMock: MockedResponse = {
  request: { query: GET_ARTISTS_FOR_MATCHING },
  result: {
    data: {
      artistNames: [
        { id: 'a1', name: 'Rebecca Guay', scryfall_name: null, alternate_names: null },
        { id: 'a2', name: 'Kaja Foglio', scryfall_name: null, alternate_names: null },
      ],
    },
  },
};
const usernameMock = (username: string | null = 'quiet_owl'): MockedResponse => ({
  request: { query: GET_MY_USERNAME },
  result: { data: { me: { id: 'u1', username } } },
});

const input = (extra: Record<string, unknown> = {}) => ({
  kind: 'signed', scryfallId: LEGENDS.id, cardName: "Gaea's Liege", artistName: 'Rebecca Guay', artistIds: ['a1'],
  set: 'leg', collectorNumber: '165', creditName: '', signedAt: 'MagicCon Chicago', note: '', isPublic: true, ...extra,
});
const addMock = (vars = input(), status = 'pending'): MockedResponse => ({
  request: { query: ADD_COLLECTION_PHOTO, variables: { input: vars, base64Data: 'data:image/jpeg;base64,AAAA' } },
  result: { data: { addCollectionPhoto: { id: 'p1', version: 1, status } } },
});

const Where = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

const renderPage = (mocks: MockedResponse[], route = '/yourcards/photos/new', preloadedState: Record<string, unknown> = signedIn) =>
  renderWithProviders(<CollectionPhotoPage />, {
    mocks,
    route,
    path: route.endsWith('/new') ? '/yourcards/photos/new' : '/yourcards/photos/:photoId',
    preloadedState,
    extraRoutes: [{ path: '/auth', element: <Where /> }, { path: '/yourcards', element: <Where /> }],
  });

const chooseFile = () =>
  userEvent.upload(screen.getByTestId('photo-file'), new File(['img'], 'liege.png', { type: 'image/png' }));

async function chooseCard() {
  userEvent.type(screen.getByRole('combobox', { name: 'Card name' }), 'gaea');
  userEvent.click(await screen.findByRole('option', { name: "Gaea's Liege" }));
  const printing = await screen.findByRole('combobox', { name: 'Printing' });
  await within(printing).findByRole('option', { name: /Legends \(LEG #165\)/ });
  userEvent.selectOptions(printing, LEGENDS.id);
  await waitFor(() => expect(printing).toHaveValue(LEGENDS.id));
}

describe('signed out', () => {
  it('sends visitors to sign in and back again', async () => {
    renderPage([], '/yourcards/photos/new', signedOut);
    expect(await screen.findByTestId('location')).toHaveTextContent('/auth?redirect=%2Fyourcards%2Fphotos%2Fnew');
  });
});

describe('adding a photo', () => {
  it('picks the card from Scryfall, matches the artist and submits for approval', async () => {
    renderPage([artistsMock, usernameMock(), addMock()]);
    expect(screen.getByRole('heading', { name: 'Add a photo', level: 1 })).toBeInTheDocument();

    chooseFile();
    expect(await screen.findByAltText('Preview of Your photo')).toHaveAttribute('src', 'blob:preview');
    await chooseCard();

    expect(await screen.findByText('Rebecca Guay', { selector: 'strong' })).toBeInTheDocument();
    // Our artist, matched from the printing.
    const artists = screen.getByRole('combobox', { name: 'Artist pages to link' });
    expect(await within(artists.closest('.MuiAutocomplete-root') as HTMLElement).findByRole('button', { name: 'Rebecca Guay' })).toBeInTheDocument();
    expect(screen.getByText("Matched from the printing's artist. Change it if it's wrong.")).toBeInTheDocument();

    userEvent.type(screen.getByLabelText('Where was it signed? (optional)'), 'MagicCon Chicago');
    await waitFor(() => expect(screen.getByLabelText('Where was it signed? (optional)')).toHaveValue('MagicCon Chicago'));
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));

    const heading = await screen.findByRole('heading', { name: 'Waiting for approval' });
    expect(heading).toHaveFocus();
    expect(screen.getByText(/Only you can see it until an admin approves it/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to your photos' })).toHaveAttribute('href', '/yourcards?tab=photos');
  });

  it("takes a name and artist typed in for something Scryfall doesn't have, and links the artist", async () => {
    const typed = input({
      scryfallId: null, cardName: 'Goblin playmat', artistName: 'Kaja Foglio', artistIds: ['a2'], set: null, collectorNumber: null,
      kind: 'altered', creditName: 'Alter Ego', signedAt: '',
    });
    renderPage([artistsMock, usernameMock(), addMock(typed)]);
    chooseFile();
    userEvent.click(screen.getByRole('radio', { name: 'Altered card' }));
    userEvent.click(screen.getByRole('button', { name: "Can't find it? Type it in" }));

    userEvent.type(await screen.findByLabelText('Name'), 'Goblin playmat');
    userEvent.type(screen.getByLabelText('Artist (optional)'), 'Kaja Foglio');
    const artists = await screen.findByRole('combobox', { name: 'Artist pages to link' });
    expect(await within(artists.closest('.MuiAutocomplete-root') as HTMLElement).findByRole('button', { name: 'Kaja Foglio' })).toBeInTheDocument();
    expect(screen.getByText("Matched from the artist you typed. Change it if it's wrong.")).toBeInTheDocument();

    userEvent.type(screen.getByLabelText('Who altered it?'), 'Alter Ego');
    await waitFor(() => expect(screen.getByLabelText('Who altered it?')).toHaveValue('Alter Ego'));
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('heading', { name: 'Waiting for approval' })).toBeInTheDocument();
  });

  it('asks for a typed name, and can go back to searching', async () => {
    renderPage([artistsMock, usernameMock()]);
    chooseFile();
    userEvent.click(screen.getByRole('button', { name: "Can't find it? Type it in" }));
    userEvent.click(await screen.findByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Type the card's name, or what it is.");

    userEvent.click(screen.getByRole('button', { name: 'Search Scryfall instead' }));
    expect(await screen.findByRole('combobox', { name: 'Card name' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Artist (optional)')).not.toBeInTheDocument();
  });

  it('waits for typing to pause before searching Scryfall', async () => {
    renderPage([artistsMock, usernameMock()]);
    userEvent.type(screen.getByRole('combobox', { name: 'Card name' }), 'gaea liege');
    await screen.findByRole('option', { name: "Gaea's Liege" });
    const searches = get.mock.calls.filter(([url]) => url.includes('/cards/autocomplete'));
    expect(searches).toHaveLength(1);
    expect(searches[0][0]).toContain('q=gaea%20liege');
    // Tokens, emblems and art cards are included.
    expect(searches[0][0]).toContain('include_extras=true');
  });

  it('changes the credit field and button with the choices', async () => {
    renderPage([artistsMock, usernameMock()]);
    expect(screen.getByLabelText('Where was it signed? (optional)')).toBeInTheDocument();
    userEvent.click(screen.getByRole('radio', { name: 'Altered card' }));
    expect(await screen.findByLabelText('Who altered it?')).toBeInTheDocument();
    userEvent.click(screen.getByRole('radio', { name: 'Artist proof' }));
    expect(await screen.findByLabelText('Who painted it?')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Submit for approval' })).toBeInTheDocument();
    userEvent.click(screen.getByRole('radio', { name: 'Only me' }));
    expect(await screen.findByRole('button', { name: 'Save privately' })).toBeInTheDocument();
  });

  it("fills in an artist proof's painter with the card's artist, which can be changed", async () => {
    renderPage([artistsMock, usernameMock()]);
    userEvent.click(screen.getByRole('radio', { name: 'Artist proof' }));
    await chooseCard();
    const painter = await screen.findByLabelText('Who painted it?');
    await waitFor(() => expect(painter).toHaveValue('Rebecca Guay'));
    expect(screen.getByText("Filled in with the card's artist. Change it if someone else painted it.")).toBeInTheDocument();

    userEvent.clear(painter);
    userEvent.type(painter, 'Terese Nielsen');
    await waitFor(() => expect(painter).toHaveValue('Terese Nielsen'));
    // An edited painter stays, whatever the card.
    userEvent.click(screen.getByRole('button', { name: "Can't find it? Type it in" }));
    userEvent.type(await screen.findByLabelText('Artist (optional)'), ' and friends');
    await waitFor(() => expect(screen.getByLabelText('Artist (optional)')).toHaveValue('Rebecca Guay and friends'));
    expect(screen.getByLabelText('Who painted it?')).toHaveValue('Terese Nielsen');
  });

  it("doesn't carry the filled-in painter over to another kind", async () => {
    renderPage([artistsMock, usernameMock()]);
    userEvent.click(screen.getByRole('radio', { name: 'Artist proof' }));
    await chooseCard();
    await waitFor(() => expect(screen.getByLabelText('Who painted it?')).toHaveValue('Rebecca Guay'));
    userEvent.click(screen.getByRole('radio', { name: 'Altered card' }));
    expect(await screen.findByLabelText('Who altered it?')).toHaveValue('');
  });

  it('can be filled in with the keyboard', async () => {
    renderPage([artistsMock, usernameMock()]);
    const signed = screen.getByRole('radio', { name: 'Signed card' });
    signed.focus();
    userEvent.keyboard('{arrowright}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Altered card' })).toHaveAttribute('aria-checked', 'true'));
    expect(screen.getByRole('radio', { name: 'Altered card' })).toHaveFocus();

    const card = screen.getByRole('combobox', { name: 'Card name' });
    userEvent.type(card, 'gaea');
    await screen.findByRole('option', { name: "Gaea's Liege" });
    userEvent.keyboard('{enter}');
    await waitFor(() => expect(card).toHaveValue("Gaea's Liege"));
    expect(await screen.findByRole('combobox', { name: 'Printing' })).toBeInTheDocument();
  });

  it('saves privately and says only they can see it', async () => {
    renderPage([artistsMock, usernameMock(null), addMock(input({ isPublic: false, signedAt: '' }), 'private')]);
    chooseFile();
    await chooseCard();
    expect(await screen.findByLabelText('Choose a username')).toBeInTheDocument();
    userEvent.click(screen.getByRole('radio', { name: 'Only me' }));
    // No username needed for a private photo.
    await waitFor(() => expect(screen.queryByLabelText('Choose a username')).not.toBeInTheDocument());
    userEvent.click(screen.getByRole('button', { name: 'Save privately' }));
    expect(await screen.findByRole('heading', { name: 'Saved privately' })).toBeInTheDocument();
    expect(screen.getByText(/Only you can see it\./)).toBeInTheDocument();
  });

  it('asks for a username on the page before submitting a public photo', async () => {
    const setUsername: MockedResponse = {
      request: { query: SET_USERNAME, variables: { username: 'Quiet_Owl' } },
      result: { data: { setUsername: { id: 'u1', username: 'quiet_owl', usernameChangeableAt: null } } },
    };
    renderPage([artistsMock, usernameMock(null), setUsername, addMock()]);
    chooseFile();
    await chooseCard();
    userEvent.type(screen.getByLabelText('Where was it signed? (optional)'), 'MagicCon Chicago');
    await waitFor(() => expect(screen.getByLabelText('Where was it signed? (optional)')).toHaveValue('MagicCon Chicago'));

    const field = await screen.findByLabelText('Choose a username');
    userEvent.type(field, 'no');
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/3-24/);

    userEvent.clear(field);
    userEvent.type(field, 'Quiet_Owl');
    await waitFor(() => expect(field).toHaveValue('Quiet_Owl'));
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('heading', { name: 'Waiting for approval' })).toBeInTheDocument();
  });

  it('explains what is missing', async () => {
    renderPage([artistsMock, usernameMock()]);
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a photo.');
    chooseFile();
    await screen.findByAltText(/^Preview of/);
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose the card in the photo.');
    await chooseCard();
    userEvent.click(screen.getByRole('radio', { name: 'Altered card' }));
    await screen.findByLabelText('Who altered it?');
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Say who altered it.');
  });

  it('keeps everything typed when saving fails', async () => {
    const failing: MockedResponse = { ...addMock(), result: { errors: [new GraphQLError('You can upload up to 20 photos a day. Try again tomorrow.')] } };
    renderPage([artistsMock, usernameMock(), failing]);
    chooseFile();
    await chooseCard();
    userEvent.type(screen.getByLabelText('Where was it signed? (optional)'), 'MagicCon Chicago');
    await waitFor(() => expect(screen.getByLabelText('Where was it signed? (optional)')).toHaveValue('MagicCon Chicago'));
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('You can upload up to 20 photos a day.');
    expect(screen.getByLabelText('Where was it signed? (optional)')).toHaveValue('MagicCon Chicago');
    expect(screen.getByRole('combobox', { name: 'Card name' })).toHaveValue("Gaea's Liege");
    expect(screen.getByRole('combobox', { name: 'Printing' })).toHaveValue(LEGENDS.id);
    expect(screen.getByAltText(/^Preview of/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit for approval' })).toBeEnabled();
  });
});

describe('editing a photo', () => {
  const stored: CollectionPhoto = {
    id: 'p9', version: 3, kind: 'signed', scryfallId: LEGENDS.id, cardName: "Gaea's Liege", artistName: 'Rebecca Guay',
    artistIds: ['a1'], set: 'leg', collectorNumber: '165', creditName: '', signedAt: 'GP Vegas', note: '',
    isPublic: true, status: 'approved', rejectionReason: null, imageUrl: 'https://private.test/p9.jpg?sig=old',
    width: 700, height: 980, createdAt: '2026-12-01T00:00:00.000Z', folderId: null,
  };
  const photosMock = (photo = stored): MockedResponse => ({
    request: { query: GET_MY_COLLECTION_PHOTOS },
    result: { data: { myCollectionPhotos: [photo] } },
  });

  it('warns that changing an approved photo needs approval again, and keeps the image', async () => {
    const update: MockedResponse = {
      request: {
        query: UPDATE_COLLECTION_PHOTO,
        variables: { id: 'p9', input: input({ signedAt: 'GP Vegas', note: 'Silver sharpie' }), base64Data: null },
      },
      result: { data: { updateCollectionPhoto: { id: 'p9', version: 4, status: 'pending' } } },
    };
    renderPage([photosMock(), artistsMock, usernameMock(), update], '/yourcards/photos/p9');

    expect(await screen.findByRole('heading', { name: 'Edit photo', level: 1 })).toBeInTheDocument();
    expect(await screen.findByLabelText('Where was it signed? (optional)')).toHaveValue('GP Vegas');
    expect(screen.getByAltText("Signed card: Gaea's Liege")).toHaveAttribute('src', stored.imageUrl);
    // Nothing changed yet, so no warning.
    expect(screen.queryByText(/approved again/)).not.toBeInTheDocument();

    userEvent.type(screen.getByLabelText('Note (optional)'), 'Silver sharpie');
    expect(await screen.findByText(/takes it off public pages until it's approved again/)).toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByRole('heading', { name: 'Waiting for approval' })).toBeInTheDocument();
  });

  it('opens a photo saved without a Scryfall card with its name and artist typed in', async () => {
    const older = { ...stored, scryfallId: null, set: '', collectorNumber: '', status: 'private' as const, isPublic: false };
    const update: MockedResponse = {
      request: {
        query: UPDATE_COLLECTION_PHOTO,
        variables: {
          id: 'p9',
          input: input({ scryfallId: null, set: null, collectorNumber: null, signedAt: 'GP Vegas', note: 'Sharpie', isPublic: false }),
          base64Data: null,
        },
      },
      result: { data: { updateCollectionPhoto: { id: 'p9', version: 4, status: 'private' } } },
    };
    renderPage([photosMock(older), artistsMock, usernameMock(), update], '/yourcards/photos/p9');

    expect(await screen.findByLabelText('Name')).toHaveValue("Gaea's Liege");
    expect(screen.getByLabelText('Artist (optional)')).toHaveValue('Rebecca Guay');
    expect(screen.queryByRole('combobox', { name: 'Printing' })).not.toBeInTheDocument();

    userEvent.type(screen.getByLabelText('Note (optional)'), 'Sharpie');
    await waitFor(() => expect(screen.getByLabelText('Note (optional)')).toHaveValue('Sharpie'));
    userEvent.click(screen.getByRole('button', { name: 'Save privately' }));
    expect(await screen.findByRole('heading', { name: 'Saved privately' })).toBeInTheDocument();
  });

  it('gets a fresh link once when the image has expired', async () => {
    const fresh = { ...stored, imageUrl: 'https://private.test/p9.jpg?sig=new' };
    renderPage([photosMock(), photosMock(fresh), artistsMock, usernameMock()], '/yourcards/photos/p9');

    const img = await screen.findByAltText("Signed card: Gaea's Liege");
    fireEvent.error(img);
    await waitFor(() => expect(screen.getByAltText("Signed card: Gaea's Liege")).toHaveAttribute('src', fresh.imageUrl));

    // A second failure shows a placeholder instead of reloading forever.
    fireEvent.error(screen.getByAltText("Signed card: Gaea's Liege"));
    expect(await screen.findByRole('img', { name: /couldn't load the photo/ })).toBeInTheDocument();
  });

  it("says when the photo can't be found", async () => {
    renderPage([{ ...photosMock(), result: { data: { myCollectionPhotos: [] } } }, artistsMock, usernameMock()], '/yourcards/photos/missing');
    expect(await screen.findByText(/That photo couldn't be found/)).toBeInTheDocument();
  });
});

// Keep act() warnings from pending debounce timers out of later tests.
afterEach(async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
});
