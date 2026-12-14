// End to end: the page budgets. Empty, /inspect is one action (get the raw
// request in): at most 60 characters of Chinese or 35 English words in
// `main` besides the one quiet line "How do I copy the request from my wallet?"
// (itself at most 12 characters or 10 words), exactly six things to press (the
// box, Scan, that line, where the data goes, the examples, Advanced settings;
// Inspect is off while the box is empty), and
// the whole page on one phone screen with both buttons in view. Signed out,
// the header holds four things and the account page under 100 characters.
import { expect, test, type Page } from '@playwright/test';
import { json, network } from './e2e-helpers.ts';
import { HOSTS } from '../../lib/hosts.ts';

/** What the audit counts as something to press. */
const INTERACTIVE =
	'a[href], button:not([disabled]), input:not([type=hidden]), textarea, select, summary, [tabindex]:not([tabindex="-1"])';

async function measure(page: Page, root: string) {
	return page.evaluate(
		([root, selector]) => {
			const el = document.querySelector(root) as HTMLElement;
			// The wallet guide's one line is counted on its own (its body opens only on asking).
			const guide =
				(el.querySelector('[data-testid="wallet-guide-toggle"]') as HTMLElement | null)
					?.innerText ?? '';
			const text = el.innerText.replace(guide, ' ');
			const visible = (e: Element) => {
				const r = e.getBoundingClientRect();
				const s = getComputedStyle(e);
				return r.width > 0 && r.height > 0 && s.visibility !== 'hidden';
			};
			const shown = [...el.querySelectorAll(selector)].filter(visible);
			return {
				chars: text.replace(/\s/g, '').length,
				words: text.split(/\s+/).filter(Boolean).length,
				interactive: shown.length,
				guideChars: guide.replace(/\s/g, '').length,
				guideWords: guide.split(/\s+/).filter(Boolean).length,
				names: shown.map(
					(e) => `${e.tagName.toLowerCase()}:${(e as HTMLElement).innerText?.trim().slice(0, 20)}`
				),
				doc: document.documentElement.scrollHeight,
				viewport: innerHeight
			};
		},
		[root, INTERACTIVE] as const
	);
}

/** sub3's sandbox, as this server reports it locally (fixed here: no test reads the real one). */
const SANDBOX = {
	billing: 'sandbox',
	sub3: { site: 'elume', product: 'elume', loginUrl: 'https://sub3.dev/login' },
	ai: {
		enabled: true,
		provider: 'OpenRouter',
		writer: 'vendor/writer-1',
		verifier: 'vendor/checker-1'
	},
	prices: { unit: 'point', perRequest: 1, planPoints: 300, sameRequestHours: 24 },
	hosts: HOSTS
};

