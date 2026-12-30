import { AppNotification, notificationLink, notificationText, whoDidIt } from './notifications';

const n = (extra: Partial<AppNotification> = {}): AppNotification => ({
  id: 'n1', type: 'collection_like', photoId: null, cardName: null, actors: ['bob_cards'], actorCount: 1,
  read: false, updatedAt: '2026-12-30T00:00:00.000Z', ...extra,
});

describe('notifications', () => {
  it('names up to two people and counts the rest', () => {
    expect(whoDidIt(['bob'], 1)).toBe('bob');
    expect(whoDidIt(['bob', 'carol'], 2)).toBe('bob and carol');
    expect(whoDidIt(['bob'], 2)).toBe('bob and 1 other');
    expect(whoDidIt(['bob', 'carol'], 5)).toBe('bob, carol and 3 others');
    expect(whoDidIt([], 1)).toBe('Someone');
    expect(whoDidIt([], 4)).toBe('4 people');
  });

  it('says what happened to what', () => {
    expect(notificationText(n())).toBe('bob_cards liked your collection');
    expect(notificationText(n({ type: 'collection_comment', photoId: 'p1', cardName: 'Sol Ring' }))).toBe('bob_cards commented on your photo of Sol Ring');
    expect(notificationText(n({ photoId: 'p1', cardName: null }))).toBe('bob_cards liked your photo');
  });

  it('links to the photo, the comments or the page', () => {
    expect(notificationLink(n({ photoId: 'p1' }), 'alice_cards')).toBe('/u/alice_cards?photo=p1');
    expect(notificationLink(n({ type: 'collection_comment' }), 'alice_cards')).toBe('/u/alice_cards#comments');
    expect(notificationLink(n(), 'alice_cards')).toBe('/u/alice_cards');
    expect(notificationLink(n(), null)).toBe('/yourcards?tab=public');
  });
});
