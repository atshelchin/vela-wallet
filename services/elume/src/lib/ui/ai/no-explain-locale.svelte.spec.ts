// A served page whose language the AI sentence is not written in (registry `explains: false`, a
// `preview` locale): no AI block at all, no offer, no note, nothing in another language.
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

vi.mock('#lib/explain/lang.ts', async (original) => ({
	...(await original<typeof import('#lib/explain/lang.ts')>()),
	explains: () => false
}));

const { default: AiBlock } = await import('../result/AiBlock.svelte');
const { i18n } = await import('../i18n/index.svelte.ts');
import type { Report } from '#lib/core/inspect.ts';

const REPORT = { simulation: { status: 'Done' } } as unknown as Report;

describe('a page that does not explain', () => {
	it('shows no AI block: not a recording, not an explainer', async () => {
		i18n.apply('zh');
		render(AiBlock, {
			report: REPORT,
			reveal: async () => true,
			recordedNote: {
				explanation: {
					locale: 'zh',
					lines: [{ text: '按合约源码，它会付给商户。', cites: [], basis: 'Inference' }],
					plain: { text: '你付款给商户。按合约源码，它会付给商户。', basis: 'Inference' }
				},
				at: null
			},
			explainer: {
				phase: { kind: 'idle' },
				unavailable: false,
				autoNotice: false
			} as never
		});
		expect(document.querySelector('[data-testid="ai-block"]')).toBeNull();
		expect(document.body.textContent ?? '').not.toMatch(/付给商户/);
	});
});
