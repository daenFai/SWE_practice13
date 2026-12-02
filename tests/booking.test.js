import { describe, it, expect } from 'vitest';
import { canBook } from './booking.js';

/*
 * ASSUMPTIONS (confirm before relying on these tests):
 *  A1. Signature is canBook({ start, end, now, blocked, bookings }) -> boolean.
 *      This is the ONLY place to adapt if your real signature differs: see callCanBook().
 *  A2. The default fixture has one existing booking of 600-660. This is inferred
 *      from T08-T12 (570-600 and 660-720 are adjacent and allowed; 600-660,
 *      615-645, 630-690 and 570-690 all collide with it).
 *  A3. Times are minutes since midnight; NOW = 540 (09:00); the day ends at 1440.
 *  A4. AC6 has no case in T01-T15, so no test is written for it.
 */

const NOW = 540;

// Fresh fixture on every call, so no state is shared between tests.
const makeBookings = () => [{ start: 600, end: 660 }];

// Adapter around the real function. Never mocked.
function callCanBook({ start, end, blocked = false, bookings }) {
  return canBook({ start, end, now: NOW, blocked, bookings });
}

// Runs the decision and asserts bookings was not mutated (AC5) on every case.
function decide({ start, end, blocked = false, bookings = makeBookings() }) {
  const before = JSON.stringify(bookings);
  const result = callCanBook({ start, end, blocked, bookings });
  expect(JSON.stringify(bookings)).toBe(before);
  return result;
}

describe('canBook', () => {
  it('T01 (AC4): 660-720 is allowed', () => {
    expect(decide({ start: 660, end: 720 })).toBe(true);
  });

  it('T02 (AC1): 540-570 is rejected', () => {
    expect(decide({ start: 540, end: 570 })).toBe(false);
  });

  it('T03 (AC1): 720-720 is rejected', () => {
    expect(decide({ start: 720, end: 720 })).toBe(false);
  });

  it('T04 (AC1): 750-720 is rejected', () => {
    expect(decide({ start: 750, end: 720 })).toBe(false);
  });

  it('T05 (AC1): 1380-1441 is rejected', () => {
    expect(decide({ start: 1380, end: 1441 })).toBe(false);
  });

  it('T06 (AC2): 720-840 (120 min) is allowed', () => {
    expect(decide({ start: 720, end: 840 })).toBe(true);
  });

  it('T07 (AC2): 720-841 (121 min) is rejected', () => {
    expect(decide({ start: 720, end: 841 })).toBe(false);
  });

  it('T08 (AC4): 570-600 is allowed', () => {
    expect(decide({ start: 570, end: 600 })).toBe(true);
  });

  it('T09 (AC4): 630-690 is rejected', () => {
    expect(decide({ start: 630, end: 690 })).toBe(false);
  });

  it('T10 (AC4): 570-690 is rejected', () => {
    expect(decide({ start: 570, end: 690 })).toBe(false);
  });

  it('T11 (AC4): 615-645 is rejected', () => {
    expect(decide({ start: 615, end: 645 })).toBe(false);
  });

  it('T12 (AC4): 600-660 is rejected', () => {
    expect(decide({ start: 600, end: 660 })).toBe(false);
  });

  it('T13 (AC3): 660-720 with blocked=true is rejected', () => {
    expect(decide({ start: 660, end: 720, blocked: true })).toBe(false);
  });

  it('T14 (AC4): 630-690 with no bookings is allowed', () => {
    expect(decide({ start: 630, end: 690, bookings: [] })).toBe(true);
  });

  it('T16: NaN end time is rejected', () => {
    expect(decide({ start: 660, end: NaN, bookings: [] })).toBe(false);
  });

  it('T15 (AC5): bookings is not mutated, accepted and rejected requests', () => {
    const bookings = makeBookings();
    const before = JSON.stringify(bookings);

    const accepted = callCanBook({ start: 660, end: 720, bookings });
    expect(accepted).toBe(true);
    expect(JSON.stringify(bookings)).toBe(before);

    const rejected = callCanBook({ start: 630, end: 690, bookings });
    expect(rejected).toBe(false);
    expect(JSON.stringify(bookings)).toBe(before);
  });
});
