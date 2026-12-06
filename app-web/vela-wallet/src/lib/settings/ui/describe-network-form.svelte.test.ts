/**
 * Spec 111 B3: the describe-a-network form, with the core's own rule for what
 * is wrong with a field. A field says its error once it holds something; a
 * press with anything wrong says every field's and sends nothing; a whole
 * description goes as typed, trimmed. The RPC is the wizard's to word.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import '#lib/tokens/tokens.css';
import { loadCore } from '#lib/core/client.ts';
import type { DescribeNetworkWords } from '../messages';
import DescribeNetworkForm from './DescribeNetworkForm.svelte';

beforeAll(() => loadCore());

const ISSUE = (leaf: string) => `settingsModals.addNetwork.describe.${leaf}`;
const WORDS: DescribeNetworkWords = {
	title: 'Describe the network',
	body: 'Vela doesn’t look networks up.',
	chainId: 'Chain ID',
	name: 'Name',
	symbol: 'Symbol',
	rpcUrl: 'RPC URL',
	explorer: 'Explorer (optional)',
	check: 'Check compatibility',
	issues: Object.fromEntries(
		[
			'chainIdInvalid',
			'nameRequired',
			'symbolRequired',
			'symbolInvalid',
			'rpcRequired',
			'rpcInvalid',
			'explorerInvalid'
		].map((leaf) => [ISSUE(leaf), `«${leaf}»`])
	)
};

function drawn() {
	const ondescribe = vi.fn();
	const screen = render(DescribeNetworkForm, { props: { words: WORDS, ondescribe } });
	const input = (field: string) =>
		screen.container.querySelector(`input[data-field="${field}"]`) as HTMLInputElement;
	const error = (field: string) =>
		screen.container.querySelector(`[data-testid="describe-error-${field}"]`)?.textContent ?? null;
	const check = () =>
		screen.container.querySelector('[data-testid="describe-network-check"]') as HTMLButtonElement;
	return { screen, ondescribe, input, error, check };
}

describe('the describe-a-network form', () => {
	it('draws the core’s title and body, and says nothing before anything is typed', () => {
		const { screen, error } = drawn();
		expect(screen.container.textContent).toContain(WORDS.title);
		expect(screen.container.textContent).toContain(WORDS.body);
		expect(error('chain_id')).toBeNull();
	});

	it('a field says its error once it holds something', async () => {
		const { input, error } = drawn();
		await userEvent.type(input('chain_id'), 'abc');
		expect(error('chain_id')).toBe('«chainIdInvalid»');
		await userEvent.type(input('explorer_url'), 'ftp://x');
		expect(error('explorer_url')).toBe('«explorerInvalid»');
		expect(error('name')).toBeNull();
		// The RPC is the wizard's to word (its "no RPC" stop and its own field).
		await userEvent.type(input('rpc_url'), 'ftp://x');
		expect(error('rpc_url')).toBeNull();
	});

	it('a press with something wrong says every field’s, and sends nothing', async () => {
		const { check, error, ondescribe } = drawn();
		check().click();
		await Promise.resolve();
		expect(error('chain_id')).toBe('«chainIdInvalid»');
		expect(error('name')).toBe('«nameRequired»');
		expect(error('native_symbol')).toBe('«symbolRequired»');
		expect(error('rpc_url')).toBeNull();
		expect(error('explorer_url')).toBeNull();
		expect(ondescribe).not.toHaveBeenCalled();
	});

	it('no RPC given: the description still goes — the check asks for one in its own words', async () => {
		const { input, check, ondescribe } = drawn();
		await userEvent.type(input('chain_id'), '424242');
		await userEvent.type(input('name'), 'Test Net');
		await userEvent.type(input('native_symbol'), 'TST');
		check().click();
		expect(ondescribe).toHaveBeenCalledWith(expect.objectContaining({ rpc_url: '' }));
	});

	it('a whole description goes as typed, trimmed — the check that follows decides', async () => {
		const { input, check, ondescribe } = drawn();
		await userEvent.type(input('chain_id'), '424242');
		await userEvent.type(input('name'), ' Test Net ');
		await userEvent.type(input('native_symbol'), 'TST');
		await userEvent.type(input('rpc_url'), 'https://rpc.example');
		check().click();
		expect(ondescribe).toHaveBeenCalledWith({
			chain_id: 424242,
			name: 'Test Net',
			native_symbol: 'TST',
			rpc_url: 'https://rpc.example',
			explorer_url: ''
		});
	});
});
