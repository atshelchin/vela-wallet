/**
 * Contract 4 (docs/product-plan.md): the gist, the core's own statement of
 * the point of a request, as data. The types are the core's generated ones
 * (never mirrored by hand); this module adds the readers the interface uses.
 */
import type { Report } from '#lib/core/inspect.ts';
export type {
	Gist,
	GistAmount,
	GistAsset,
	GistBound,
	GistItem,
	GistLeg,
	GistMember,
	GistOrder,
	GistParty,
	GistSource,
	GistThrough,
	GistUntil,
	GistVia,
	Identity as GistIdentity
} from '#lib/core/inspect.ts';
import type {
	Gist,
	GistItem,
	GistParty,
	GistSource,
	Identity as GistIdentity
} from '#lib/core/inspect.ts';

export const GIST_KINDS = [
	'Send',
	'Receive',
	'Allow',
	'AllowOnce',
	'AllowAll',
	'Revoke',
	'Order',
	'Delegate',
	'Execute',
	'Deploy',
	'SignMessage',
	'SignIn',
	'Call',
	/** Nothing leaves the wallet now (said by the core). */
	'NoMovement',
	/** Someone gains control over an account or contract. */
	'Control',
	/** A CoW order's hook, run around the settlement. */
	'Hook',
	/** One asset for another through a called contract (counter: what arrives, as simulated). */
	'Swap'
] as const;
export type GistKind = (typeof GIST_KINDS)[number];

export const GIST_ROLES = [
	'Recipient',
	'Sender',
	'Spender',
	'Operator',
	'Delegate',
	'Verifier',
	'Target',
	'Site',
	/** Who gains control (a new owner, implementation, module, admin). */
	'Controller',
	/** The contract a swap goes through. */
	'Via'
] as const;
export type GistRole = (typeof GIST_ROLES)[number];

/** An enum as the core sends it (`{ kind }`); a bare string is read too. */
type Enum<T extends string> = T | { kind: T };

export const IDENTITY_KINDS = [
	'KnownProtocol',
	'ContractName',
	'Ens',
	'SelfDeclared',
	'ExplorerName'
] as const;
export type IdentityKind = (typeof IDENTITY_KINDS)[number];

export const GIST_SECTIONS = [
	'Facts',
	'Risks',
	'Effects',
	'Inferences',
	'SimulationObserved',
	'SimulationMovements',
	'SimulationCreated',
	'SimulationHeuristics',
	'SignatureGrants',
	'SignatureRisks',
	'SignatureEffects',
	'SimulationFacts',
	'SimulationRisks',
	'AppDataFacts',
	'AppDataHooks',
	/** A contract section's decoded call, by the section's title. */
	'ContractCall',
	'ContractRisks',
	'ContractInferences',
	'ChainFindings',
	'AppDataRisks'
] as const;
export type GistSection = (typeof GIST_SECTIONS)[number];
/** How many checks a `pending`/`refining` field names (a list, a count or a flag), or null when absent. */
export function checksOf(value: unknown): number | null {
	if (value === undefined || value === null) return null;
	if (Array.isArray(value)) return value.length;
	if (typeof value === 'number') return value;
	if (typeof value === 'boolean') return value ? 1 : 0;
	return null;
}

const name = <T extends string>(value: Enum<T>): T =>
	typeof value === 'string' ? value : value.kind;
/** The item's kind; one this interface does not know yet reads as a call. */
export const kindOf = (item: GistItem): GistKind => {
	const kind = name(item.kind);
	return (GIST_KINDS as readonly string[]).includes(kind) ? (kind as GistKind) : 'Call';
};
/** The party's role; one this interface does not know yet reads as a target. */
/** The identity's kind, if it is one this interface knows. */
export const identityKindOf = (identity: GistIdentity): IdentityKind | null => {
	const kind = name(identity.kind);
	return (IDENTITY_KINDS as readonly string[]).includes(kind) ? kind : null;
};
export const roleOf = (party: GistParty): GistRole => {
	const role = name(party.role);
	return (GIST_ROLES as readonly string[]).includes(role) ? role : 'Target';
};
export interface Source {
	section: GistSection | null;
	title: string;
	within: string | null;
}
/** A statement's place in the report, read defensively. */
export const sourceAt = (source: GistSource | string): Source => {
	if (typeof source === 'string') return { section: null, title: source, within: null };
	const section = name(source.section as Enum<string>);
	return {
		section: (GIST_SECTIONS as readonly string[]).includes(section)
			? (section as GistSection)
			: null,
		title: source.title,
		within: source.within ?? null
	};
};
export const sourceOf = (item: GistItem): Source => sourceAt(item.source);

/** The report's gist, if the core sent one (older cores do not). */
export function gistOf(report: Report): Gist | null {
	const gist = (report as { gist?: Gist | null }).gist;
	return gist && Array.isArray(gist.items) ? gist : null;
}

/** "Now" (what happens when it is sent) or "later" (what it permits). */
export const GROUP: Record<GistKind, 'now' | 'later'> = {
	Send: 'now',
	Receive: 'now',
	Revoke: 'now',
	Deploy: 'now',
	Call: 'now',
	Execute: 'now',
	Allow: 'later',
	AllowOnce: 'later',
	AllowAll: 'later',
	Order: 'later',
	Delegate: 'later',
	SignMessage: 'later',
	SignIn: 'later',
	NoMovement: 'now',
	Control: 'later',
	Hook: 'now',
	Swap: 'now'
};

export type Standing =
	| { kind: 'Expired'; at: string | null }
	| { kind: 'NonceUsed' }
	| { kind: 'NotYetEffective'; why: string | null; reason: string | null }
	| { kind: 'Ignored'; why: string | null };

/** A standing that changes what the item means (expired, not yet effective, ignored), read defensively; null otherwise. */
export function standingOf(item: GistItem): Standing | null {
	const s = item.standing as
		| { kind?: string; at?: unknown; why?: unknown; value?: Record<string, unknown> }
		| string
		| null
		| undefined;
	if (!s) return null;
	const kind = typeof s === 'string' ? s : s.kind;
	const field = (k: string) => {
		if (typeof s !== 'object') return null;
		const v = (s as Record<string, unknown>)[k] ?? s.value?.[k];
		return typeof v === 'string'
			? v
			: v && typeof v === 'object' && 'text' in v
				? String((v as { text: unknown }).text)
				: null;
	};
	if (kind === 'Expired') return { kind, at: field('at') };
	if (kind === 'NonceUsed') return { kind };
	if (kind === 'NotYetEffective') {
		const reason =
			typeof s === 'object' ? (s as { reason?: { kind?: string } }).reason?.kind : null;
		return { kind, why: field('why'), reason: reason ?? null };
	}
	if (kind === 'Ignored' || kind === 'Skipped') return { kind: 'Ignored', why: field('why') };
	return null;
}

/** A Sign-In's own expiration time (its message's field), as the item's expiry when it has none. */
export const signInUntil = (item: GistItem): GistItem => {
	const exp = item.fields?.find((f) => f.label === 'Sign-in expiration time')?.value;
	return exp && !item.until
		? ({ ...item, until: { text: exp, never: false } } as unknown as GistItem)
		: item;
};
