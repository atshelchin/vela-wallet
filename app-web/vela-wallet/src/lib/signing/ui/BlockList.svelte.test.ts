import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import BlockList from './BlockList.svelte';
import type { Block } from '../model';

const ADDRESS = '0xABaBaBaBABabABabAbABAbABababababaBABaBaB';

const party: Block = { kind: 'party', label: 'To', name: '0xABaBaB…aBABaB', address: ADDRESS };
const quiet: Block = {
	kind: 'verdict',
	landed: true,
	rooms: [],
	inner: [{ kind: 'balances', title: 'Balance changes', rows: [], note: 'No asset changes' }]
};
const moving: Block = {
	kind: 'verdict',
	landed: true,
	rooms: [],
	inner: [
		{
			kind: 'balances',
			title: 'Balance changes',
			rows: [{ symbol: 'xDAI', delta: '−0.1', tone: 'neutral' }],
			note: undefined
		}
	]
} as Block;

describe('BlockList, spec 110 (a multisig proposal’s short sheet)', () => {
	it('compact: an unnamed address once, and nothing moving as one line', async () => {
		const screen = render(BlockList, { props: { blocks: [party, quiet], compact: true } });
		const text = document.body.textContent ?? '';
		expect(text).toContain('0xABaBaB…aBABaB');
		expect(text).not.toContain(ADDRESS.slice(10, 30));
		expect(document.querySelector('[data-testid="balances-line"]')?.textContent).toContain(
			'No asset changes'
		);
		expect(text).not.toContain('Balance changes');
		await screen.unmount();
	});

	it('compact with something moving: still the card', async () => {
		const screen = render(BlockList, { props: { blocks: [moving], compact: true } });
		expect(document.querySelector('[data-testid="balances-line"]')).toBeNull();
		expect(document.body.textContent).toContain('Balance changes');
		await screen.unmount();
	});

	it('not compact (the signing sheet): as it always was', async () => {
		const screen = render(BlockList, { props: { blocks: [party, quiet] } });
		const text = document.body.textContent ?? '';
		expect(text).toContain('Balance changes');
		expect(document.querySelector('[data-testid="balances-line"]')).toBeNull();
		await screen.unmount();
	});
});
