/** Times, one convention per locale (shared by the interface and the server). */

/**
 * A time, one convention per locale and always with its zone: Chinese in
 * Beijing time ("2032年12月31日 08:00（北京时间）"), every other locale in UTC
 * ("Dec 31, 2032, 00:00 UTC"). The same instant reads the same everywhere on a page.
 */
export function localTime(seconds: number, intl: string): string {
	const zh = intl.toLowerCase().startsWith('zh');
	const text = new Intl.DateTimeFormat(intl, {
		year: 'numeric',
		month: zh ? 'long' : 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23',
		timeZone: zh ? 'Asia/Shanghai' : 'UTC'
	}).format(new Date(seconds * 1000));
	return zh ? `${text}（北京时间）` : `${text} UTC`;
}

/**
 * A UTC time as a provider writes it ("2026-11-12T12:34:05.000000Z", "2025-02-18 15:39:11 UTC"),
 * in the same convention as `localTime`; the text as given when it is not one.
 */
export function localTimeOf(text: string, intl: string): string {
	const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.\d+)?\s*(?:Z|UTC)?$/.exec(text.trim());
	if (!m) return text;
	const ms = Date.parse(`${m[1]}T${m[2]}Z`);
	return Number.isNaN(ms) ? text : localTime(ms / 1000, intl);
}
