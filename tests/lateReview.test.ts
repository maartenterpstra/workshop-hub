import { describe, expect, test } from 'bun:test';
import { canCompleteReview } from '../src/lib/lateReview';

describe('restricted late reviews until 22:00 Amsterdam on 15 December', () => {
  const expiry = '2026-12-15T21:00:00Z';
  test('an authorised unfinished review can be completed before the cutoff', () => {
    expect(canCompleteReview(false, expiry, false, Date.parse('2026-12-15T20:59:59Z'))).toBe(true);
  });
  test('the cutoff is exclusive', () => {
    expect(canCompleteReview(false, expiry, false, Date.parse(expiry))).toBe(false);
    expect(canCompleteReview(false, expiry, false, Date.parse('2026-12-15T21:00:01Z'))).toBe(false);
  });
  test('unrelated assignments remain closed', () => {
    expect(canCompleteReview(false, undefined, false, Date.parse('2026-12-15T12:00:00Z'))).toBe(false);
  });
  test('submitted reviews cannot be edited using a late permission', () => {
    expect(canCompleteReview(false, expiry, true, Date.parse('2026-12-15T12:00:00Z'))).toBe(false);
  });
  test('the ordinary review window is unchanged', () => {
    expect(canCompleteReview(true, undefined, true)).toBe(true);
  });
});