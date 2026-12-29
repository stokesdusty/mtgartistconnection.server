import { CUSTOM_REASON, DECLINE_REASONS, declineReason, mergeQueue, nextPosition, PendingPhoto } from './photoReview';

const p = (id: string, version = 1) => ({ id, version, cardName: id } as PendingPhoto);

describe('mergeQueue', () => {
  it('keeps the order, refreshes details, drops photos no longer waiting and adds new ones at the end', () => {
    const merged = mergeQueue([p('a'), p('b'), p('c')], [p('d'), p('c'), p('a', 2)]);
    expect(merged.map((x) => `${x.id}${x.version}`)).toEqual(['a2', 'c1', 'd1']);
  });
});

describe('nextPosition', () => {
  const queue = [p('a'), p('c'), p('d')];
  it('stays on the same photo if it is still there', () => {
    expect(nextPosition(queue, 'c', 0)).toBe(1);
  });
  it('takes the next photo into the slot of one that left', () => {
    expect(nextPosition(queue, 'b', 1)).toBe(1);
  });
  it('steps back when the last photo left', () => {
    expect(nextPosition(queue, 'e', 3)).toBe(2);
    expect(nextPosition([], 'e', 3)).toBe(0);
  });
});

describe('declineReason', () => {
  it('sends the preset wording the owner will see', () => {
    expect(declineReason('blurry', '')).toEqual({ reason: DECLINE_REASONS.find((r) => r.id === 'blurry')!.reason });
  });
  it('needs a choice, and text for a custom reason', () => {
    expect(declineReason(null, '')).toEqual({ error: 'Choose a reason. The owner will see it.' });
    expect(declineReason(CUSTOM_REASON, '   ')).toEqual({ error: 'Write a reason. The owner will see it.' });
    expect(declineReason(CUSTOM_REASON, ' Shows  a sleeve ')).toEqual({ reason: 'Shows a sleeve' });
    expect(declineReason(CUSTOM_REASON, 'x'.repeat(281))).toEqual({ error: 'Keep the reason to 280 characters.' });
  });
});