/** Each locale's words the checks look for, and its reading budget (characters or words). */
const L = {
	en: {
		advanced: 'Advanced settings',
		clear: 'Clear',
		privacyTitle: 'Where your data goes',
		title: 'Inspect a signature request',
		privacy: 'Where your data goes',
		signIn: 'Sign in with sub3',
		unit: 'words',
		main: 35,
		guide: 10,
		account: null
	},
	zh: {
		advanced: '高级设置',
		clear: '清空',
		privacyTitle: '数据去向',
		title: '检查签名请求',
		privacy: '数据去向',
		signIn: '用 sub3 登录',
		unit: 'chars',
		main: 60,
		guide: 12,
		account: 100
	},
	'zh-TW': {
		advanced: '進階設定',
		clear: '清除',
		privacyTitle: '你的資料去了哪裡',
		title: '檢查簽名請求',
		privacy: '你的資料去了哪裡',
		signIn: '用 sub3 登入',
		unit: 'chars',
		main: 60,
		guide: 12,
		account: 100
	},
	'zh-HK': {
		advanced: '進階設定',
		clear: '清除',
		privacyTitle: '你的資料去向',
		title: '檢查簽名請求',
		privacy: '你的資料去向',
		signIn: '用 sub3 登入',
		unit: 'chars',
		main: 60,
		guide: 12,
		account: 100
	},
	// Russian runs longer than English: the same screen, about a third more words.
	// Portuguese runs longer than English too.
	'pt-BR': {
		advanced: 'Configurações avançadas',
		clear: 'Limpar',
		privacyTitle: 'Para onde vão os seus dados',
		title: 'Analisar uma solicitação de assinatura',
		privacy: 'Para onde vão os seus dados',
		signIn: 'Entrar com o sub3',
		unit: 'words',
		main: 46,
		guide: 13,
		account: null
	},
	ru: {
		advanced: 'Дополнительные настройки',
		clear: 'Очистить',
		privacyTitle: 'Куда уходят ваши данные',
		title: 'Проверка запроса подписи',
		privacy: 'Куда уходят ваши данные',
		signIn: 'Войти через sub3',
		unit: 'words',
		main: 46,
		guide: 13,
		account: null
	},
	// Japanese writes kana beside kanji, and its loanwords in katakana (ウォレット, リクエスト): the same
	// screen takes about half as many characters again as Chinese, its guide line about twice.
	ja: {
		advanced: '詳細設定',
		clear: 'クリア',
		privacyTitle: 'データの送信先',
		title: '署名リクエストを確認する',
		privacy: 'データの送信先',
		signIn: 'sub3でサインイン',
		unit: 'chars',
		main: 90,
		guide: 22,
		account: 150
	},
	// Korean words (eojeol) carry their particles: about as many as English words.
	ko: {
		advanced: '고급 설정',
		clear: '지우기',
		privacyTitle: '내 데이터는 어디로 가나요',
		title: '서명 요청 분석',
		privacy: '내 데이터는 어디로 가나요',
		signIn: 'sub3로 로그인',
		unit: 'words',
		main: 35,
		guide: 10,
		account: null
	},
	// Vietnamese words are single syllables, spaced: about half as many words again as English.
	vi: {
		advanced: 'Cài đặt nâng cao',
		clear: 'Xóa',
		privacyTitle: 'Dữ liệu của bạn đi đâu',
		title: 'Kiểm tra một yêu cầu chữ ký',
		privacy: 'Dữ liệu của bạn đi đâu',
		signIn: 'Đăng nhập bằng sub3',
		unit: 'words',
		main: 55,
		guide: 15,
		account: null
	},
	// Indonesian runs longer than English, as Portuguese does.
	id: {
		advanced: 'Pengaturan lanjutan',
		clear: 'Hapus',
		privacyTitle: 'Ke mana data Anda pergi',
		title: 'Periksa permintaan tanda tangan',
		privacy: 'Ke mana data Anda pergi',
		signIn: 'Masuk dengan sub3',
		unit: 'words',
		main: 46,
		guide: 13,
		account: null
	},
	// German, French and Spanish run 20–35% longer than English (German compounds count as one word).
	de: {
		advanced: 'Erweiterte Einstellungen',
		clear: 'Leeren',
		privacyTitle: 'Wohin Ihre Daten gehen',
		title: 'Eine Signaturanfrage prüfen',
		privacy: 'Wohin Ihre Daten gehen',
		signIn: 'Mit sub3 anmelden',
		unit: 'words',
		main: 46,
		guide: 13,
		account: null
	},
	fr: {
		advanced: 'Paramètres avancés',
		clear: 'Effacer',
		privacyTitle: 'Où vont vos données',
		title: 'Analyser une demande de signature',
		privacy: 'Où vont vos données',
		signIn: 'Se connecter avec sub3',
		unit: 'words',
		main: 46,
		guide: 13,
		account: null
	},
	'es-MX': {
		advanced: 'Configuración avanzada',
		clear: 'Borrar',
		privacyTitle: 'A dónde van tus datos',
		title: 'Analizar una solicitud de firma',
		privacy: 'A dónde van tus datos',
		signIn: 'Iniciar sesión con sub3',
		unit: 'words',
		main: 46,
		guide: 13,
		account: null
	},
	// Turkish words carry their suffixes (as Korean words their particles): fewer, longer words.
	tr: {
		advanced: 'Gelişmiş ayarlar',
		clear: 'Temizle',
		privacyTitle: 'Verileriniz nereye gidiyor',
		title: 'İmza isteği incelemesi',
		privacy: 'Verileriniz nereye gidiyor',
		signIn: 'sub3 ile giriş yap',
		unit: 'words',
		main: 35,
		guide: 10,
		account: null
	},
	// Italian runs 15–30% longer than English, as French and Spanish do.
	it: {
		advanced: 'Impostazioni avanzate',
		clear: 'Svuota',
		privacyTitle: 'Dove vanno i tuoi dati',
		title: 'Analizza una richiesta di firma',
		privacy: 'Dove vanno i tuoi dati',
		signIn: 'Accedi con sub3',
		unit: 'words',
		main: 46,
		guide: 13,
		account: null
	}
} as const;
type Lang = keyof typeof L;

async function open(page: Page, path: string, lang: Lang) {
	await network(page, { '/api/v1/config': (route) => json(route, SANDBOX) });
	await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
	await page.goto(`${path}?lang=${lang}`);
	await expect(page.locator('html')).not.toHaveClass(/lang-pending/);
}

