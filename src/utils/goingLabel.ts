/**
 * "You're going" / "You and 4 others are going" / "12 users are going".
 * `total` is the server's count, which includes this user when they're going.
 * Past events read "went". Returns null when nobody is (or was) going.
 */
export function goingLabel(attending: boolean, total: number, past = false): string | null {
  const others = Math.max(0, total - (attending ? 1 : 0));
  const verb = (plural: boolean) => (past ? 'went' : plural ? 'are going' : 'is going');
  if (attending) {
    if (others === 0) return past ? 'You went' : "You're going";
    return `You and ${others} ${others === 1 ? 'other' : 'others'} ${past ? 'went' : 'are going'}`;
  }
  if (others === 0) return null;
  return `${others} ${others === 1 ? 'user' : 'users'} ${verb(others !== 1)}`;
}
