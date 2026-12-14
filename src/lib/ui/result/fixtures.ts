/**
 * Test helper: the 22 showcase recordings (never edited) and the page's models built from them
 * as the page builds them: the card, the step digests and the steps' rows, in a locale.
 */
import fs from 'node:fs';
import { intlOfKey, type LangKey } from '#lib/locale/registry.ts';
import type { Report } from '#lib/core/inspect.ts';
import { assetOfBrief, briefOf } from '#lib/brief/index.ts';
import { chainIdOfFacts } from '../identity/logos.svelte.ts';
import { overviewOf } from './overview.ts';
import { OVERVIEW_WORDS } from './words.ts';
import { cardOf, type Card, type Thing } from './card.ts';
import { digestOf, type Digest } from './digest.ts';
import { layersOf, type Layer, type LayerKey } from './layers.ts';
import { stepLayers, shownRows, type ShownRow } from './rows.ts';

const DIR = 'src/lib/ui/showcase/snapshots';

export const SNAPSHOTS: { id: string; report: Report }[] = fs
	.readdirSync(DIR)
	.filter((f) => f.endsWith('.json'))
	.map((f) => ({
		id: f.slice(0, -5),
		report: JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')).report?.value as Report
	}));

export const snapshot = (id: string): Report => {
	const c = SNAPSHOTS.find((x) => x.id === id);
	if (!c) throw new Error(`no snapshot ${id}`);
	return structuredClone(c.report);
};

/** The `Intl` tag of a served locale's key (its registry row's). */
export const intlOf = (code: LangKey) => intlOfKey(code);

export function formatOf(report: Report, code: LangKey) {
	const base = { code, intl: intlOf(code), native: 'ETH', checking: false, nativeUnset: false };
	const brief = briefOf(report);
	return { ...base, asset: brief ? assetOfBrief(brief, base) : undefined };
}

export function cardFor(report: Report, code: LangKey): Card | null {
	const f = formatOf(report, code);
	const ov = overviewOf(report, f, OVERVIEW_WORDS[code]);
	return ov ? cardOf(report, ov, { ...f, kindName: report.kind, notReduced: '—' }) : null;
}

export const ctxOf = (report: Report) => ({
	chainId: chainIdOfFacts(report.facts) || '1',
	chosen: false,
	chains: [],
	dataHost: 'ethereum-data',
	listed: false
});

export const digestFor = (report: Report): Digest => digestOf(report, ctxOf(report));

export const stepsFor = (report: Report): Record<LayerKey, Layer> =>
	stepLayers(report, layersOf(report));

/** Every statement row of a report as the page words it in `code`. */
export function rowsFor(report: Report, code: LangKey): ShownRow[] {
	const d = digestFor(report);
	return shownRows(
		report,
		stepsFor(report),
		(k) => (d as Record<string, unknown[]>)[k]?.length ?? 0,
		code,
		intlOf(code)
	);
}

/** A card thing as one text (its words, amounts and symbols). */
export function thingText(x: Thing): string {
	switch (x.kind) {
		case 'asset':
			return `${x.sign}${x.amount ?? ''} ${x.symbol}`;
		case 'allowances':
			return x.members.map((m) => `${m.asset.symbol} ${m.asset.amount} ${m.expiry}`).join('; ');
		case 'said':
		case 'write':
			return x.parts.map((p) => ('text' in p ? p.text : p.address)).join(' ');
		case 'party':
			return x.name ?? x.short;
		case 'text':
		case 'link':
			return x.text;
		case 'arg':
			return `${x.name} ${x.value}`;
		default:
			return x.kind;
	}
}

/** The card as the lines a reader sees: title, points, each row's things, sentence and captions. */
export function cardText(c: Card): string[] {
	return [
		c.title,
		// The lead (u23 D2): the request's sentence and its captions, above the rows.
		...(c.lead ? [[c.lead.answer.text, ...c.lead.notes].join(' · ')] : []),
		...c.points.map((p) => [p.text, ...p.notes].join(' · ')),
		...c.rows.map((r) =>
			[
				r.label,
				...(r.things?.length ? r.things.map(thingText) : [r.answer.text]),
				...r.extra.map(thingText),
				...r.notes
			].join(' | ')
		)
	];
}
