/**
 * The renderer's Chinese–Latin spacing where a slot meets the template's words: a space between
 * Chinese and Latin text, none between Chinese and Chinese, also when the slot is a nested
 * message whose own words are Chinese ("Elume 的中继", "公共 RPC …"). Block numbers are grouped
 * like every other number.
 */
import { describe, expect, it } from 'vitest';
import { msgText } from './render.ts';
import type { Msg } from './types.ts';

const relay = { kind: 'Nested', msg: { id: { kind: 'RpcRelay' }, slots: [] } };
const publicRpc = {
	kind: 'Nested',
	msg: {
		id: { kind: 'RpcPublic' },
		slots: [{ name: 'host', value: { kind: 'Ident', ident: 'eth.drpc.org' } }]
	}
};

describe('spacing around a nested slot (zh)', () => {
	it('no stray space where a Chinese nested name meets Chinese words', () => {
		const rebuilt = {
			id: { kind: 'MinedRebuilt' },
			slots: [
				{ name: 'hash', value: { kind: 'Hash', hash: `0x${'ab'.repeat(32)}` } },
				{ name: 'rpc', value: relay }
			]
		} as unknown as Msg;
		expect(msgText(rebuilt, 'zh', 'zh-CN')).toContain('按 Elume 的中继返回的交易');
		const from = {
			id: { kind: 'MinedFrom' },
			slots: [{ name: 'rpc', value: relay }]
		} as unknown as Msg;
		expect(msgText(from, 'zh', 'zh-CN')).toBe('交易和回执都按 Elume 的中继的回答。');
	});

	it('a nested name starting in Chinese: no space before it; Latin after it keeps its space', () => {
		const moment = {
			id: { kind: 'MomentBeforeApplied' },
			slots: [
				{ name: 'parent', value: { kind: 'Block', number: '26469550', hash: null } },
				{ name: 'n', value: { kind: 'Count', n: '287' } },
				{ name: 'block', value: { kind: 'Block', number: '26469551', hash: null } },
				{ name: 'rpc', value: publicRpc }
			]
		} as unknown as Msg;
		const zh = msgText(moment, 'zh', 'zh-CN');
		expect(zh).toContain('（取自公共 RPC eth.drpc.org 对该区块的追踪）');
		expect(zh).toContain('区块 26,469,550 之后的状态');
		expect(msgText(moment, 'en', 'en')).toContain('the state after block 26,469,550');
	});

	it('confirmations read as blocks on top of it', () => {
		const m = {
			id: { kind: 'MinedConfirmations' },
			slots: [
				{ name: 'n', value: { kind: 'Count', n: '843' } },
				{ name: 'head', value: { kind: 'Block', number: '26470394', hash: null } }
			]
		} as unknown as Msg;
		expect(msgText(m, 'zh', 'zh-CN')).toBe('它之后已有 843 个区块（截至区块 26,470,394）。');
		expect(msgText(m, 'en', 'en')).toBe('843 blocks after it, as of block 26,470,394.');
	});
});
