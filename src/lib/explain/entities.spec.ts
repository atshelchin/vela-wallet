// Entities are written as tokens: a role error cannot be written, and the
// role grammar refuses a token used in a role it does not have.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { entitiesOf, entityProblems, substitute } from './entities.ts';
import { evidenceOf, gistOf } from './evidence.ts';

const snapshot = (name: string) => {
	const report = JSON.parse(
		readFileSync(new URL(`../ui/showcase/snapshots/${name}.json`, import.meta.url), 'utf8')
	).report;
	const items = evidenceOf(report);
	return entitiesOf(gistOf(report, items).points, items);
};
const rules = (name: string, text: string, locale: 'en' | 'zh' | 'zh-TW' = 'en') =>
	entityProblems(text, snapshot(name), locale).map((p) => p.rule);

describe('the entity table', () => {
	it('gives each address one token, with every role it has', () => {
		const revoke = snapshot('safe-revoke');
		const token = revoke.find((e) => e.roles.includes('asset'))!;
		expect(token.roles).toEqual(['target', 'asset']);
		expect(token.display).toEqual({ en: 'LBTC', zh: 'LBTC', 'zh-TW': 'LBTC' });
		expect(revoke.find((e) => e.roles.includes('spender'))?.token).toBe('party_2');
	});

	it('substitutes the display form, and a name only from its owner', () => {
		const userop = snapshot('userop');
		expect(substitute('{{asset}} ({{asset.name}}) goes to {{party}}.', userop, 'en')).toBe(
			'USDC (FiatTokenProxy) goes to 0x1da3f8f8ab86C4e9d341A1287cdc1cb6d56398a9.'
		);
	});

	it('does not double "your account" in Chinese', () => {
		const you = snapshot('safe-revoke').find((e) => e.display.zh === '你的账户')!;
		expect(substitute(`它会把{{${you.token}}}的账户代码换掉。`, [you], 'zh')).toBe(
			'它会把你的账户代码换掉。'
		);
		expect(substitute(`它會把{{${you.token}}}的帳戶程式碼換掉。`, [you], 'zh-TW')).toBe(
			'它會把你的帳戶程式碼換掉。'
		);
	});
});

describe('role errors the blind test found, and constructed swaps', () => {
	it.each([
		// (a) the spender as the contract the approve is called on
		['safe-revoke', 'zh', '对 {{party_2}} 调用 approve，把它的额度设为 0。'],
		// (b) the token contract's name given to the recipient
		['userop', 'zh', '接收方 {{party}} 的源码自称 {{asset.name}}。'],
		['userop', 'zh', '接收这笔 USDC 的合约，源码自称 {{asset.name}}。'],
		// token ↔ spender
		['curve-dns-approve-2022', 'en', 'This lets {{asset}} spend your USDC.'],
		['uniswapx-order', 'en', 'You are selling {{party}} for at least the WETH shown.'],
		// signer ↔ account (a Safe)
		['bybit-2025', 'en', 'The call runs the code of {{party}} as {{signer}} itself.'],
		// recipient ↔ via
		['userop', 'en', 'This USDC goes through {{party}} on its way to another address.'],
		// delegate ↔ scope
		['venus-update-delegate-2025', 'en', 'This lets {{scope}} act for your account at {{party}}.'],
		// the spender given the called contract's code
		[
			'curve-dns-approve-2022',
			'en',
			'{{party}} is a contract, and its code decides what the call does.'
		],
		// which contract is not said
		['safe-revoke', 'zh', '这个合约没有可查的源码。'],
		// spender ↔ token, in a revoke
		['safe-revoke', 'en', "This revokes the permission {{party}} has over the Safe's LBTC."],
		// The same role errors in Taiwan Chinese.
		['safe-revoke', 'zh-TW', '對 {{party_2}} 呼叫 approve，把它的額度設為 0。'],
		['bybit-2025', 'zh-TW', '這個呼叫以 {{signer}} 自己的身分執行 {{party}} 的程式碼。'],
		['userop', 'zh-TW', '這筆 USDC 透過 {{party}} 轉到另一個地址。'],
		['venus-update-delegate-2025', 'zh-TW', '這讓 {{scope}} 在 {{party}} 代表你的帳戶行事。'],
		['safe-revoke', 'zh-TW', '這個合約沒有可查的原始碼。']
	])('%s %s: %j is refused', (name, locale, text) =>
		expect(rules(name, text, locale as 'en' | 'zh' | 'zh-TW')).toContain('role_confused')
	);

	it.each([
		['safe-revoke', 'zh', '这是撤销授权：收回 {{party_2}} 动用 {{account}} 的 LBTC 的权限。'],
		['userop', 'zh', '这笔 USDC 会转给 {{party}}。'],
		['venus-update-delegate-2025', 'en', 'This lets {{party}} act for your account at {{scope}}.'],
		['bybit-2025', 'en', 'The call runs the code of {{party}} as {{account}} itself.'],
		['userop', 'en', 'The USDC contract {{asset}} is one whose source calls it {{asset.name}}.'],
		['safe-revoke', 'zh-TW', '這是撤銷授權：撤銷 {{party_2}} 動用 {{account}} 的 LBTC 的權限。'],
		['userop', 'zh-TW', '這筆 USDC 會轉給 {{party}}。'],
		['venus-update-delegate-2025', 'zh-TW', '這讓 {{party}} 在 {{scope}} 代表你的帳戶行事。'],
		['bybit-2025', 'zh-TW', '這個呼叫以 {{account}} 自己的身分執行 {{party}} 的程式碼。']
	])('%s %s: %j passes', (name, locale, text) =>
		expect(rules(name, text, locale as 'en' | 'zh' | 'zh-TW')).toEqual([])
	);

	it('refuses a raw address or a contract name written as text', () => {
		expect(rules('userop', 'It goes to 0x1da3f8f8ab86C4e9d341A1287cdc1cb6d56398a9.')).toContain(
			'raw_address'
		);
		expect(rules('userop', "The token's source calls it FiatTokenProxy.")).toContain('raw_name');
		expect(rules('userop', 'It goes to {{nobody}}.')).toContain('unknown_token');
	});
});

describe('readable English around a phrase-like name (Venus en)', () => {
	it("refuses {{party}}'s when {{party}} reads as a phrase", () => {
		const venus = snapshot('venus-update-delegate-2025');
		// Core round 25: a source's name reads as the name, never as a phrase around it.
		expect(venus.filter((e) => e.name?.kind === 'ContractName' && / /.test(e.display.en))).toEqual(
			[]
		);
		const phrase = venus.find((e) => / /.test(e.display.en) && e.kind !== 'you');
		if (!phrase) return;
		expect(
			entityProblems(`It is not in {{${phrase.token}}}'s function list.`, venus, 'en').map(
				(p) => p.rule
			)
		).toContain('possessive_phrase');
	});
});

describe('a source name said twice (Venus zh)', () => {
	it('reads once', () => {
		const venus = snapshot('venus-update-delegate-2025');
		// Core round 25: a source's name is the display itself, its basis typed beside it.
		const named = venus.find((e) => e.name?.kind === 'ContractName');
		if (!named) return;
		expect(named.display.zh).toBe(named.name!.text);
		const out = substitute(`{{${named.token}}}（源码自称 {{${named.token}.name}}）里`, venus, 'zh');
		expect(out).toBe(`${named.display.zh}里`);
	});
});
