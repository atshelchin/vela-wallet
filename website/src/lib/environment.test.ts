import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
	vi.resetModules();
});

test('a sandbox site refuses a production API before exposing payment networks', async () => {
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandbox');
	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					environment: 'production',
					chains: [{ chainId: 'eip155:5042' }]
				})
			)
		)
	);
	vi.resetModules();
	const { chains } = await import('./api');
	await expect(chains()).rejects.toThrow('The site and API environments do not match.');
});

test('a production site refuses a sandbox API', async () => {
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'production');
	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					environment: 'sandbox',
					chains: [{ chainId: 'eip155:5042002' }]
				})
			)
		)
	);
	vi.resetModules();
	const { chains } = await import('./api');
	await expect(chains()).rejects.toThrow('The site and API environments do not match.');
});

test('sandbox selects its own default URLs and rejects an invalid environment', async () => {
	vi.stubEnv('DEV', false);
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandbox');
	vi.stubEnv('PUBLIC_SUB3_API', undefined);
	vi.stubEnv('PUBLIC_SUB3_SITE', undefined);
	vi.resetModules();
	const config = await import('./config');
	expect(config.API).toBe('https://sub3-api-testnet.atshelchin.workers.dev');
	expect(config.SITE).toBe('https://sub3-testnet.atshelchin.workers.dev');
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandobx');
	vi.resetModules();
	await expect(import('./config')).rejects.toThrow(
		'PUBLIC_SUB3_ENVIRONMENT must be production, sandbox or local.'
	);
});

test.each([
	{ dev: true, environment: 'local', api: 'http://127.0.0.1:8789' },
	{ dev: false, environment: 'production', api: 'https://api.sub3.dev' }
])('defaults to $environment when DEV=$dev', async ({ dev, environment, api }) => {
	vi.stubEnv('DEV', dev);
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', undefined);
	vi.stubEnv('PUBLIC_SUB3_API', undefined);
	vi.stubEnv('PUBLIC_SUB3_SITE', undefined);
	vi.resetModules();
	const config = await import('./config');
	expect(config.ENVIRONMENT).toBe(environment);
	expect(config.API).toBe(api);
});

test('a failed network request can be retried and only live deployments are selectable', async () => {
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandbox');
	const fetch = vi
		.fn()
		.mockRejectedValueOnce(new TypeError('Failed to fetch'))
		.mockResolvedValueOnce(
			new Response(
				JSON.stringify({
					environment: 'sandbox',
					chains: [
						{ chainId: 'eip155:5042002', live: true },
						{ chainId: 'eip155:5042', live: false }
					]
				})
			)
		);
	vi.stubGlobal('fetch', fetch);
	vi.resetModules();
	const { liveChains } = await import('./api');
	await expect(liveChains()).rejects.toThrow('Failed to fetch');
	await expect(liveChains()).resolves.toEqual([{ chainId: 'eip155:5042002', live: true }]);
	expect(fetch).toHaveBeenCalledTimes(2);
});
