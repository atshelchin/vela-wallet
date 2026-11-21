/**
 * The arguments table: in `full` mode (a step's digest) an address is shown whole, never
 * shortened, and a tap copies it; the compact table keeps its short form.
 */
import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ArgTable from './ArgTable.svelte';

const SPENDER = '0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881';
const args = [{ name: 'spender', ty: 'address', value: SPENDER, named: 'Curve' }];

describe('ArgTable', () => {
	it('full: the whole address, copyable', async () => {
		render(ArgTable, { args, full: true });
		const button = page.getByTestId('arg-address');
		await expect.element(button).toHaveTextContent(SPENDER);
		expect(button.element().tagName).toBe('BUTTON');
	});
	it('compact: the short form', async () => {
		render(ArgTable, { args });
		await expect.element(page.getByTestId('arg-table')).not.toHaveTextContent(SPENDER);
	});
});
