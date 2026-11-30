import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkAvailability } from '@/lib/availability';
import { rooms, bookings, MOCK_NOW_MIN } from '@/data';

const check = (roomId: string, start: number, end: number) =>
  checkAvailability(roomId, start, end, rooms, bookings, MOCK_NOW_MIN);

describe('Common cross-platform test suite (T01–T10)', () => {
  // T01 — Normal: valid free slot on an active room
  it('T01: valid free slot returns available with no reasons', () => {
    const result = check('r-a', 780, 840); // 13:00–14:00, gap between bookings
    assert.equal(result.decision, 'available');
    assert.deepEqual(result.reasons, []);
    assert.deepEqual(result.reasonKeys, []);
  });

  // T02 — Normal: valid slot on a different active room
  it('T02: valid free slot on Delta Studio returns available', () => {
    const result = check('r-d', 600, 660); // 10:00–11:00, before existing 12:00–13:00
    assert.equal(result.decision, 'available');
    assert.deepEqual(result.reasons, []);
  });

  // T03 — Boundary: exactly 120 minutes (max allowed duration)
  it('T03: 120-minute booking exactly is accepted', () => {
    const result = check('r-d', 780, 900); // 13:00–15:00 = 120 min exactly
    assert.equal(result.decision, 'available');
    assert.deepEqual(result.reasons, []);
  });

  // T04 — Boundary: touch point — start equals an existing booking's end
  it('T04: interval starting exactly when an existing booking ends is accepted', () => {
    const result = check('r-a', 720, 780); // 12:00 = end of b-2 (660–720)
    assert.equal(result.decision, 'available');
    assert.deepEqual(result.reasons, []);
  });

  // T05 — Boundary: touch point — end equals an existing booking's start
  it('T05: interval ending exactly when an existing booking starts is accepted', () => {
    const result = check('r-a', 840, 900); // 15:00 = start of b-3 (900–1020)
    assert.equal(result.decision, 'available');
    assert.deepEqual(result.reasons, []);
  });

  // T06 — Conflict: overlapping booking
  it('T06: overlapping interval returns unavailable with overlap reason', () => {
    const result = check('r-a', 630, 690); // 10:30–11:30 overlaps b-1 and b-2
    assert.equal(result.decision, 'unavailable');
    assert.ok(result.reasonKeys.includes('overlap'));
    assert.ok(result.reasons.some((r) => r.includes('Overlaps')));
    assert.ok(result.reasons.some((r) => r.includes('Intro to Algorithms')));
  });

  // T07 — Conflict: blocked room
  it('T07: blocked room returns unavailable with blocked reason', () => {
    const result = check('r-c', 780, 840); // Gamma Pod is Blocked
    assert.equal(result.decision, 'unavailable');
    assert.ok(result.reasonKeys.includes('blocked'));
    assert.ok(result.reasons.some((r) => r.includes('Blocked')));
  });

  // T08 — Invalid input: reversed interval (end before start)
  it('T08: reversed interval returns unavailable with invalid_interval reason', () => {
    const result = check('r-a', 780, 720); // 13:00 to 12:00
    assert.equal(result.decision, 'unavailable');
    assert.ok(result.reasonKeys.includes('invalid_interval'));
    assert.ok(result.reasons.some((r) => r.includes('Interval is invalid')));
  });

  // T09 — Invalid input: NaN (cleared time fields)
  it('T09: NaN time inputs return unavailable with invalid_interval reason', () => {
    const result = check('r-a', NaN, NaN);
    assert.equal(result.decision, 'unavailable');
    assert.ok(result.reasonKeys.includes('invalid_interval'));
    assert.ok(result.reasons.some((r) => r.includes('Interval is invalid')));
  });

  // T10 — State consistency: repeated checks do not mutate fixtures or change results
  it('T10: repeated checks produce identical results and leave fixtures unchanged', () => {
    const roomsBefore = structuredClone(rooms);
    const bookingsBefore = structuredClone(bookings);

    const r1 = check('r-a', 630, 690);
    const r2 = check('r-a', 630, 690);
    const r3 = check('r-d', 780, 840);

    assert.deepEqual(r1, r2);
    assert.equal(r1.decision, 'unavailable');
    assert.equal(r3.decision, 'available');
    assert.deepEqual(rooms, roomsBefore);
    assert.deepEqual(bookings, bookingsBefore);
  });
});
