import { commentError, commentTime, countLabel, MAX_COMMENT_LENGTH, targetKey } from './collectionSocial';

describe('collectionSocial', () => {
  it('checks comments', () => {
    expect(commentError('   ')).toBe('Write a comment first.');
    expect(commentError('x'.repeat(MAX_COMMENT_LENGTH))).toBeNull();
    expect(commentError('x'.repeat(MAX_COMMENT_LENGTH + 1))).toBe(`Keep comments to ${MAX_COMMENT_LENGTH} characters.`);
  });

  it('labels counts and times', () => {
    expect(countLabel(1, 'like')).toBe('1 like');
    expect(countLabel(0, 'comment')).toBe('0 comments');
    const now = Date.parse('2026-12-30T12:00:00Z');
    expect(commentTime('2026-12-30T11:59:40Z', now)).toBe('Just now');
    expect(commentTime('2026-12-30T11:45:00Z', now)).toBe('15 min ago');
    expect(commentTime('2026-12-30T07:00:00Z', now)).toBe('5 h ago');
    expect(commentTime('2026-12-01T12:00:00Z', now)).toMatch(/2026/);
  });

  it('keys targets', () => {
    expect(targetKey(null)).toBe('collection');
    expect(targetKey('p1')).toBe('p1');
  });
});