for (const lang of [
	'zh',
	'en',
	'zh-TW',
	'zh-HK',
	'ja',
	'ko',
	'vi',
	'id',
	'pt-BR',
	'ru',
	'de',
	'fr',
	'es-MX',
	'tr',
	'it'
] as const) {
	for (const size of [
		{ width: 390, height: 844 },
		{ width: 360, height: 740 }
	]) {
		test.describe(`${lang} ${size.width}×${size.height}`, () => {
			test.use({ viewport: size, isMobile: true, hasTouch: true });

			test('/inspect, empty: one action, six things to press, one screen', async ({ page }) => {
				await open(page, '/inspect', lang);
				const main = page.locator('main');
				await expect(main.getByRole('heading', { level: 1 })).toHaveText(L[lang].title);
				const inspect = main.locator('form button.primary');
				const scan = main.getByTestId('scan-button');
				await expect(inspect).toBeDisabled();
				await expect(scan).toBeVisible();
				await page.waitForTimeout(300);

				const m = await measure(page, 'main');
				if (L[lang].unit === 'chars') {
					expect(m.chars, 'characters in main').toBeLessThanOrEqual(L[lang].main);
					expect(m.guideChars, 'the guide line').toBeLessThanOrEqual(L[lang].guide);
				} else {
					expect(m.words, 'words in main').toBeLessThanOrEqual(L[lang].main);
					expect(m.guideWords, 'the guide line').toBeLessThanOrEqual(L[lang].guide);
				}
				expect(m.interactive, m.names.join(' | ')).toBe(6);
				expect(m.doc, 'the page is one screen').toBeLessThanOrEqual(m.viewport);
				for (const button of [inspect, scan]) {
					const box = (await button.boundingBox())!;
					expect(box.y + box.height, 'above the fold').toBeLessThanOrEqual(size.height);
				}

				// Gone from the empty page: example cards and menus, the lede, the hints, the long privacy text.
				await expect(main.locator('select:visible')).toHaveCount(0);
				await expect(main.getByTestId('empty-hint')).toHaveCount(0);
				await expect(main.getByRole('link', { name: L[lang].privacy })).toHaveAttribute(
					'href',
					/\/privacy$/
				);
				await expect(main.locator('a[href$="/cases"]')).toBeVisible();
			});

			test('signed out: six things in the header, the account page in a few words', async ({
				page
			}) => {
				await open(page, '/inspect', lang);
				const header = page.locator('header.site-header');
				// The logo, Inspect, Cases, the language, the theme and the account link. (The language is
				// now a menu of links: closed, only its summary is in view.)
				await expect(header.locator(INTERACTIVE).filter({ visible: true })).toHaveCount(6);
				await expect(page.getByTestId('header-theme')).toBeVisible();
				await expect(page.getByTestId('header-account-link')).toHaveAttribute('href', /\/account$/);
				// The identicon only once signed in.
				await expect(page.getByTestId('header-account')).toHaveCount(0);
				// The footer no longer repeats the account or the theme.
				await expect(page.locator('footer.site-footer').getByTestId('theme')).toHaveCount(0);
				await expect(page.locator('footer.site-footer a[href$="/account"]')).toHaveCount(0);

				await open(page, '/account', lang);
				await expect(page.getByRole('button', { name: L[lang].signIn })).toBeVisible();
				await expect(page.locator('main .sandbox')).toBeVisible();
				const m = await measure(page, 'main');
				if (L[lang].account)
					expect(m.chars, 'characters on the account page').toBeLessThanOrEqual(L[lang].account!);
			});
		});
	}

	test(`${lang} desktop: the same six things, both buttons in view`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/inspect', lang);
		await expect(page.locator('main form button.primary')).toBeDisabled();
		await page.waitForTimeout(300);
		const m = await measure(page, 'main');
		expect(m.interactive, m.names.join(' | ')).toBe(6);
		expect(m.doc).toBeLessThanOrEqual(m.viewport);
	});

	test(`${lang}: settings open inline; ⌘/Ctrl+Enter still inspects`, async ({ page }) => {
		await open(page, '/inspect', lang);
		const advanced = page.getByRole('button', {
			name: L[lang].advanced
		});
		await expect(advanced).toHaveAttribute('aria-expanded', 'false');
		await expect(page.locator('#s-rpc')).toBeHidden();
		// Pressed once the page is hydrated (before that the button has no handler).
		await expect(async () => {
			await advanced.click();
			await expect(advanced).toHaveAttribute('aria-expanded', 'true', { timeout: 500 });
		}).toPass();
		await expect(page.locator('#s-rpc')).toBeVisible();
		await advanced.click();

		const box = page.locator('#request');
		const inspect = page.locator('main form button.primary');
		await expect(async () => {
			await box.fill('hello');
			await expect(inspect).toBeEnabled({ timeout: 500 });
		}).toPass();
		// Clear only once there is something to clear.
		await expect(page.getByRole('button', { name: L[lang].clear })).toBeVisible();
		await box.press('ControlOrMeta+Enter');
		await expect(page.getByTestId('failure')).toBeVisible();
	});

	test(`${lang}: /privacy lists every host and fits a phone`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, '/privacy', lang);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(L[lang].privacyTitle);
		await expect(page.locator('table.hosts tbody tr')).toHaveCount(HOSTS.length);
		// The models "Explain" uses, as the server's config names them.
		await expect(page.locator('main')).toContainText('OpenRouter');
		const { scroll, client } = await page.evaluate(() => ({
			scroll: document.documentElement.scrollWidth,
			client: document.documentElement.clientWidth
		}));
		expect(scroll).toBeLessThanOrEqual(client);
	});
}
