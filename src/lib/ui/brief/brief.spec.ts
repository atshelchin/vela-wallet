/**
 * The interface around the brief: the picture outlines a counterparty by how
 * the core knows it; every showcase recording carries a brief.
 */
import { describe, expect, it } from 'vitest';
import type { BriefLine } from '#lib/core/inspect.ts';
import { flowOfBrief } from './flow.ts';
import { SIMPLE } from '../i18n/simple/index.ts';

const SIGNER = {
	address: '0x1111111111111111111111111111111111111111',
	kind: null,
	is_signer: true
};
const SAFE = {
	address: '0x3333333333333333333333333333333333333333',
	kind: { kind: 'Safe' },
	is_signer: false
};
const asset = (symbol: string) => ({
	decimals: 6,
	from_list: false,
	symbol,
	address: null,
	native: false,
	token_id: null,
	symbol_is_claim: false,
	identity: null
});
const amount = (text: string, unlimited = false) => ({
	text,
	unlimited,
	at_most: false,
	at_least: false,
	raw: false,
	increase: false,
	value: null,
	simulated: false
});
const party = (name: string, role: string, known: unknown = null, identity: unknown = null) => ({
	address: '0x2222222222222222222222222222222222222222',
	role: { kind: role },
	name,
	identity,
	known,
	is_contract: null,
	delegated_to: null,
	source: null,
	profile: null
});

/** A marker per declared slot (its value names its key), and every declared condition. */
function lineOf(id: string, roles: string[], conditions: string[], code = 'zh') {
	const en = code === 'en';
	let n = 7000;
	const markers: string[] = [];
	const slots = roles.map((key) => {
		const [kind, role] = key.split('.');
		const mark = `«${key}»`;
		const r = { kind: role };
		switch (kind) {
			case 'Asset':
				markers.push(mark);
				return { kind, role: r, asset: asset(mark), owner: SIGNER };
			case 'Amount':
				markers.push(mark);
				return { kind, role: r, amount: amount(mark) };
			case 'Party':
				markers.push(mark);
				return { kind, role: r, party: party(mark, role) };
			case 'Time':
				markers.push(mark);
				return { kind, role: r, unix: null, text_utc: mark };
			case 'Count': {
				const c = ++n;
				markers.push(String(c));
				return { kind, role: r, count: c };
			}
			// Reasons as data: their words come from the variant (the raw text, where there is one, is the marker).
			case 'Revert':
				markers.push(mark);
				return { kind, revert: { kind: 'ErrorString' }, text: mark };
			case 'Skip':
				markers.push(en ? 'recovers to no key' : '签名对应不到任何密钥');
				return { kind, skip: { kind: 'BadSignature' } };
			case 'NotYet':
				markers.push(en ? 'not approved Permit2' : '你还没有授权 Permit2');
				return { kind, not_yet: { kind: 'NoApprovalToPermit2' } };
			case 'Note':
				markers.push(en ? 'only after you sign or approve' : '只在你另行授权某个应用后');
				return { kind, note: { kind: 'Permit2MovesOnlyWhatOwnersGrant' } };
			default:
				markers.push(mark);
				return { kind, role: r, text: mark };
		}
	});
	const conds = conditions.map((c) =>
		c === 'AssetsBelongTo'
			? { kind: c, account: SAFE }
			: c === 'AsOfBlock'
				? { kind: c, block: 24000000 }
				: c === 'OnlyWithZoneApproval'
					? { kind: c, zone: '«zone»' }
					: c === 'UsableUntil'
						? { kind: c, text_utc: '«until»' }
						: c === 'OnlyOnceExecuted'
							? { kind: c, account_kind: { kind: 'Safe' } }
							: { kind: c }
	);
	const line = {
		id: { kind: id },
		slots,
		conditions: conds,
		basis: { kind: 'Inference' },
		sources: [
			{ section: { kind: 'Risks' }, title: 'The core’s own title', within: null, nth: null }
		],
		generic: false
	} as unknown as BriefLine;
	return { line, markers };
}

describe('the picture', () => {
	it('the picture outlines the counterparty by how it is known', () => {
		const lead = {
			...lineOf('AllowUnlimited', [], []).line,
			slots: [
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('USDT'), owner: SIGNER },
				{
					kind: 'Party',
					role: { kind: 'Spender' },
					party: party('Permit2', 'Spender', { kind: 'Listed', code: { kind: 'Matches' } })
				}
			]
		} as unknown as BriefLine;
		const brief = { lead, also: [], watch: [], unknown: [], when: { kind: 'OnInclusion' } };
		const flow = flowOfBrief(
			brief as never,
			{
				code: 'zh',
				intl: 'zh-CN',
				signer: null,
				needsChain: false,
				noChain: '',
				symbol: (a) => a?.symbol ?? ''
			},
			SIMPLE.zh
		);
		expect(flow?.right?.known).toBe('listed');
		expect(flow?.left.label).toBe('你的 USDT');
		// A permission is drawn dashed: it happens later, whatever the transaction.
		expect(flow?.arrows[0].dashed).toBe(true);
	});
});

describe('the showcase', () => {
	it('every recorded case carries a brief (else Simple says it has no reading)', async () => {
		const fs = await import('node:fs');
		const dir = 'src/lib/ui/showcase/snapshots';
		const missing = fs
			.readdirSync(dir)
			.filter((f) => f.endsWith('.json'))
			.filter((f) => !JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).report?.value?.brief);
		// Fails until the showcase re-records with a core that gives the brief.
		expect(missing).toEqual([]);
	});

	it('an address said with the word "Safe" is the SafeTx’s own Safe (its verifying contract)', async () => {
		const fs = await import('node:fs');
		const dir = 'src/lib/ui/showcase/snapshots';
		const wrong: string[] = [];
		for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
			const report = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).report?.value;
			const verifying = (report?.facts ?? []).find(
				(x: { label: string }) => x.label === 'Verifying contract'
			)?.value as string | undefined;
			if (!verifying || !report?.brief) continue;
			// Every account the brief calls a Safe: in conditions, owners and account slots.
			const walk = (x: unknown): void => {
				if (Array.isArray(x)) return x.forEach(walk);
				if (!x || typeof x !== 'object') return;
				const o = x as Record<string, unknown>;
				const kind = o.kind as { kind?: string } | null | undefined;
				if (typeof o.address === 'string' && 'is_signer' in o && kind?.kind === 'Safe') {
					if (o.address.toLowerCase() !== verifying.toLowerCase()) wrong.push(`${f}: ${o.address}`);
				}
				Object.values(o).forEach(walk);
			};
			walk(report.brief);
		}
		expect(wrong).toEqual([]);
	});
});
