/**
 * The flow picture from the brief: the line that says what the request does
 * (`lead`, else the first of `also` when the lead is its outcome), by its
 * role-tagged slots; solid or dashed and the words under it from `when`.
 * Nothing here decides what the request means: it draws the core's roles.
 */
import type {
	Brief,
	BriefLine,
	BriefSlot,
	GistAmount,
	GistAsset,
	GistParty
} from '#lib/core/inspect.ts';
import { displayName } from '#lib/identity/name.ts';
import { langKeyOf } from '#lib/locale/registry.ts';
import { shortAddress } from '../gist/render.ts';
import { readable } from '../format/amount.ts';
import type { SimpleMessages } from '../i18n/simple/types.ts';
import type { Flow, FlowArrow, FlowNode } from '../summary/flow.ts';
import { OUTCOMES, tag } from './index.ts';

type Slot<K extends BriefSlot['kind']> = Extract<BriefSlot, { kind: K }>;
const slot = <K extends BriefSlot['kind']>(l: BriefLine, kind: K, ...roles: string[]) =>
	(l.slots as BriefSlot[]).find(
		(s): s is Slot<K> =>
			s.kind === kind && (!roles.length || ('role' in s && roles.includes(tag(s.role))))
	);

const OTHER = [
	'Spender',
	'Operator',
	'Delegate',
	'Controller',
	'Recipient',
	'Target',
	'Verifier',
	'Site',
	'Sender',
	'Via'
];

/** How the core knows the party, drawn by shape (outline) and a caption. */
export function knownNode(p: GistParty): FlowNode['known'] {
	const k = tag(p.known);
	if (k === 'Listed')
		return tag((p.known as { code?: unknown }).code) === 'Matches' ? 'listed' : 'differs';
	if (k === 'NamedBySource') return 'source';
	if (k === 'Unnamed') return 'unnamed';
	return null;
}

const partyNode = (p: GistParty, code: string): FlowNode => {
	const name = p.identity?.name ?? p.name;
	return {
		look: tag(p.role) === 'Site' ? 'site' : p.address ? 'address' : 'you',
		address: p.address,
		label: name
			? displayName(name, langKeyOf(code), p.identity ? tag(p.identity.kind) : null)
			: p.address
				? shortAddress(p.address)
				: '',
		name: name ?? null,
		known: knownNode(p)
	};
};

const legOf = (amount: GistAmount | undefined, asset: GistAsset | undefined) =>
	amount && !amount.unlimited
		? {
				amount,
				asset: asset ?? null,
				qualifier: '',
				text: amount.raw ? (amount.value ?? amount.text) : undefined
			}
		: undefined;

export interface BriefFlowContext {
	code: string;
	intl: string;
	signer: string | null;
	/** The request names no chain: nothing chain-dependent ran. */
	needsChain: boolean;
	noChain: string;
	symbol: (a: GistAsset | null) => string;
	/** Whose assets the brief says every line is about (`Brief.conditions`' AssetsBelongTo). */
	account?: { address?: string | null; kind?: unknown; is_signer?: boolean } | null;
}

/** The line the picture draws: the lead, unless it is the outcome (then what it would have done). */
export const pictured = (brief: Brief): BriefLine | null =>
	brief.lead && !OUTCOMES.has(tag(brief.lead.id)) ? brief.lead : (brief.also[0] ?? null);

