/**
 * The network picker's search, in the page: "arc" finds Arc and its testnet at once (Elume's own
 * list), the directory's networks join when its list arrives (one request, on focus, never per
 * keystroke), arrow keys and Enter choose, and every state reads in the page's language.
 */
import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import NetworkPicker from './NetworkPicker.svelte';
import { i18n } from '../i18n/index.svelte.ts';
import { simpleOf } from '../i18n/simple/index.ts';
import { chainIndexUrl } from '#lib/hosts.ts';
import { resetDirectory } from './directory.svelte.ts';
import { CHAIN_INDEX_JSON } from './chain-index.fixture.ts';
import type { InspectView, Report } from '#lib/core/inspect.ts';

/** A report whose request names no chain: the picker asks for one. */
const report = {
	facts: [],
	findings: [],
	gist: { items: [], needs_chain: true }
} as unknown as Report;
const view = { chain: '', input: '{"to":"0x1"}', chains: [] } as unknown as InspectView;

let release: () => void = () => {};
let calls: string[] = [];
/** The directory: answers when `release()` is called (or fails, with `fail`). */
function stubDirectory(fail = false) {
	calls = [];
	vi.stubGlobal(
		'fetch',
		vi.fn((input: RequestInfo | URL) => {
			calls.push(String(input instanceof Request ? input.url : input));
			if (fail) return Promise.reject(new TypeError('Failed to fetch'));
			return new Promise<Response>((done) => {
				release = () => done(Response.json(CHAIN_INDEX_JSON));
			});
		})
	);
}

beforeEach(() => {
	resetDirectory();
	localStorage.removeItem('elume.chain.last');
	localStorage.removeItem('elume.chainNames');
});
afterEach(() => vi.unstubAllGlobals());

async function openSearch(lang: 'en' | 'zh') {
	i18n.apply(lang);
	const m = simpleOf(lang).network;
	const onchain = vi.fn();
	const screen = await render(NetworkPicker, { report, view, onchain });
	await page.getByRole('button', { name: m.other }).click();
	const box = page.getByRole('combobox');
	await box.click();
	return { m, onchain, box, screen };
}
const options = () =>
	[...document.querySelectorAll('[role=listbox] [role=option]')].map((o) =>
		o.getAttribute('data-chain')
	);

