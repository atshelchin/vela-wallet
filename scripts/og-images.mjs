// Draws the default link-preview images (1200×630), one per live locale, into static/og/
// (#lib/seo/images.ts names them). The words are the landing page's own title and line
// (src/lib/ui/i18n/{en,zh}.ts `landing.title`, showcase `landing.what`); keep them in step.
// System fonts only, as on the site. Run: node scripts/og-images.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../static/og/', import.meta.url));
const IMAGES = [
	{
		file: 'en.png',
		lang: 'en',
		title: 'Understand what you sign.',
		line: 'See in plain words what your wallet asks you to sign.'
	},
	{
		file: 'zh-hans.png',
		lang: 'zh-Hans-CN',
		title: '看懂你签署的内容。',
		line: '签名之前，用大白话看懂钱包要你签的东西。'
	}
];
const MARK = `<svg width="84" height="84" viewBox="0 0 24 24" fill="none"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#1b1a17"/><path d="M6 9h7M6 12.5h4.5M6 16h6" stroke="#f8f7f4" stroke-width="1.6" stroke-linecap="round"/><circle cx="15.6" cy="13.4" r="3.4" stroke="#8f98ff" stroke-width="1.7"/><path d="m18.1 15.9 1.9 1.9" stroke="#8f98ff" stroke-width="1.7" stroke-linecap="round"/></svg>`;
const page = ({
	lang,
	title,
	line
}) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
html,body{margin:0;width:1200px;height:630px;background:#f8f7f4;color:#1b1a17;
font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,Arial,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif}
main{box-sizing:border-box;height:100%;padding:84px 96px;display:flex;flex-direction:column;justify-content:space-between}
.brand{display:flex;align-items:center;gap:22px;font-size:46px;font-weight:720;letter-spacing:-0.03em}
h1{margin:0;font-size:88px;line-height:1.05;font-weight:720;letter-spacing:-0.035em}
p{margin:22px 0 0;font-size:36px;color:#45423c}
.url{font-size:28px;color:#3640b8;font-weight:600}
</style></head><body><main><div class="brand">${MARK}<span>Elume</span></div>
<div><h1>${title}</h1><p>${line}</p></div><div class="url">elume.dev</div></main></body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const image of IMAGES) {
	await tab.setContent(page(image));
	await tab.screenshot({ path: `${OUT}${image.file}`, type: 'png' });
}
await browser.close();
