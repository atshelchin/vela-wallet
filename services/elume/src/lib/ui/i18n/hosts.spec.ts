// Each locale's host list (hosts.<key>.ts) against the English one (#lib/hosts.ts):
// one entry per id, nothing extra, the same identifiers and paths, "never" wherever
// the English says it, and (for a locale not written in Latin letters) its own
// sentences: Latin text only as code, host names and short names.
import { describe, expect, it } from 'vitest';
import { HOSTS } from '#lib/hosts.ts';
import { HOST_WORDS, type HostWords } from './hosts.ts';
import { LANG_KEYS, localeOfKey, REGISTRY, type LangKey } from '#lib/locale/registry.ts';

/**
 * Each locale's word for "never" (counted against the English's). Portuguese joins a series of
 * nevers with one «nunca … nem …»: there the word is required wherever English has one.
 */
const COORDINATED = new Set<string>(['pt-BR']);
/** Each locale's word for "never". */
const NEVER: Partial<Record<LangKey, RegExp>> = {
	zh: /从不/g,
	'zh-TW': /從不/g,
	'zh-HK': /從不/g,
	'pt-BR': /nunca/gi,
	// "never sent": «никуда не отправляется».
	ru: /никогда|никуда не/gi
} as Partial<Record<string, RegExp>>;

/** Host names (a.b.c), after the backticked parts are cut. */
const HOSTNAME = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/gi;
const LATIN_RUN = /[A-Za-z][\w'’.-]*(?:\s+[A-Za-z][\w'’.-]*){3,}/g;

/** Runs of four or more Latin-letter words, outside `code` and host names. */
const latinRuns = (text: string): string[] =>
	text
		.replace(/`[^`]*`/g, ' ')
		.replace(HOSTNAME, ' ')
		.match(LATIN_RUN) ?? [];

/** The identifiers and paths a line names: they must read the same in both. */
const identifiers = (text: string): string[] => [
	...(text.match(/\beth_\w+/g) ?? []),
	...(text.match(/(?:…|\B)\/[^\s,;)]+/g) ?? [])
];

for (const key of LANG_KEYS) {
	const words = HOST_WORDS[key];
	if (!words) continue;
	const zh: Record<string, HostWords> = words;
	const latin = REGISTRY[localeOfKey(key)!].script === 'Latn';
	describe(`hosts.${key}`, () => {
		it('has one entry per host id, and ids are unique', () => {
			const ids = HOSTS.map((h) => h.id);
			expect(new Set(ids).size).toBe(ids.length);
			for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
			expect(Object.keys(zh).sort()).toEqual([...ids].sort());
			for (const h of HOSTS) {
				const w = zh[h.id];
				for (const part of [w.use, w.sends, w.when]) expect(part.length, h.id).toBeGreaterThan(3);
			}
		});

		it.skipIf(latin)(
			'in its own words: no run of four Latin words outside code and host names',
			() => {
				const hits = HOSTS.flatMap((h) => {
					const w = zh[h.id];
					return [w.host ?? '', w.use, w.sends, w.when].flatMap((t) =>
						latinRuns(t).map((r) => `${h.id}: ${r}`)
					);
				});
				expect(hits).toEqual([]);
				// The check itself catches an English sentence.
				expect(latinRuns('（本站）the whole transaction is sent')).toEqual([
					'the whole transaction is sent'
				]);
				expect(latinRuns('`safe-global/safe-deployments` 和 eth.blockscout.com')).toEqual([]);
			}
		);

		it('names the same methods and paths as the English, and every host', () => {
			for (const h of HOSTS) {
				const w = zh[h.id];
				const zhText = `${w.use} ${w.sends}`;
				for (const id of identifiers(`${h.purpose} ${h.sends}`)) expect(zhText, h.id).toContain(id);
				// A host column with English words in it has its own Chinese, keeping every host name.
				const words = h.host.replace(HOSTNAME, ' ').replace(/\(Blockscout\)|\/api\/rpc|[*,]/g, ' ');
				if (/[a-z]{2,}/i.test(words)) expect(w.host, h.id).toBeTruthy();
				for (const name of h.host.match(HOSTNAME) ?? [])
					expect(w.host ?? h.host, h.id).toContain(name);
			}
		});

		it.skipIf(!NEVER[key])('says "never" wherever the English does', () => {
			for (const h of HOSTS) {
				const w = zh[h.id];
				const nevers = `${h.purpose} ${h.when}`.match(/\bnever\b/g)?.length ?? 0;
				const zhNevers = `${w.use} ${w.sends} ${w.when}`.match(NEVER[key]!)?.length ?? 0;
				if (COORDINATED.has(key)) expect(zhNevers > 0, h.id).toBe(nevers > 0);
				else expect(zhNevers, h.id).toBe(nevers);
			}
		});
	});
}
