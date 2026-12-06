/**
 * Spec 111 D7: the Worker answers a page of a removed locale with a 308 to
 * the locale it resolves to — old bookmarks and shared links keep working.
 */
import { describe, expect, it, vi } from 'vitest';
import { handle } from './hooks.server';

function run(path: string) {
	const url = new URL(`https://wallet.getvela.app${path}`);
	const resolve = vi.fn(async () => new Response('page', { status: 200 }));
	const event = { url, params: {}, route: { id: null } } as unknown as Parameters<
		typeof handle
	>[0]['event'];
	return { response: handle({ event, resolve } as Parameters<typeof handle>[0]), resolve };
}

describe('old locale URLs', () => {
	it.each([
		['/ja', '/en'],
		['/ja/wallet', '/en/wallet'],
		['/zh-TW/settings', '/zh/settings'],
		['/zh-HK/pay?to=0xabc&amount=1', '/zh/pay?to=0xabc&amount=1'],
		['/pt-BR/create', '/en/create'],
		['/de/dapp', '/en/dapp']
	])('%s → 308 %s', async (from, to) => {
		const { response, resolve } = run(from);
		const answered = await response;
		expect(answered.status).toBe(308);
		expect(answered.headers.get('location')).toBe(to);
		expect(answered.headers.get('x-content-type-options')).toBe('nosniff');
		expect(resolve).not.toHaveBeenCalled();
	});

	it('every other path is rendered as before', async () => {
		for (const path of ['/en/wallet', '/zh', '/pay', '/clientmcp']) {
			const { response, resolve } = run(path);
			expect((await response).status).toBe(200);
			expect(resolve).toHaveBeenCalledOnce();
		}
	});
});
