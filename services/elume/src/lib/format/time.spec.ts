/**
 * Times in the reader's own zone, its UTC offset always stated, in every locale; the locale picks
 * the words and order, never the zone (a Chinese-language reader is not necessarily in Beijing).
 * A first server render knows no zone: UTC, labelled. A day said beside a time is that time's day.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { setReaderZone } from '#lib/locale/zone.ts';
import { localClock, localDay, localTime, localTimeOf, sameLocalDay } from './time.ts';

// 2026-11-21 20:25 UTC: already the 22nd in Shanghai and Taipei.
const AT = Date.UTC(2026, 10, 21, 20, 25) / 1000;

afterEach(() => setReaderZone('UTC'));

describe('times and days', () => {
	it('no zone known (a first server render): UTC, labelled, in every locale; 24-hour', () => {
		expect(localTime(AT, 'zh-CN')).toBe('2026年11月21日 20:25（UTC）');
		expect(localTime(AT, 'en')).toBe('Nov 21, 2026, 20:25 UTC');
		expect(localTime(AT, 'en')).not.toMatch(/AM|PM/);
	});
	it('the reader’s zone, with its offset, whatever the language (never “Beijing time”)', () => {
		setReaderZone('Asia/Shanghai');
		expect(localTime(AT, 'zh-CN')).toBe('2026年11月22日 04:25（UTC+8）');
		expect(localTime(AT, 'en')).toBe('Nov 22, 2026, 04:25 UTC+8');
		expect(localTime(AT, 'zh-CN')).not.toContain('北京');
		// A Chinese reader in Los Angeles: their zone, not Beijing's. (Not
		// Vancouver: British Columbia's permanent daylight time makes its
		// November offset depend on the runner's tzdata.)
		setReaderZone('America/Los_Angeles');
		expect(localTime(AT, 'zh-CN')).toBe('2026年11月21日 12:25（UTC-8）');
		// Half-hour offsets keep their minutes.
		setReaderZone('Asia/Kolkata');
		expect(localTime(AT, 'en')).toBe('Nov 22, 2026, 01:55 UTC+5:30');
	});
	it('a day is the same zone’s day as the time beside it', () => {
		expect(localDay(AT, 'zh-CN')).toBe('2026年11月21日');
		expect(localDay(AT, 'en')).toBe('Nov 21, 2026');
		expect(sameLocalDay(AT, AT + 4 * 3600, 'en')).toBe(false);
		setReaderZone('Asia/Shanghai');
		expect(localDay(AT, 'zh-CN')).toBe('2026年11月22日');
		expect(sameLocalDay(AT, AT + 3 * 3600, 'zh-CN')).toBe(true);
	});
	it('a provider’s UTC timestamp reads in the same convention, never as raw ISO', () => {
		expect(localTimeOf('2026-07-24T03:23:47.000000Z', 'zh-CN')).toBe('2026年7月24日 03:23（UTC）');
		expect(localTimeOf('2026-07-24T03:23:47.000000Z', 'en')).toBe('Jul 24, 2026, 03:23 UTC');
		expect(localTimeOf('not a time', 'en')).toBe('not a time');
	});
	it('a run log’s clock is the reader’s zone too', () => {
		expect(localClock(AT * 1000, 'en')).toBe('20:25:00');
		setReaderZone('Asia/Tokyo');
		expect(localClock(AT * 1000, 'en')).toBe('05:25:00');
	});
	it('a zone that is not one is ignored', () => {
		setReaderZone('Not/AZone');
		expect(localTime(AT, 'en')).toBe('Nov 21, 2026, 20:25 UTC');
	});
});
