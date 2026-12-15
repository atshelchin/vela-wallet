/**
 * Spec 112: the Keys block's changes as a person sees them — closed before
 * the wallet is saved, the review's one accent button that signs, an Update
 * only on a network that needs one, and a row's own Remove / Replace.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import { loadCore } from '#lib/core/client.ts';
import type { KeyChangeView } from '../key-change-model';
import type { WalletKeyRowModel, WalletKeysModel } from '../model';
import KeyChangePanel, { type KeyChangeActions } from './KeyChangePanel.svelte';
import KeysBlock from './KeysBlock.svelte';

beforeAll(() => loadCore());

const actions = (): KeyChangeActions => ({
	startAdd: vi.fn(),
	startThreshold: vi.fn(),
	startMigrate: vi.fn(),
	startRemove: vi.fn(),
	startReplace: vi.fn(),
	setName: vi.fn(),
	setThreshold: vi.fn(),
	submitDraft: vi.fn(),
	cancel: vi.fn(),
	confirm: vi.fn(),
	update: vi.fn(),
	updateNext: vi.fn(),
	retry: vi.fn(),
	recheckDoor: vi.fn()
});

const rowWords = { remove: 'Remove', replace: 'Replace' };

describe('before the wallet is saved to Ethereum', () => {
	it('says keys change once it is, and offers nothing to press', () => {
		const view: KeyChangeView = {
			rowWords,
			closed: 'Keys can change once this wallet is saved to Ethereum.'
		};
		const screen = render(KeyChangePanel, { props: { view, actions: actions() } });
		expect(screen.container.querySelector('[data-testid="key-change-closed"]')?.textContent).toBe(
			'Keys can change once this wallet is saved to Ethereum.'
		);
		expect(screen.container.querySelectorAll('button')).toHaveLength(0);
	});
});

describe('the review', () => {
	const view: KeyChangeView = {
		rowWords,
		review: {
			lines: [
				'Add key «Tablet» · Signatures needed: 2 of 3',
				'Made on Ethereum first, signed by 1 of the current keys.'
			],
			confirm: 'Change on Ethereum',
			cancel: 'Cancel',
			signing: false,
			disabled: false
		}
	};

	it('states the change whole, then signs with the one accent button', async () => {
		const act = actions();
		const screen = render(KeyChangePanel, { props: { view, actions: act } });
		const review = screen.container.querySelector('[data-testid="key-review"]');
		expect(review?.textContent).toContain('Add key «Tablet» · Signatures needed: 2 of 3');
		const confirm = screen.container.querySelector<HTMLButtonElement>(
			'[data-testid="key-confirm"]'
		);
		expect(confirm?.classList.contains('value')).toBe(true);
		confirm?.click();
		expect(act.confirm).toHaveBeenCalledTimes(1);
		// Nothing else on the review wears the accent.
		expect(screen.container.querySelectorAll('button.value')).toHaveLength(1);
	});

	it('cannot be confirmed while SignThis is still being checked', () => {
		const screen = render(KeyChangePanel, {
			props: { view: { ...view, review: { ...view.review!, disabled: true } }, actions: actions() }
		});
		expect(
			screen.container.querySelector<HTMLButtonElement>('[data-testid="key-confirm"]')?.disabled
		).toBe(true);
	});

	it('shows a refusal in place of a review', () => {
		const screen = render(KeyChangePanel, {
			props: {
				view: {
					rowWords,
					draft: {
						kind: 'threshold',
						title: 'Change signatures needed',
						choices: [{ value: 1, label: 'Signatures needed: 1 of 2' }],
						threshold: 1,
						submit: 'Change signatures needed',
						cancel: 'Cancel',
						canSubmit: true,
						opensSignThis: false,
						working: false,
						refusal: 'That changes nothing.'
					}
				},
				actions: actions()
			}
		});
		expect(screen.container.querySelector('[data-testid="key-refusal"]')?.textContent).toBe(
			'That changes nothing.'
		);
		expect(screen.container.querySelector('[data-testid="key-review"]')).toBeNull();
	});
});

describe('the networks', () => {
	it('offers an Update only where the plan needs one, and it signs there', () => {
		const act = actions();
		const row = (chainId: number, update: boolean, status: string) => ({
			chainId,
			name: `Chain ${chainId}`,
			status,
			tone: update ? ('needs' as const) : ('ok' as const),
			update,
			updating: false,
			disabled: false
		});
		const view: KeyChangeView = {
			rowWords,
			networks: {
				title: 'Networks',
				update: 'Update',
				rows: [
					row(1, false, 'In step'),
					row(8453, true, 'Needs updating'),
					{
						...row(56, true, 'Needs updating'),
						foundingSign: 'Not deployed here yet: the founding keys sign this update.'
					},
					row(42161, false, 'Not deployed')
				]
			}
		};
		const screen = render(KeyChangePanel, { props: { view, actions: act } });
		const updates = [...screen.container.querySelectorAll<HTMLButtonElement>('button.value')];
		expect(updates.map((b) => b.dataset.testid)).toEqual(['key-update-8453', 'key-update-56']);
		expect(screen.container.querySelector('li[data-chain="1"]')?.textContent).toContain('In step');
		expect(screen.container.querySelector('li[data-chain="56"]')?.textContent).toContain(
			'the founding keys sign this update'
		);
		updates[0].click();
		expect(act.update).toHaveBeenCalledWith(8453);
	});
});

describe('a key row on Ethereum', () => {
	it('says founding or added, and its Remove asks about that owner', () => {
		const act = actions();
		const row: WalletKeyRowModel = {
			name: 'Laptop',
			holderFallback: 'Built-in passkey',
			fingerprint: 'c3c3…c3c3',
			pills: [],
			pillRoom: [],
			details: [],
			key: {
				name: 'Laptop',
				authenticator_attachment: '',
				transports: '',
				confirmed: true,
				synced: true,
				synced_known: true,
				aaguid: '',
				provider_name: '',
				method: 'platform',
				kind: 'platform'
			},
			owner: { owner: '0xaaaa', origin: 'Added later', remove: true, replace: true }
		};
		const model: WalletKeysModel = {
			title: 'Keys',
			count: '1',
			loading: false,
			asking: false,
			rows: [row],
			copy: { action: 'Copy', done: 'Copied' },
			change: { rowWords, needed: 'Signatures needed: 1 of 2' }
		};
		const screen = render(KeysBlock, { props: { model, actions: act } });
		expect(screen.container.querySelector('[data-testid="keys-needed"]')?.textContent?.trim()).toBe(
			'Signatures needed: 1 of 2'
		);
		expect(screen.container.querySelector('[data-testid="key-owner"]')?.textContent).toContain(
			'Added later'
		);
		screen.container.querySelector<HTMLButtonElement>('[data-testid="key-remove"]')?.click();
		expect(act.startRemove).toHaveBeenCalledWith('0xaaaa');
	});
});