describe('NetworkPicker: search', () => {
	it('en: "arc" finds Arc and its testnet at once; the directory joins; arrows and Enter choose Arc Network Testnet', async () => {
		stubDirectory();
		const { m, onchain, box } = await openSearch('en');
		// One request, on focus: the whole list, nothing typed in it.
		expect(calls).toEqual([chainIndexUrl]);
		await userEvent.type(box, 'arc');
		// Before the directory answers: Elume's own list, and the loading line.
		await expect.element(page.getByRole('option').first()).toHaveAttribute('data-chain', '5042');
		expect(options()).toEqual(['5042', '5042002']);
		await expect.element(page.getByTestId('network-loading')).toHaveTextContent(m.loading);
		release();
		await expect.element(page.getByRole('option', { name: /ARC Mainnet/ })).toBeVisible();
		expect(options().slice(0, 4)).toEqual(['5042', '5042002', '1243', '1244']);
		expect(document.querySelector('[data-testid=network-loading]')).toBeNull();
		// Still one request after every keystroke.
		await userEvent.type(box, ' ');
		await userEvent.keyboard('{Backspace}');
		expect(calls).toEqual([chainIndexUrl]);
		// The listbox, as a screen reader meets it.
		const input = box.element() as HTMLInputElement;
		expect(input.getAttribute('aria-expanded')).toBe('true');
		const list = document.getElementById(input.getAttribute('aria-controls')!)!;
		expect(list.getAttribute('role')).toBe('listbox');
		expect(input.getAttribute('aria-activedescendant')).toBe(
			list.querySelector('[data-chain="5042"]')!.id
		);
		// Arrow down to the testnet, labelled as one; Enter chooses it.
		await userEvent.keyboard('{ArrowDown}');
		const testnet = list.querySelector('[data-chain="5042002"]')!;
		expect(input.getAttribute('aria-activedescendant')).toBe(testnet.id);
		expect(testnet.getAttribute('aria-selected')).toBe('true');
		expect(testnet.textContent).toMatch(/Arc Testnet/);
		// Elume has Arc Testnet's rules: no hint about Ethereum's.
		expect(document.querySelector('[data-testid=network-rules-hint]')).toBeNull();
		await userEvent.keyboard('{Enter}');
		expect(onchain).toHaveBeenCalledWith({ chain: '5042002', rpc: undefined });
		expect(localStorage.getItem('elume.chain.last')).toBe('5042002');
	});

	it('en: a directory network Elume has no rules for says so on the hint line; a click chooses it, its name kept', async () => {
		stubDirectory();
		const { m, onchain, box } = await openSearch('en');
		release();
		await userEvent.type(box, 'arc test');
		await expect.element(page.getByRole('option', { name: /ARC Testnet/ })).toBeVisible();
		await userEvent.keyboard('{ArrowDown}');
		await expect
			.element(page.getByTestId('network-rules-hint'))
			.toHaveTextContent(m.notRuled('ARC Testnet'));
		await page.getByRole('option', { name: /ARC Testnet/ }).click();
		expect(onchain).toHaveBeenCalledWith({ chain: '1244', rpc: undefined });
		expect(JSON.parse(localStorage.getItem('elume.chainNames')!)).toEqual({
			'1244': 'ARC Testnet'
		});
	});

	it('Escape clears; a chain ID in hex finds its network; a typo finds the closest, said so', async () => {
		stubDirectory();
		const { m, box } = await openSearch('en');
		release();
		await userEvent.type(box, '0x4cef52');
		await expect.element(page.getByRole('option').first()).toHaveAttribute('data-chain', '5042002');
		await userEvent.keyboard('{Escape}');
		expect((box.element() as HTMLInputElement).value).toBe('');
		expect(document.querySelector('[role=listbox]:not([hidden])')).toBeNull();
		await userEvent.type(box, 'robnhood');
		await expect.element(page.getByTestId('network-closest')).toHaveTextContent(m.closest);
		expect(options()[0]).toBe('4663');
	});

	it('is fetched once for the page: a picker opened again searches the same list, asking nothing', async () => {
		stubDirectory();
		const first = await openSearch('en');
		release();
		await userEvent.type(first.box, 'arc');
		await expect.element(page.getByRole('option', { name: /ARC Mainnet/ })).toBeVisible();
		await first.screen.unmount();
		const again = await openSearch('en');
		await userEvent.type(again.box, 'arcadia');
		await expect.element(page.getByRole('option').first()).toHaveAttribute('data-chain', '4278608');
		expect(calls).toEqual([chainIndexUrl]);
	});

	for (const lang of ['en', 'zh'] as const) {
		it(`${lang}: the directory unreachable: Elume's own list is searched, said so, and the chain ID offered`, async () => {
			stubDirectory(true);
			const { m, box } = await openSearch(lang);
			await userEvent.type(box, 'arc');
			await expect
				.element(page.getByTestId('network-directory-failed'))
				.toHaveTextContent(m.unreachable);
			expect(options()).toEqual(['5042', '5042002']);
			// Nothing found: the existing hint, the chain ID field.
			await userEvent.clear(box);
			await userEvent.type(box, 'zzqqxx');
			await expect.element(page.getByTestId('network-no-match')).toHaveTextContent(m.noMatch);
			// A chain ID no list names: offered as typed, and said to run on Ethereum's rules.
			await userEvent.clear(box);
			await userEvent.type(box, '777888');
			await expect
				.element(page.getByRole('option').first())
				.toHaveAttribute('data-chain', '777888');
			await expect
				.element(page.getByTestId('network-rules-hint'))
				.toHaveTextContent(m.notRuled(`${m.chainId} 777888`));
			if (lang === 'zh') {
				// No English prose: only the product's name and "链 ID", as everywhere in zh.
				const said = [...document.querySelectorAll('[data-testid=network-picker] .hint')]
					.map((p) => p.textContent ?? '')
					.join(' ')
					.replace(/Elume|\bID\b/g, '');
				expect(said).not.toMatch(/[A-Za-z]{2,}/);
			} else {
				const said = document.querySelector('[data-testid=network-picker]')!.textContent ?? '';
				expect(said).not.toMatch(/[一-鿿]/);
			}
		});

		it(`${lang}: still loading: Elume's own list already answers, and says the rest is on its way`, async () => {
			stubDirectory();
			const { m, box } = await openSearch(lang);
			await userEvent.type(box, 'kaia');
			expect(options()).toEqual(['8217', '1001']);
			await expect.element(page.getByTestId('network-loading')).toHaveTextContent(m.loading);
			release();
			await expect.element(page.getByTestId('network-loading')).not.toBeInTheDocument();
		});
	}
});
