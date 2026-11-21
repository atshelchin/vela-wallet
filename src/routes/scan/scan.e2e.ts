// Lumen Code end to end without a camera: a case page shows its request as a
// Lumen Code; that canvas is recorded to a video in the browser; the video is
// given to /scan ("Use a recorded video instead"), which decodes it in its
// worker, shows the received text, and opens it in /inspect.
import { expect, test } from '@playwright/test';

test('a request shown as a Lumen Code is received from a recording of it', async ({ page }) => {
	test.setTimeout(90_000);
	await page.goto('/cases/send-eth');
	// The request as signed opens from the reading's raw-data row.
	await expect(async () => {
		const step = page.getByTestId('layer-compare');
		if ((await step.getAttribute('aria-expanded', { timeout: 500 })) === 'false')
			await step.click({ timeout: 500 });
		const row = page.getByTestId('raw-row');
		if ((await row.getAttribute('open', { timeout: 500 })) === null)
			await row.locator('summary').first().click({ timeout: 500 });
		await expect(page.getByTestId('raw-request')).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: 15_000 });
	const request = await page.getByTestId('raw-request').locator('pre').innerText();
	const canvas = page.locator('dialog[open] canvas');
	// The page is prerendered: the button works once it has hydrated.
	await expect(async () => {
		await page.getByTestId('show-lumen').click();
		await expect(canvas).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 15_000 });

	// Six seconds of the animated code, as a WebM, recorded in the page.
	const webm: string = await canvas.evaluate(async (c: HTMLCanvasElement) => {
		const recorder = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' });
		const chunks: Blob[] = [];
		recorder.ondataavailable = (e) => chunks.push(e.data);
		recorder.start(200);
		await new Promise((r) => setTimeout(r, 6000));
		recorder.stop();
		await new Promise((r) => (recorder.onstop = r));
		const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
		let binary = '';
		for (let i = 0; i < bytes.length; i += 0x8000) {
			binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
		}
		return btoa(binary);
	});

	await page.goto('/scan');
	await expect(page.getByRole('button', { name: 'Open the camera' })).toBeVisible();
	// The page is server-rendered: a file given before it has hydrated has no handler yet, so
	// nothing starts. Give it again until the scan starts (the page leaves its intro).
	await expect(async () => {
		await page.getByTestId('scan-file').setInputFiles({
			name: 'code.webm',
			mimeType: 'video/webm',
			buffer: Buffer.from(webm, 'base64')
		});
		await expect(page.getByTestId('scan-page')).not.toHaveAttribute('data-phase', 'intro', {
			timeout: 2000
		});
	}).toPass({ timeout: 20_000 });
	const received = page.getByTestId('scan-received');
	await expect(received).toBeVisible({ timeout: 60_000 });
	await expect(received.locator('pre')).toHaveText(request);
	await expect(received).toContainText('eth_sendTransaction');

	await received.getByRole('button', { name: /Inspect this request/ }).click();
	await expect(page).toHaveURL(/\/inspect#r=/);
});

test('scanning says what happens to the picture before asking for the camera', async ({ page }) => {
	await page.goto('/scan');
	await expect(page.locator('main p').first()).toContainText('never uploaded');
	await expect(page.getByRole('button', { name: 'Open the camera' })).toBeVisible();
	await expect(page.locator('video')).toBeHidden();
});
