// The [SOURCE] context: fetching from the channel the report names, slicing what a call
// runs (no compiler), numbering the pieces as evidence. No network: fetch is injected.
import { describe, expect, it, vi } from 'vitest';
import { revertOf, sourceContextFor, targetsOf, readingCites } from './context.ts';
import { fromSourcify, type ContractSource } from './fetch.ts';
import { selectorOf } from './keccak.ts';
import { rangeOf, render, sliceSource } from './slice.ts';
import { mask, parseSources } from './solidity.ts';
import { MemoryStore, keys } from './store.ts';

const SHOP = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

error AlreadyUsed();

library SafeLib {
    function safeSend(address to, uint256 v) internal {
        (bool ok, ) = to.call{value: v}("");
        require(ok, "SEND");
    }
}

abstract contract Base {
    address public owner;
    error Zero();
    modifier onlyOwner() {
        require(msg.sender == owner, "OWNER");
        _;
    }
    function _check(uint256 x) internal pure {
        if (x == 0) revert Zero();
    }
}

contract Shop is Base {
    using SafeLib for address;
    mapping(bytes32 => bool) private _used; // a "}" in a comment {
    string private constant S = "revert Fake() { not code";
    event Paid(address who, uint256 amount);

    /// @notice Buy one item.
    /// @param id The order id, once only.
    function buy(bytes32 id, uint256 amount) external onlyOwner returns (bool) {
        _check(amount);
        _mark(id);
        owner.safeSend(amount);
        emit Paid(msg.sender, amount);
        return true;
    }

    function buy(uint256 a) external {}

    function _mark(bytes32 id) private {
        if (_used[id]) revert AlreadyUsed();
        _used[id] = true;
        _deep1();
    }
    function _deep1() private { _deep2(); }
    function _deep2() private { _deep3(); }
    function _deep3() private {}
}
`;

const ABI = [
	{ type: 'error', name: 'AlreadyUsed', inputs: [] },
	{ type: 'function', name: 'buy', inputs: [{ type: 'bytes32' }, { type: 'uint256' }] }
];
const source = (files: Record<string, string> = { 'src/Shop.sol': SHOP }): ContractSource => ({
	chainId: '1',
	address: '0x00000000000000000000000000000000000005A0',
	channel: 'Sourcify',
	name: 'Shop',
	target: 'src/Shop.sol:Shop',
	files,
	abi: ABI,
	matchId: '42',
	match: 'exact_match'
});
const lineOf = (text: string) => SHOP.split('\n').findIndex((l) => l.includes(text)) + 1;

describe('the scanner', () => {
	it('masks comments and strings, so braces in them do not count', () => {
		const masked = mask(SHOP);
		expect(masked).toHaveLength(SHOP.length);
		expect(masked).not.toContain('revert Fake()');
		expect(masked.split('\n')).toHaveLength(SHOP.split('\n').length);
	});

	it('finds contracts, bases, members and file-level errors with their lines', () => {
		const defs = parseSources({ 'src/Shop.sol': SHOP });
		const shop = defs.find((d) => d.name === 'Shop')!;
		expect(shop.bases).toEqual(['Base']);
		const buys = shop.members.filter((m) => m.name === 'buy');
		expect(buys.map((m) => m.params)).toEqual([['bytes32', 'uint256'], ['uint256']]);
		expect(buys[0].doc).toBe(lineOf('@notice Buy one item'));
		expect(defs.find((d) => d.kind === 'file')!.members.map((m) => m.name)).toContain(
			'AlreadyUsed'
		);
		expect(shop.members.find((m) => m.name === '_used')?.kind).toBe('variable');
	});
});

describe('sliceSource', () => {
	it('keeps the called overload whole, with what it uses, to depth 3', () => {
		const s = sliceSource(source(), { signature: 'buy(bytes32,uint256)' });
		expect(s.called).toMatchObject({ name: 'buy', from: lineOf('@notice Buy one item') });
		const what = s.pieces.map((p) => p.what);
		expect(what[0]).toBe('function buy (the called function)');
		expect(what).toEqual(
			expect.arrayContaining([
				'modifier onlyOwner',
				'function Base._check',
				'function Shop._mark',
				'function SafeLib.safeSend',
				'function Shop._deep1',
				'function Shop._deep2',
				'declarations'
			])
		);
		// _deep3 is called at depth 4: named, not shown.
		expect(s.cut).toEqual(['Shop._deep3 (called beyond depth 3)']);
		const decl = s.pieces.find((p) => p.what === 'declarations')!;
		expect(decl.lines).toEqual(
			expect.arrayContaining([lineOf('mapping(bytes32'), lineOf('event Paid')])
		);
		expect(render(source(), s.pieces[0])).toContain(
			`${lineOf('function buy(bytes32')}|     function buy(bytes32`
		);
	});

	it("finds every site that reverts with the run's custom error, by its selector", () => {
		const s = sliceSource(source(), {
			signature: 'buy(uint256)',
			revert: { selector: selectorOf('AlreadyUsed()') }
		});
		expect(s.revertError).toMatchObject({
			name: 'AlreadyUsed',
			signature: 'AlreadyUsed()',
			sites: 1
		});
		expect(s.pieces.map((p) => p.what)).toContain('reverts with AlreadyUsed');
	});

	it('within a budget keeps the called function and says what it cut', () => {
		const s = sliceSource(source(), { signature: 'buy(bytes32,uint256)', budgetTokens: 10 });
		expect(s.pieces.map((p) => p.what)).toEqual(['function buy (the called function)']);
		expect(s.cut.length).toBeGreaterThan(3);
	});

	it('says so when the function is not in the sources', () => {
		const s = sliceSource(source(), { signature: 'sell(uint256)' });
		expect(s.called).toBeNull();
		expect(s.notFound).toMatch(/Shop's source \(as read\) defines no sell/);
	});

	it('shows a fallback that hands calls on, and names the code it hands them to as not read', () => {
		const proxy = `pragma solidity ^0.5.0;
contract Unitroller {
    address public impl;
    function () external payable {
        (bool ok, ) = impl.delegatecall(msg.data);
        require(ok);
    }
}
`;
		const s = sliceSource(
			{
				...source({ 'Unitroller.sol': proxy }),
				name: 'Unitroller',
				target: 'Unitroller.sol:Unitroller'
			},
			{ signature: 'updateDelegate(address,bool)' }
		);
		expect(s.pieces[0].what).toMatch(/^fallback/);
		expect(s.notFound).toMatch(
			/defines no updateDelegate; its fallback hands such calls on, by delegatecall/
		);
	});

	it('writes ranges as file:lines', () => {
		expect(rangeOf({ file: 'a.sol', lines: [3, 4, 5, 9, 11, 12], what: '', rank: 0 })).toBe(
			'a.sol:3-5,9,11-12'
		);
	});
});

const sourcify = (body: unknown, status = 200) =>
	vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
const SOURCIFY_BODY = {
	sources: { 'src/Shop.sol': { content: SHOP } },
	abi: ABI,
	compilation: { name: 'Shop', fullyQualifiedName: 'src/Shop.sol:Shop' },
	matchId: '42',
	match: 'exact_match'
};

describe('fetching', () => {
	it('asks Sourcify v2 for the sources, the ABI and the compilation, nothing else', async () => {
		const f = sourcify(SOURCIFY_BODY);
		const got = await fromSourcify('1', '0xabc', f, AbortSignal.timeout(1000));
		expect(got).toMatchObject({ ok: true, source: { target: 'src/Shop.sol:Shop', matchId: '42' } });
		expect(String(f.mock.calls[0][0])).toBe(
			'https://sourcify.dev/server/v2/contract/1/0xabc?fields=sources,abi,compilation'
		);
	});

	it('gives a reason, never throws: not verified, an error, no answer', async () => {
		expect(await fromSourcify('1', '0x1', sourcify({}, 404), AbortSignal.timeout(1000))).toEqual({
			ok: false,
			reason: 'not verified on the channel'
		});
		const slow = vi.fn<typeof fetch>(
			(_u, init) =>
				new Promise((_, reject) =>
					init?.signal?.addEventListener('abort', () =>
						reject(Object.assign(new Error('t'), { name: 'TimeoutError' }))
					)
				)
		);
		expect(await fromSourcify('1', '0x1', slow, AbortSignal.timeout(20))).toEqual({
			ok: false,
			reason: 'no answer in time'
		});
	});
});

const ADDRESS = '0x00000000000000000000000000000000000005A0';
const reportWith = (cardSource: unknown) => ({
	kind: 'Classified',
	value: {
		contracts: [
			{
				title: `Called contract: ${ADDRESS} on chain 1`,
				facts: [{ label: 'Sources', value: 'src/Shop.sol:Shop on Sourcify, Solidity' }],
				call: { signature: 'buy(bytes32,uint256)', rows: [] },
				card: { address: ADDRESS, name: { name: 'Shop' }, source: cardSource, proxy: null }
			}
		],
		simulation: {
			facts: [
				{
					label: 'Outcome',
					value: `reverts: custom error ${selectorOf('AlreadyUsed()')} (4 bytes)`
				}
			]
		}
	}
});

describe('sourceContextFor', () => {
	it('numbers the pieces as S-items, with the revert decoded and the standing said', async () => {
		const report = reportWith({ kind: 'ChannelSays', channel: 'Sourcify' });
		expect(targetsOf(report)).toHaveLength(1);
		expect(revertOf(report)).toEqual({ selector: selectorOf('AlreadyUsed()') });
		// The core now decodes it in the outcome too.
		const decoded = structuredClone(report);
		decoded.value.simulation.facts[0].value = `reverts: custom error AlreadyUsed() (${selectorOf('AlreadyUsed()')}, as the ABI a source channel serves of 0x… defines it)`;
		expect(revertOf(decoded)).toEqual({ selector: selectorOf('AlreadyUsed()') });
		const store = new MemoryStore();
		const c = await sourceContextFor(report, { fetch: sourcify(SOURCIFY_BODY), store });
		expect(c.sent).toEqual([`Sourcify: chain 1, ${ADDRESS}`]);
		expect(c.items.map((i) => i.id)).toEqual(c.items.map((_, k) => `S${k + 1}`));
		expect(c.items[0]).toMatchObject({
			label: 'The revert, decoded',
			basis: 'Inference',
			group: 'source'
		});
		const piece = c.items.find((i) => i.label.startsWith('function buy'))!;
		expect(piece.basisDetail).toBe(
			'a reading of source code as Sourcify serves it, not reproduced here'
		);
		// The fetched source is kept: the next request does not fetch it again.
		const again = sourcify(SOURCIFY_BODY);
		await sourceContextFor(report, { fetch: again, store });
		expect(again).not.toHaveBeenCalled();
	});

	it('says a source is not known instead of fetching what no channel verified', async () => {
		const f = sourcify(SOURCIFY_BODY);
		const c = await sourceContextFor(reportWith({ kind: 'NotFound' }), { fetch: f });
		expect(f).not.toHaveBeenCalled();
		expect(c.items).toMatchObject([{ label: 'Source not available', basis: 'Inconclusive' }]);
	});

	it("maps a cached reading's ranges to this request's S-ids", async () => {
		const store = new MemoryStore();
		const report = reportWith({ kind: 'ChannelSays', channel: 'Sourcify' });
		await store.put(keys.reading('1', ADDRESS, '42', 'buy(bytes32,uint256)'), {
			sentences: [
				{
					text: 'buy marks the order id once.',
					ranges: [`src/Shop.sol:${lineOf('function _mark')}`]
				}
			],
			model: 'm'
		});
		const c = await sourceContextFor(report, { fetch: sourcify(SOURCIFY_BODY), store });
		const sec = c.sections[0];
		expect(sec.reading?.sentences).toHaveLength(1);
		const ids = readingCites(sec, sec.reading!.sentences[0].ranges);
		expect(ids).toHaveLength(1);
		expect(c.items.find((i) => i.id === ids[0])?.label).toMatch(/_mark|reverts with AlreadyUsed/);
	});
});

describe('MemoryStore bounds', () => {
	it('counts what it holds as the isolate holds it (two bytes a character) and keeps a copy', async () => {
		const store = new MemoryStore(10, 100);
		// 62 characters as JSON: 124 bytes in memory, over the cap.
		await store.put('a', 'x'.repeat(60));
		expect(await store.get('a')).toBeUndefined();
		const value = { lines: ['one'] };
		await store.put('b', value);
		value.lines.push('changed after');
		expect(await store.get('b')).toEqual({ lines: ['one'] });
	});
});
