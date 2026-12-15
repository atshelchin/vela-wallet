/**
 * Contract 2 (docs/product-plan.md): what the web app reads from /api/v1.
 * Fields beyond the contract that the server sends are optional here.
 */
import type { EvidenceItem, Explanation } from '#lib/explain/types.ts';

export type Billing = 'live' | 'sandbox' | 'off' | 'unconfigured';

export interface Config {
	billing: Billing;
	sub3: {
		site: string;
		product: string;
		loginUrl: string;
		api?: string;
		origin?: string;
		/** The sign-in audience this deployment accepts (its configured origin). */
		audience?: string;
		/** The origin this page was asked from. */
		requestOrigin?: string;
		/** This page is not on the audience's origin: a sign-in here would be refused. */
		originMismatch?: boolean;
	} | null;
	/** Whether explanations are configured, and which models write and check them. */
	ai: { enabled: boolean; provider: string; writer: string; verifier: string };
	/** One unit, the point; one rule: one request = `perRequest` points. */
	prices: {
		unit?: 'point';
		/** Points one request costs (an explanation; an API call with a report). */
		perRequest: number;
		/** Points a plan gives per cycle. */
		planPoints?: number;
		/** The same request is charged once per account in this many hours. */
		sameRequestHours?: number;
		/** Dollars per point, as the server computes them: in the cheapest pack, and in the plan. */
		usd?: { pack?: string | null; plan?: string | null } | null;
		/** The point pack: its price and how many points it holds. */
		pack?: { item?: string; price: string; points: string } | null;
		subscription?: { item?: string; price: string; period: string; points?: number } | null;
	};
	engine?: string;
}

export interface Membership {
	active: boolean;
	tier: string;
	level: number;
	/** Unix seconds. */
	end: number;
}

/** One balance and its parts (GET /api/v1/account `points`). */
export interface Points {
	/** What can be spent now: this cycle's plan points, plus pack points while a plan is active. */
	left: number;
	/** This cycle's plan points; they expire at `ends` (Unix seconds). */
	plan: { left: number; used: number; quota: number; ends: number | null } | null;
	/** Pack points held (they never expire). */
	pack: number;
	/** Pack points that cannot be spent now: no active plan. */
	frozen: number;
}

export interface Plan {
	item: string;
	title: string;
	price: string | number;
	level?: number;
	url: string;
}

export interface Pack {
	item: string;
	title: string;
	price: string | number;
	points: number | string;
	/** A pack tops up a plan: without an active one it cannot be bought here (no `url`). */
	needsPlan?: boolean;
	url: string | null;
	x402: string | null;
}

export interface Account {
	address: string;
	membership: Membership | null;
	/** null with billing off. */
	points: Points | null;
	purchase: { subscribe: Plan[]; packs: Pack[] };
	billing: Billing;
	/** A checkout still confirming. */
	pending?: boolean;
}

/** What a run took: one point from the plan or a pack, or nothing (and why). */
export interface Charged {
	kind: 'plan' | 'pack' | 'free';
	points: number;
	/** With `free`: the same request was already counted today, nothing was added, or billing is off. */
	reason?: 'already_counted' | 'nothing_to_add' | 'nothing_produced' | 'billing_off';
	countedAt?: number;
	/** Points that can be spent now. */
	left?: number | null;
	frozen?: number;
}

export interface ExplainResult {
	explanation: Explanation;
	evidence: EvidenceItem[];
	charged: Charged | null;
	/** This account's stored result of this request (no model asked, no point used). */
	cached?: boolean;
	/** When the stored result was made (Unix ms). */
	madeAt?: number;
	/** Runs that made nothing reached the day's bound: no new run before the window ends. */
	exhausted?: boolean;
}

/** sub3's hosted-page result: a sign-in, or a checkout. */
export interface Sub3Result {
	address?: string;
	token?: string;
	expiresAt?: number | string;
	type?: 'tier' | 'lifetime' | 'pack';
	action?: string;
	payer?: string;
	orderId?: string;
	item?: string;
}