export function flowOfBrief(brief: Brief, x: BriefFlowContext, m: SimpleMessages): Flow | null {
	const f = m.flow;
	const line = pictured(brief);
	const when = tag(brief.when);
	const never = when === 'Never';
	const why = never ? tag((brief.when as { why?: unknown }).why) : '';
	const words = x.needsChain
		? x.noChain
		: when === 'OnExecutionByAccount'
			? m.safeLater[safeKind(line)]
			: never
				? why === 'Reverts' || why === 'Refused'
					? m.failsCaption
					: why === 'Expired'
						? m.standing.caption.Expired
						: why === 'NonceUsed'
							? m.standing.caption.NonceUsed
							: why === 'Skipped'
								? m.standing.caption.Ignored
								: f.nothingMoves
				: null;
	if (!line) return null;
	const id = tag(line.id);
	if (id === 'NothingMoves') return null;
	// Solid only when it happens as the transaction is included.
	const dashed = when !== 'OnInclusion' || PERMISSION.has(id);
	const giveAsset = slot(line, 'Asset', 'Give', 'Permitted');
	const owner =
		giveAsset && !giveAsset.owner.is_signer
			? giveAsset.owner
			: x.account && !x.account.is_signer
				? x.account
				: null;
	const ownerText = owner?.address
		? `${tag(owner.kind) === 'Safe' ? m.safe : ''}${shortAddress(owner.address)}`
		: null;
	// Capitalised as a label starts: only its own first word (the Safe's word), the locale's way;
	// an address alone is left as it is.
	const ownerLabel = ownerText
		? ownerText.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase(x.intl))
		: null;
	const you: FlowNode = owner?.address
		? { look: 'address', address: owner.address, label: ownerLabel ?? '' }
		: { look: x.signer ? 'address' : 'you', address: x.signer, label: f.you };
	const party = slot(line, 'Party', ...OTHER);
	const right = party ? partyNode(party.party, x.code) : null;
	const amt = (role: string) => slot(line, 'Amount', role)?.amount;
	const asset = (role: string) => slot(line, 'Asset', role)?.asset;
	const arrows: FlowArrow[] = [];
	let left = you;
	if (PERMISSION.has(id)) {
		const a = asset('Permitted');
		const sym = x.symbol(a ?? null);
		left = {
			look: 'asset',
			address: a?.address ?? null,
			asset: a ?? null,
			label: ownerLabel ? f.ownedAsset(ownerLabel, sym) : f.yourAsset(sym)
		};
		const p = amt('Permitted');
		const label =
			id === 'Revoke'
				? f.revoke
				: [
						f.canUse,
						id === 'AllowOnce' ? f.once : null,
						!p || p.unlimited
							? f.unlimited
							: f.upTo(
									// An amount's number and symbol: one no-break space, as everywhere.
									`${p.raw ? (p.value ?? p.text) : readable(p.value ?? p.text, x.intl).text}\u00a0${sym}`
								)
					]
						.filter(Boolean)
						.join(' · ');
		arrows.push({ dir: 'out', dashed, label });
	} else if (id === 'RunCodeAs') {
		// The account runs the target's code as itself: said as that, not as "control".
		arrows.push({ dir: 'out', dashed, label: f.runsCode });
	} else if (CONTROL.has(id)) {
		arrows.push({ dir: 'out', dashed, label: f.control });
	} else if (id === 'SignIn' || id === 'SignMessage' || id === 'SignRawHash') {
		arrows.push({
			dir: 'out',
			dashed: true,
			label: id === 'SignIn' ? f.signIn : f.signature,
			doc: true
		});
	} else if (id === 'Deploy') {
		return {
			left,
			right: right ?? { look: 'new', address: null, label: f.newContract },
			arrows: [{ dir: 'out', dashed, label: f.deploy }],
			words
		};
	} else {
		// A many-item order: what leaves is the items, by count ("41 件（9 个系列）").
		const items = slot(line, 'Count', 'Items')?.count;
		const kinds = slot(line, 'Count', 'Collections')?.count;
		if (id === 'OrderMany' && items) {
			arrows.push({
				dir: 'out',
				dashed,
				label: f.items(Number(items), kinds ? Number(kinds) : null)
			});
		}
		const out = arrows.length ? undefined : legOf(amt('Give'), asset('Give'));
		const back = legOf(amt('Get'), asset('Get'));
		if (out) arrows.push({ dir: 'out', dashed, leg: out });
		else if (asset('Give') && !arrows.length)
			arrows.push({ dir: 'out', dashed, label: x.symbol(asset('Give') ?? null) });
		if (back) arrows.push({ dir: 'in', dashed, leg: back });
		else if (asset('Get'))
			arrows.push({ dir: 'in', dashed, label: x.symbol(asset('Get') ?? null) });
		if (!arrows.length) arrows.push({ dir: 'out', dashed, label: f.call });
	}
	return { left, right: right ?? { look: 'you', address: null, label: f.someone }, arrows, words };
}

const PERMISSION = new Set(['AllowUnlimited', 'AllowUpTo', 'AllowAll', 'AllowOnce', 'Revoke']);
const CONTROL = new Set(['HandControl', 'NameDelegate', 'DelegateAccount', 'RunCodeAs']);

/** What a Safe's execution would do, by the pictured line's id (the words under the picture). */
const safeKind = (line: BriefLine | null): 'revoke' | 'grant' | 'control' | 'moves' => {
	const id = line ? tag(line.id) : '';
	if (id === 'Revoke') return 'revoke';
	if (PERMISSION.has(id)) return 'grant';
	if (CONTROL.has(id)) return 'control';
	return 'moves';
};
