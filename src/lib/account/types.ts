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
	prices: {
		inspect: number;
		explain: number;
		inspectExplain: number;
		/** What each action costs in USD, as the server computes it (from the cheapest pack). */
		usd?: { inspect?: string; explain?: string; inspectExplain?: string };
		/** The credit pack: its price and how many credits it holds. */
		pack?: { item?: string; price: string; credits: string };
		subscription?: {
			item?: string;
			price: string;
			period: string;
			allowance?: Record<string, number>;
		};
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

export interface Usage {
	used: number;
	limit: number;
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
	credits: number | string;
	url: string;
	x402: string | null;
}

export interface Account {
	address: string;
	membership: Membership | null;
	allowance: { explain: Usage; inspect: Usage } | null;
	credits: number;
	purchase: { subscribe: Plan[]; packs: Pack[] };
	billing: Billing;
	/** A checkout still confirming. */
	pending?: boolean;
}

export interface Charged {
	kind: 'credits' | 'allowance' | 'free';
	amount: number;
	remaining?: number;
}

export interface ExplainResult {
	explanation: Explanation;
	evidence: EvidenceItem[];
	charged: Charged | null;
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
