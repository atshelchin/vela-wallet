// The person: given what an agent hands them — a SignThis link, or the page and a block of text to
// paste — they open it in a browser (headless Chromium), read it, confirm (or decline), let their
// passkey sign, and copy the answer the page shows, exactly as it is shown.
//
// Their passkeys live in a virtual authenticator (Chrome DevTools Protocol, WebAuthn domain),
// saved between runs in <state>/passkeys.json, so a passkey made in one run signs in the next —
// as a person's passkey provider keeps them.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { STATE } from './config.mjs';

export const KEYS_FILE = join(STATE, 'passkeys.json');

const loadKeys = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
function saveKeys(file, keys) {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, `${JSON.stringify(keys, null, 2)}\n`);
}

/** The page's visible text, trimmed, as the person reads it. */
async function visibleText(page) {
	const text = await page.evaluate(() => {
		const body = document.body.cloneNode(true);
		for (const menu of body.querySelectorAll('select')) menu.remove(); // the language menu
		document.documentElement.append(body);
		const out = body.innerText;
		body.remove();
		return out;
	});
	return text.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Opens `url`, signs (or declines), returns { answer, shown } — `answer` is the text in the page's
 * answer box, `shown` what the page showed before the decision. With `paste`, the page is opened
 * without a request and `paste` is pasted into it (CHANNELS.md §4).
 */
export async function userSign(url, { decline = false, paste = null, timeoutMs = 120_000, keysFile = KEYS_FILE, log = () => {} } = {}) {
	const browser = await chromium.launch({ headless: process.env.HEADED !== '1' });
	try {
		const context = await browser.newContext({ locale: 'en-US' });
		const page = await context.newPage();
		const cdp = await context.newCDPSession(page);
		await cdp.send('WebAuthn.enable');
		const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
			options: {
				protocol: 'ctap2',
				transport: 'internal',
				hasResidentKey: true,
				hasUserVerification: true,
				isUserVerified: true,
				automaticPresenceSimulation: true
			}
		});
		for (const credential of loadKeys(keysFile)) await cdp.send('WebAuthn.addCredential', { authenticatorId, credential });

		// A browser cannot open an app's scheme (`signthis://…`) here: keep the page where it is.
		await page.route(/^signthis(-[a-z0-9]+)?:/, (route) => route.abort());
		await page.goto(url);

		if (paste !== null) {
			await page.getByRole('button', { name: 'Or paste a request as text' }).or(page.getByRole('link', { name: 'Or paste a request as text' })).click({ timeout: 15_000 });
			await page.getByRole('textbox').first().fill(paste);
			await page.getByRole('button', { name: 'Read the request' }).click();
		}

		const confirm = page.getByRole('button', { name: /^(Sign|Create passkey)$/ });
		const result = page.locator('textarea.answer');
		await confirm.or(result).first().waitFor({ timeout: 30_000 });
		const shown = await visibleText(page);
		log(shown);

		if (await confirm.isVisible()) {
			if (decline) {
				await page.getByRole('button', { name: 'Do not sign' }).click();
			} else {
				const boxes = page.getByRole('checkbox');
				for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
				await confirm.click();
			}
		}
		await result.waitFor({ state: 'attached', timeout: timeoutMs });
		await page.waitForFunction(() => document.querySelector('textarea.answer')?.value.length > 0, null, { timeout: timeoutMs });
		const answer = await result.inputValue();

		const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
		const kept = loadKeys(keysFile).filter((k) => !credentials.some((c) => c.credentialId === k.credentialId));
		saveKeys(keysFile, [...kept, ...credentials]);
		return { answer, shown };
	} finally {
		await browser.close();
	}
}
