/**
 * "Approve with AirKeys" in a browser (spec 110 I4), the core's wasm for
 * real: the code screen (who is asked, the code drawn, the eight digits, the
 * speeds), the camera's screen and its refusal (the camera only on its own
 * screen, opened by the press), the five-minute wait and "Start again" (a
 * new request), a transaction too large for a code, Cancel.
 */
import { tick } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import { loadCore } from '#lib/core/client.ts';
import { MULTISIG_SHAPE, type MultisigMessages } from '../messages';
import type { OutsideSessionOutcome } from '../generated/OutsideSessionOutcome';
import AirKeysApprove from './AirKeysApprove.svelte';
import type { AirKeysRequest } from './signing.svelte';

const words = {
	scan: 'Scan AirKeys',
	scanTitle: 'Scan AirKeys',
	scanLine: 'On the phone, show your accounts.',
	pickTitle: 'Pick an account',
	account: 'AirKeys #{{index}}',
	notAccounts: "That code isn't an AirKeys accounts code.",
	noEvm: 'That code has no EVM account.',
	approve: 'Approve with AirKeys',
	askLine: 'Scan with {{account}}',
	codeLabel: 'The request, as a code',
	digitsLabel: 'The phone shows',
	speed: 'Speed',
	slow: 'Slow',
	fast: 'Fast',
	ultra: 'Ultra',
	scanAnswer: 'Scan the answer',
	showCode: 'Show the code again',
	filmLine: 'Scan the answer on the phone',
	reading: 'Reading… {{percent}}%',
	notAnswer: "That code isn't an answer.",
	otherRequest: 'That answer is for another request.',
	noMatch: "That answer doesn't match.",
	timedOut: "Time's up. Nothing was approved.",
	startAgain: 'Start again',
	tooLarge: 'Too large to show as a code.',
	cannot: "This can't be shown as a code.",
	cameraAnswer: 'Allow the camera to read the answer.',
	cameraCode: 'Allow the camera to read the code.',
	cameraPaused: 'The camera is off.',
	noCamera: 'No camera found.',
	insecure: 'The camera needs a secure page.',
	cameraFailed: "The camera didn't open.",
	tryAgain: 'Try again',
	cancel: 'Cancel',
	close: 'Close'
};
const m = { ...MULTISIG_SHAPE, airkeys: words } as MultisigMessages;

const OWNER = { index: 0, address: '0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158' };
/** AirKeys' vector `safeTokenTransfer`: 100 USDC on Ethereum, digits 795ac3d2. */
const TX = {
	to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
	value: '0',
	data: '0xa9059cbb0000000000000000000000008617e340b3d01fa5f11f306f4090fd50e238070d0000000000000000000000000000000000000000000000000000000005f5e100',
	operation: 0,
	safeTxGas: '0',
	baseGas: '0',
	gasPrice: '0',
	gasToken: '0x0000000000000000000000000000000000000000',
	refundReceiver: '0x0000000000000000000000000000000000000000',
	nonce: '7'
};

function request(tx: unknown = TX): { request: AirKeysRequest; outcomes: OutsideSessionOutcome[] } {
	const outcomes: OutsideSessionOutcome[] = [];
	return {
		outcomes,
		request: {
			chainId: 1,
			safe: '0x4F2083f5fBede34C2714aFfb3105539775f7FE64',
			tx,
			safeTxHash: '0x795ac3d267f0ba3277ca5358234e5942ab5fb7db614cc11b5389c078840cbbb7',
			account: OWNER,
			settle: (o) => outcomes.push(o)
		}
	};
}

beforeAll(async () => {
	await loadCore();
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	document.body.innerHTML = '';
});

describe('Approve with AirKeys', () => {
	it('shows who is asked, the code filling the screen and the digits the phone shows', async () => {
		const { request: r } = request();
		const screen = render(AirKeysApprove, { m, request: r });
		await expect
			.element(screen.getByRole('dialog', { name: 'Scan with AirKeys #0' }))
			.toBeVisible();
		await expect.element(screen.getByText(OWNER.address)).toBeVisible();
		await expect.element(screen.getByTestId('airkeys-digits')).toHaveTextContent('795ac3d2');
		await vi.waitFor(() => {
			const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="airkeys-code"]')!;
			expect(canvas.width).toBeGreaterThan(100);
		});
		// Fast at first; another speed is kept for the next code
		await expect
			.element(screen.getByRole('button', { name: 'Fast' }))
			.toHaveAttribute('aria-pressed', 'true');
		await screen.getByRole('button', { name: 'Slow' }).click();
		expect(localStorage.getItem('vela.lumen.speed')).toBe('slow');
		localStorage.removeItem('vela.lumen.speed');
	});

	it('opens the camera only on "Scan the answer", and says when it is refused', async () => {
		const asked = vi
			.spyOn(navigator.mediaDevices, 'getUserMedia')
			.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
		const { request: r } = request();
		const screen = render(AirKeysApprove, { m, request: r });
		await expect.element(screen.getByTestId('airkeys-digits')).toBeVisible();
		expect(asked).not.toHaveBeenCalled();
		await screen.getByRole('button', { name: 'Scan the answer' }).click();
		await expect.element(screen.getByText('Allow the camera to read the answer.')).toBeVisible();
		await expect.element(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
		expect(asked).toHaveBeenCalledTimes(1);
		await screen.getByRole('button', { name: 'Try again' }).click();
		await vi.waitFor(() => expect(asked).toHaveBeenCalledTimes(2));
		await screen.getByRole('button', { name: 'Show the code again' }).click();
		await expect.element(screen.getByTestId('airkeys-digits')).toBeVisible();
	});

	it('ends the wait after five minutes; "Start again" is a new request', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		const { request: r, outcomes } = request();
		const screen = render(AirKeysApprove, { m, request: r });
		await expect.element(screen.getByTestId('airkeys-digits')).toBeVisible();
		vi.advanceTimersByTime(299_000);
		await tick();
		await expect.element(screen.getByTestId('airkeys-digits')).toBeVisible();
		vi.advanceTimersByTime(2_000);
		await expect.element(screen.getByText("Time's up. Nothing was approved.")).toBeVisible();
		expect(document.querySelector('[data-testid="airkeys-code"]')).toBeNull();
		await screen.getByRole('button', { name: 'Start again' }).click();
		await expect.element(screen.getByTestId('airkeys-digits')).toHaveTextContent('795ac3d2');
		expect(outcomes).toEqual([]);
	});

	it('does not show a request too large for a code, and cuts nothing', async () => {
		const { request: r, outcomes } = request({ ...TX, data: `0x${'ab'.repeat(600_000)}` });
		const screen = render(AirKeysApprove, { m, request: r });
		await expect.element(screen.getByText('Too large to show as a code.')).toBeVisible();
		expect(document.querySelector('[data-testid="airkeys-code"]')).toBeNull();
		await screen.getByRole('button', { name: 'Close' }).click();
		expect(outcomes).toEqual([{ kind: 'cancelled' }]);
	});

	it('Escape ends the ask with nothing approved', async () => {
		const { request: r, outcomes } = request();
		const screen = render(AirKeysApprove, { m, request: r });
		await expect.element(screen.getByTestId('airkeys-digits')).toBeVisible();
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		await vi.waitFor(() => expect(outcomes).toEqual([{ kind: 'cancelled' }]));
	});
});
