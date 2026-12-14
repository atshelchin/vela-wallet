// The two-meter model (inspect 1, explain 2, both 3; per-meter run allowances)
// is gone from every shipped string and doc. Only the API's Changes entry
// names the old fields, on purpose, to say what replaced them.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');

/** docs/api.md without its Changes entry for the points model. */
const apiDoc = () => {
	const text = read('docs/api.md');
	const start = text.indexOf('- 2026-11-22: **one unit, one rule.**');
	const end = text.indexOf('\n- ', start + 1);
	return start < 0 ? text : text.slice(0, start) + text.slice(end < 0 ? text.length : end);
};

const SHIPPED: Record<string, () => string> = {
	'src/lib/ui/i18n/zh.ts': () => read('src/lib/ui/i18n/zh.ts'),
	'src/lib/ui/i18n/en.ts': () => read('src/lib/ui/i18n/en.ts'),
	'src/lib/ui/result/words.ts': () => read('src/lib/ui/result/words.ts'),
	'src/routes/account/+page.svelte': () => read('src/routes/account/+page.svelte'),
	'src/routes/docs/+page.svelte': () => read('src/routes/docs/+page.svelte'),
	'src/lib/ui/ai/ExplainNote.svelte': () => read('src/lib/ui/ai/ExplainNote.svelte'),
	'src/lib/ui/result/AiBlock.svelte': () => read('src/lib/ui/result/AiBlock.svelte'),
	'src/lib/server/llms.ts': () => read('src/lib/server/llms.ts'),
	'src/lib/server/openapi.ts': () => read('src/lib/server/openapi.ts'),
	'src/lib/server/pricing.ts': () => read('src/lib/server/pricing.ts'),
	'docs/api.md': apiDoc,
	'docs/product-plan.md': () => read('docs/product-plan.md')
};

const GONE: RegExp[] = [
	/一次解释消耗/,
	/服务器检查次数/,
	/本周期的解释次数/,
	/两者一起消耗/,
	/套餐额度/,
	/订阅额度/,
	/扣费/,
	/inspectExplain/,
	/allowanceRemaining/,
	/Explanations this cycle/,
	/Server inspections this cycle/,
	/plan’s allowance/,
	/subscription’s allowance/,
	/both together \$?\{?/,
	/inspect \$\{i\}, explain \$\{e\}/,
	/"explain": 2\b/,
	/explain: 2\b/,
	/1000 server inspections/,
	/300 explanations/,
	/x402 credits/,
	/credit packs?\b/i,
	/Not enough credits/
];

describe('the old charging model is gone from shipped strings and docs', () => {
	for (const [file, text] of Object.entries(SHIPPED)) {
		it(file, () => {
			const body = text();
			const found = GONE.filter((re) => re.test(body)).map(String);
			expect(found).toEqual([]);
		});
	}
});
