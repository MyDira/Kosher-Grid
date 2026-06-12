import { describe, expect, it } from 'vitest';
import { isOpenNow, openStatusLabel } from './openNow';
import type { Hours } from './types';

const hours: Hours = [
  [], // Sun closed
  [{ open: '11:00', close: '22:00' }], // Mon
  [{ open: '11:00', close: '22:00' }],
  [
    { open: '11:00', close: '14:30' },
    { open: '17:00', close: '22:00' },
  ],
  [{ open: '11:00', close: '22:00' }],
  [{ open: '10:00', close: '14:00' }], // Fri short
  [{ open: '21:00', close: '01:30' }], // Sat night, overnight
];
const at = (dow: number, h: number, m = 0) => new Date(2026, 5, 7 + dow, h, m); // 2026-06-07 is a Sunday

describe('isOpenNow', () => {
  it('open mid-window', () => expect(isOpenNow(hours, at(1, 12))).toBe(true));
  it('closed day', () => expect(isOpenNow(hours, at(0, 12))).toBe(false));
  it('closed between split ranges', () => expect(isOpenNow(hours, at(3, 15))).toBe(false));
  it('open in second split range', () => expect(isOpenNow(hours, at(3, 18))).toBe(true));
  it('overnight still open after midnight (Sunday 1:00 from Sat range)', () =>
    expect(isOpenNow(hours, at(0, 1))).toBe(true));
  it('overnight closed after close', () => expect(isOpenNow(hours, at(0, 2))).toBe(false));
  it('null hours -> false', () => expect(isOpenNow(null, at(1, 12))).toBe(false));
});

describe('openStatusLabel', () => {
  it('shows closing time', () =>
    expect(openStatusLabel(hours, at(1, 12))).toEqual({ open: true, label: 'Open · closes 10:00 PM' }));
  it('closed', () => expect(openStatusLabel(hours, at(0, 12))).toEqual({ open: false, label: 'Closed' }));
});
