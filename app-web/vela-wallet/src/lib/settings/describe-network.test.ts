/**
 * Spec 111 B3 ("typed"): the describe-a-network form's words are the CORE's
 * (`network_describe_form()`), mirrored in the static manifest; and what is
 * wrong with a field is the core's too (`network_describe_issues()`), every
 * key one the form can say.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it } from 'vitest';
import { networkDescribeForm, networkDescribeIssues } from '#lib/core/kernels.ts';
import { resolveSettingsMessages } from '#lib/i18n/engine.server.ts';
import { DESCRIBE_ISSUE_KEYS, DESCRIBE_NETWORK_KEYS } from './messages';

const ok = {
	chainId: '424242',
	name: 'Test Net',
	nativeSymbol: 'TST',
	rpcUrl: 'https://rpc.example',
	explorerUrl: ''
};

describe('the describe-a-network form (spec 111 B3)', () => {
	it('its keys are the core’s: title, body, submit and each label in order', () => {
		const form = networkDescribeForm();
		expect(form.title_key).toBe(DESCRIBE_NETWORK_KEYS.title);
		expect(form.body_key).toBe(DESCRIBE_NETWORK_KEYS.body);
		expect(form.submit_key).toBe(DESCRIBE_NETWORK_KEYS.check);
		expect(form.labels).toEqual([
			{ field: 'chain_id', key: DESCRIBE_NETWORK_KEYS.chainId },
			{ field: 'name', key: DESCRIBE_NETWORK_KEYS.name },
			{ field: 'native_symbol', key: DESCRIBE_NETWORK_KEYS.symbol },
			{ field: 'rpc_url', key: DESCRIBE_NETWORK_KEYS.rpcUrl },
			{ field: 'explorer_url', key: DESCRIBE_NETWORK_KEYS.explorer }
		]);
	});

	it('a whole description has no issue', () => {
		expect(networkDescribeIssues(ok)).toEqual([]);
	});

	it('each field says what is wrong with it, in a key the form carries', () => {
		const said = networkDescribeIssues({
			chainId: '0',
			name: ' ',
			nativeSymbol: 'TOO-LONG-SYMBOL',
			rpcUrl: 'ftp://rpc.example',
			explorerUrl: 'javascript:alert(1)'
		});
		expect(said.map((issue) => issue.field)).toEqual([
			'chain_id',
			'name',
			'native_symbol',
			'rpc_url',
			'explorer_url'
		]);
		for (const issue of said) expect(DESCRIBE_ISSUE_KEYS).toContain(issue.key);
		expect(
			networkDescribeIssues({ ...ok, nativeSymbol: '', rpcUrl: '' }).map((i) => i.key)
		).toEqual([
			'settingsModals.addNetwork.describe.symbolRequired',
			'settingsModals.addNetwork.describe.rpcRequired'
		]);
	});

	it('every issue key resolves to words in en and zh', () => {
		for (const locale of ['en', 'zh'] as const) {
			const words = resolveSettingsMessages(locale).addNetwork.describe;
			for (const key of DESCRIBE_ISSUE_KEYS)
				expect(words.issues[key], `${locale} ${key}`).toBeTruthy();
			expect(words.title, locale).toBeTruthy();
			expect(words.explorer, locale).toBeTruthy();
		}
	});
});
