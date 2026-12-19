import { goingLabel } from './goingLabel';

describe('goingLabel', () => {
  it.each([
    [true, 1, false, "You're going"],
    [true, 2, false, 'You and 1 other are going'],
    [true, 5, false, 'You and 4 others are going'],
    [false, 1, false, '1 user is going'],
    [false, 12, false, '12 users are going'],
    [false, 0, false, null],
    [true, 1, true, 'You went'],
    [true, 3, true, 'You and 2 others went'],
    [false, 1, true, '1 user went'],
    [false, 7, true, '7 users went'],
    // A stale count that hasn't caught up with the user's own mark yet.
    [true, 0, false, "You're going"],
  ])('attending=%s total=%i past=%s → %s', (attending, total, past, expected) => {
    expect(goingLabel(attending, total, past)).toBe(expected);
  });
});
