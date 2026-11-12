import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import OpenInWallet from './components/OpenInWallet.svelte';

const url = 'https://sub3.dev/connect?from=camera#ws%3A%2F%2Frelay.example%23invite-token';
afterEach(() => vi.restoreAllMocks());

test('wallet handoff copies the complete URL and acknowledges success', async () => {
	const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
	const screen = await render(OpenInWallet, { url });
	await screen.getByRole('button', { name: 'Copy link', exact: true }).click();
	expect(write).toHaveBeenCalledWith(url);
	await expect
		.element(screen.getByRole('button', { name: 'Link copied', exact: true }))
		.toBeVisible();
	await expect
		.element(screen.getByRole('status'))
		.toHaveTextContent('Now open your wallet’s browser and paste the link.');
});

test('denied clipboard access shows a selectable link instead of losing the handoff', async () => {
	vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
		new DOMException('Denied', 'NotAllowedError')
	);
	const screen = await render(OpenInWallet, { url });
	await screen.getByRole('button', { name: 'Copy link', exact: true }).click();
	const field = screen.getByRole('textbox', { name: 'Link to open in your wallet' });
	await expect.element(field).toHaveValue(url);
	await expect
		.element(screen.getByRole('status'))
		.toHaveTextContent('Press and hold the link to copy it.');
});
