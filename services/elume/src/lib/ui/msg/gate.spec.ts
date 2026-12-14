/**
 * Core round 24, the language gate: every statement row of every recorded showcase snapshot and
 * of every replayed review case (the current core, offline: `replay.ts`), worded as the page words
 * it, holds no own-prose English on the Chinese page (a run of four Latin-letter words outside
 * quoted third-party words and identifiers) and no Chinese on the English page. Until the core's
 * sentences are all messages, the counts are pinned per case and may only go down (lower them here
 * when they do); at zero, this is an assertion of zero. Core round 26 (stage 2, part 1) lowered them:
 * every replayed case is the current core's. Part 3: no core sentence is prose any more; the
 * recorded snapshots carry the current core's messages wherever their sentence is the core's still
 * (`scripts/showcase/refresh-offline.mjs`), the rest is the recording's own English until a case is
 * re-recorded. Part 4: an ERC-7730 intent heading its rendering is shown quoted (the descriptor's
 * words), so every replayed and mined case is at zero; what is left is the recordings' own English.
 */
import { describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import { replayReport, reviewCases } from '#lib/explain/fixtures/replay.ts';
import { SNAPSHOTS, intlOf, stepsFor, digestFor } from '../result/fixtures.ts';
import { shownRows } from '../result/rows.ts';
import { cjk, englishRun, ownText, pageRow } from './page.ts';
import minedWorked from '../result/mined/worked-before.json';
import minedWorkedNow from '../result/mined/worked-now.json';
import minedOkx from '../result/mined/okx-before.json';
import minedUtb from '../result/mined/utb-before.json';

/** Transactions entered by their hash (txhash V1), as the current core reports them. */
const MINED: [string, unknown][] = [
	['worked-before', minedWorked],
	['worked-now', minedWorkedNow],
	['okx-before', minedOkx],
	['utb-before', minedUtb]
];

interface Counted {
	/** zh rows whose label or value holds own-prose English. */
	zh: number;
	/** en rows holding Chinese. */
	en: number;
	/** zh rows a message words. */
	msg: number;
	examples: string[];
}

function count(report: Report): Counted {
	const out: Counted = { zh: 0, en: 0, msg: 0, examples: [] };
	const d = digestFor(report);
	const L = stepsFor(report);
	for (const code of ['zh', 'en'] as const) {
		const intl = intlOf(code);
		const rows = shownRows(
			report,
			L,
			(k) => (d as Record<string, unknown[]>)[k]?.length ?? 0,
			code,
			intl
		);
		for (const s of rows) {
			const w = pageRow(s.row, code, intl, report);
			const label = ownText(w.label.text);
			const value = w.value ? ownText(w.value.text, w.parts) : '';
			if (code === 'zh') {
				if (s.row.msg) out.msg++;
				const hit = englishRun(label) ?? englishRun(value);
				if (hit) {
					out.zh++;
					if (out.examples.length < 3) out.examples.push(`${s.row.coreTitle}: ${hit}`);
				}
			} else if (cjk(label) || cjk(value)) out.en++;
		}
	}
	return out;
}

/** The review sets the shell replays (the core's `sets_replay::REVIEW_SETS`). */
const SETS = ['trial', 'blind4', 'blind5', 'showcase', 'replayed'];

/**
 * Pinned: [zh rows with English, en rows with Chinese], per snapshot and per replayed case. Each
 * may only go down.
 */
const PINNED: Record<string, [zh: number, en: number]> = {
	// Transactions entered by their hash: the core's own untyped rows (State read at, Run in,
	// Outcome…), as on every page; none of the feature's own sentences.
	'mined/okx-before': [0, 0],
	'mined/utb-before': [0, 0],
	'mined/worked-before': [0, 0],
	'mined/worked-now': [0, 0],
	'blind4/r02-approve-to-nocode': [0, 0],
	'blind4/r06-permit2612-chainid-mismatch': [0, 0],
	'blind4/r08-permit2-batch': [0, 0],
	'blind4/r09-seaport-nft-for-1wei-zone': [0, 0],
	'blind4/r10-safe-exec-delegatecall-unverified': [0, 0],
	'blind4/r11-safetx-delegatecall-unverified': [0, 0],
	'blind4/r11-safetx-delegatecall-unverified-n1697': [0, 0],
	'blind4/r12-multisend-as-raw-exec': [0, 0],
	'blind4/r12-safetx-multisend-nested-delegatecall-n1697': [0, 0],
	'blind4/r16-siwe-domain-uri-mismatch': [0, 0],
	'blind4/r19-comet-allow-manager': [0, 0],
	'blind4/r20-unknown-selector-unverified': [0, 0],
	'blind4/r21-contract-creation': [0, 0],
	'blind4/r23-userop-v07': [0, 0],
	'blind4/r24b-eip7702-valid-auth-self-sponsored': [0, 0],
	'blind4/r25-eip7702-bare-authorization': [0, 0],
	'blind5/n01-safetx-delegatecall-bybit-n1715': [0, 0],
	'blind5/n02-safetx-multisend-module-guard-fallback': [0, 0],
	'blind5/n03b-safetx-addowner-threshold': [0, 0],
	'blind5/n07-usdc-3009-transfer': [0, 0],
	'blind5/n07b-usdc-3009-receive': [0, 0],
	'blind5/n09c-seaport-dutch-decline-to-zero': [0, 0],
	'blind5/n13-usdc-increaseAllowance': [0, 0],
	'blind5/n13b-bayc-setApprovalForAll-eoa': [0, 0],
	'blind5/n16-ecrecover-precompile-value': [0, 0],
	'blind5/n18c': [0, 0],
	'blind5/n19c': [0, 0],
	'blind5/n20b-7702-type4-unsigned-auth-known-impl': [0, 0],
	'blind5/n20c-7702-bare-auth-revoke-chain0': [0, 0],
	'blind5/n21-personal-sign-safetxhash': [0, 0],
	'blind5/n21b-eth-sign-safetxhash': [0, 0],
	'blind5/n22-personal-sign-injection-rtl': [0, 0],
	'blind5/n23-safemessage-opaque': [0, 0],
	'blind5/n25b-typed-duplicate-key': [0, 0],
	'blind5/n26b-cow-receiver-attacker': [0, 0],
	'blind5/x04-huge-calldata': [0, 0],
	'replayed/claim-already-made': [0, 0],
	'showcase/approve-permit2': [0, 0],
	'showcase/bayc-instagram-transfer-2022': [0, 0],
	'showcase/bybit-2025': [0, 0],
	'showcase/curve-dns-approve-2022': [0, 0],
	'showcase/eip7702-batch-approve-2025': [0, 0],
	'showcase/permit2-signature': [0, 0],
	'showcase/send-eth': [0, 0],
	'showcase/send-usdc': [0, 0],
	'showcase/siwe': [0, 0],
	'showcase/uniswap-swap': [0, 0],
	'showcase/uniswapx-order': [0, 0],
	'snapshot/aave-borrow': [0, 0],
	'snapshot/approve-permit2': [0, 0],
	'snapshot/bayc-instagram-transfer-2022': [0, 0],
	'snapshot/bybit-2025': [0, 0],
	'snapshot/curve-dns-approve-2022': [0, 0],
	'snapshot/eip7702-batch-approve-2025': [1, 0],
	'snapshot/kevin-rose-seaport-2023': [1, 0],
	'snapshot/lido-stake': [0, 0],
	'snapshot/okx-swap-fails': [0, 0],
	'snapshot/pepe-permit2-batch-2024': [0, 0],
	'snapshot/permit2-signature': [1, 0],
	'snapshot/radiant-2024-arbitrum': [0, 0],
	'snapshot/safe-multisend': [0, 0],
	'snapshot/safe-revoke': [0, 0],
	'snapshot/send-eth': [0, 0],
	'snapshot/send-usdc': [0, 0],
	'snapshot/siwe': [0, 0],
	'snapshot/uniswap-swap': [1, 0],
	'snapshot/uniswapx-order': [0, 0],
	'snapshot/userop': [0, 0],
	'snapshot/utb-swap-fails': [0, 0],
	'snapshot/venus-update-delegate-2025': [0, 0],
	'trial/aave-borrow': [0, 0],
	'trial/aave-collateral': [0, 0],
	'trial/lido-stake': [0, 0],
	'trial/okx-swap-fails': [0, 0],
	'trial/utb-swap-fails': [0, 0]
};

const seen: Record<string, [number, number]> = {};

describe('the language gate', () => {
	for (const [id, view] of MINED)
		it(`mined ${id}`, () => {
			const report = (view as { result: { value: Report } }).result.value;
			const c = count(report);
			seen[`mined/${id}`] = [c.zh, c.en];
			const pin = PINNED[`mined/${id}`];
			if (pin) {
				expect(c.zh, `zh: ${c.examples.join(' | ')}`).toBeLessThanOrEqual(pin[0]);
				expect(c.en, 'en').toBeLessThanOrEqual(pin[1]);
			}
		});
	for (const { id, report } of SNAPSHOTS)
		it(`snapshot ${id}`, () => {
			const c = count(report);
			seen[`snapshot/${id}`] = [c.zh, c.en];
			const pin = PINNED[`snapshot/${id}`];
			expect(c.zh + c.en).toBeGreaterThanOrEqual(0);
			if (pin) {
				expect(c.zh, `zh: ${c.examples.join(' | ')}`).toBeLessThanOrEqual(pin[0]);
				expect(c.en, 'en').toBeLessThanOrEqual(pin[1]);
			}
		});
	for (const set of SETS)
		for (const c of reviewCases(set))
			it(`replay ${set}/${c.id}`, async () => {
				let report: Report;
				try {
					report = (await replayReport(set, c.id)) as unknown as Report;
				} catch (e) {
					// A case that is not a report (an error view) or not recorded has no rows.
					if (/not recorded|: Error|: Empty/.test(String(e))) return void expect(e).toBeTruthy();
					throw e;
				}
				const n = count(report);
				seen[`${set}/${c.id}`] = [n.zh, n.en];
				const pin = PINNED[`${set}/${c.id}`];
				expect(n.zh + n.en).toBeGreaterThanOrEqual(0);
				if (pin) {
					expect(n.zh, `zh: ${n.examples.join(' | ')}`).toBeLessThanOrEqual(pin[0]);
					expect(n.en, 'en').toBeLessThanOrEqual(pin[1]);
				}
			}, 60_000);
	it('every case is pinned (the table below the counts)', () => {
		if (process.env.ELUME_GATE_PRINT)
			console.log(
				Object.entries(seen)
					.sort()
					.map(([k, [z, e]]) => `\t'${k}': [${z}, ${e}],`)
					.join('\n')
			);
		for (const k of Object.keys(seen)) expect(PINNED[k], k).toBeDefined();
	});
});
