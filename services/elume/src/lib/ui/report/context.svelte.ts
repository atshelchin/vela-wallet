/**
 * What every part of one rendered report shares: which evidence id
 * (`evidenceOf`, Contract 1) each row on the page corresponds to, and which
 * evidence panels are open. Presentation only; nothing here reads or changes
 * what the report says.
 */
import { getContext, setContext, tick } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { evidenceOf } from '#lib/explain/evidence.ts';
import type { EvidenceItem } from '#lib/explain/types.ts';
import type { InspectView } from '#lib/core/inspect.ts';

const KEY = Symbol('elume.report');

/** Where to look for rows: the report's root element, or the document. */
export interface Root {
	querySelector(selector: string): Element | null;
	querySelectorAll(selector: string): ArrayLike<Element> & Iterable<Element>;
}

/** Where a row sits, as `evidenceOf` names it: its section, and any label prefix. */
export interface EvAt {
	section: string;
	prefix?: string;
}

const key = (section: string, label: string, text: string) =>
	`${section}\u0000${label}\u0000${text}`;

export class ReportContext {
	#view: () => InspectView | undefined;
	#items: EvidenceItem[] = $derived.by(() => {
		const view = this.#view();
		try {
			return view ? evidenceOf(view) : [];
		} catch {
			return [];
		}
	});
	#ids = $derived.by(() => {
		// A lookup rebuilt with the evidence, not state: plain Map on purpose.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const ids = new Map<string, string>();
		for (const item of this.#items) {
			const k = key(item.section, item.label, item.text);
			if (!ids.has(k)) ids.set(k, item.id);
		}
		return ids;
	});
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	#byId = $derived(new Map(this.#items.map((item) => [item.id, item])));

	/** Open state of each evidence panel, by panel id. Closed unless set. */
	readonly open = new SvelteMap<string, boolean>();

	constructor(view: () => InspectView | undefined) {
		this.#view = view;
	}

	/** The view this report renders (its chain list, its input). */
	get view(): InspectView | undefined {
		return this.#view();
	}

	get items(): EvidenceItem[] {
		return this.#items;
	}

	item(id: string): EvidenceItem | undefined {
		return this.#byId.get(id);
	}

	/** The evidence id of the row `label`/`text` in `at`, if `evidenceOf` lists it. */
	id(at: EvAt | undefined, label: string, text: string): string | undefined {
		if (!at) return undefined;
		return this.#ids.get(key(at.section, (at.prefix ?? '') + label, text));
	}

	isOpen(panel: string): boolean {
		return this.open.get(panel) ?? false;
	}

	setOpen(panel: string, value: boolean) {
		this.open.set(panel, value);
	}

	/** Called before a row is revealed (the report switches to the view that holds it). */
	beforeReveal: ((element: Element) => void) | undefined;

	/** Opens every panel around `element`, then scrolls it into view and flashes it. */
	async reveal(element: Element) {
		this.beforeReveal?.(element);
		for (let el: Element | null = element; el; el = el.parentElement) {
			const panel = el.getAttribute('data-panel');
			if (panel) this.open.set(panel, true);
		}
		await tick();
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
		element.classList.remove('ev-flash');
		void (element as HTMLElement).offsetWidth;
		element.classList.add('ev-flash');
		setTimeout(() => element.classList.remove('ev-flash'), 2600);
	}

	/**
	 * The id of the statement a gist item restates (its `source`: a section of
	 * the report and the title, label or row key it has there), if any.
	 */
	idOfSource(source: { section: string | null; title: string }): string | undefined {
		const { section, title } = source;
		const find = (test: (item: EvidenceItem) => boolean) => this.#items.find(test)?.id;
		const req = (i: EvidenceItem) => i.section === 'Request' && i.label === title;
		const sim = (i: EvidenceItem) => i.section === 'Simulation';
		const byKind: Record<string, (i: EvidenceItem) => boolean> = {
			Facts: req,
			Risks: (i) => i.label === title && (i.group === 'risk' || i.group === 'undetermined'),
			Effects: req,
			Inferences: req,
			SimulationObserved: (i) => sim(i) && i.label.startsWith(`Balance change: ${title}`),
			SimulationMovements: (i) => sim(i) && i.label.startsWith(`Token event ${title}`),
			SimulationCreated: (i) =>
				sim(i) && i.label.startsWith('Contract created') && i.text.startsWith(title),
			SimulationHeuristics: (i) => sim(i) && i.label === `Heuristic: ${title}`,
			SignatureGrants: (i) => i.section === `Signature: ${title}`,
			SignatureRisks: (i) => i.section === 'Signature' && i.label === title,
			SignatureEffects: (i) => i.section === 'Signature' && i.label === title
		};
		return (
			(section && byKind[section] ? find(byKind[section]) : undefined) ??
			find((i) => i.label === title)
		);
	}

	/**
	 * Reveals the rows cited as `id`; false if no row on the page carries it.
	 * `prefer` picks rows inside that view first (the full report, for a jump
	 * from the summary).
	 */
	async revealEvidence(root: Root, id: string, prefer?: string): Promise<boolean> {
		let rows = [...root.querySelectorAll(`[data-ev~="${CSS.escape(id)}"]`)];
		if (prefer) {
			const inView = rows.filter((row) => row.closest(`[data-view="${prefer}"]`));
			if (inView.length > 0) rows = inView;
		}
		if (rows.length === 0) return false;
		await this.reveal(rows[0]);
		for (const row of rows.slice(1)) {
			row.classList.add('ev-flash');
			setTimeout(() => row.classList.remove('ev-flash'), 2600);
		}
		return true;
	}

	/** Opens a panel and scrolls to it. */
	async revealPanel(root: Root, panel: string) {
		this.open.set(panel, true);
		await tick();
		const el = root.querySelector(`[data-panel="${CSS.escape(panel)}"]`);
		if (el) await this.reveal(el);
	}
}

export function provideReport(view: () => InspectView | undefined): ReportContext {
	return setContext(KEY, new ReportContext(view));
}

/** The report this component sits in, if any (components also render on their own). */
export function useReport(): ReportContext | undefined {
	return getContext<ReportContext | undefined>(KEY);
}
