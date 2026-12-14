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
					chainId: 5042
				})
			)
		)
	);
	vi.resetModules();
	const { network } = await import('./api');
	await expect(network()).rejects.toThrow('The site and API environments do not match.');
});

test('a production site refuses a sandbox API', async () => {
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'production');
	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					environment: 'sandbox',
					chainId: 5042002
				})
			)
		)
	);
	vi.resetModules();
	const { network } = await import('./api');
	await expect(network()).rejects.toThrow('The site and API environments do not match.');
});

test('sandbox selects its own default URLs and rejects an invalid environment', async () => {
	vi.stubEnv('DEV', false);
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandbox');
	vi.stubEnv('PUBLIC_SUB3_API', undefined);
	vi.stubEnv('PUBLIC_SUB3_SITE', undefined);
	vi.resetModules();
	const config = await import('./config');
	expect(config.API).toBe('https://sub3.dev/sandbox');
	expect(config.SITE).toBe('https://sub3.dev/sandbox');
	expect(config.RELAY).toBe('wss://sub3.dev/sandbox/relay');
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandobx');
	vi.resetModules();
	await expect(import('./config')).rejects.toThrow(
		'PUBLIC_SUB3_ENVIRONMENT must be production, sandbox or local.'
	);
});

test.each([
	{ dev: true, environment: 'local', api: 'http://127.0.0.1:8317' },
	{ dev: false, environment: 'production', api: 'https://sub3.dev' }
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

test('a failed network request can be retried', async () => {
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandbox');
	const fetch = vi
		.fn()
		.mockRejectedValueOnce(new TypeError('Failed to fetch'))
		.mockResolvedValueOnce(
			new Response(
				JSON.stringify({
					environment: 'sandbox',
					chainId: 5042002,
					name: 'Arc Testnet',
					decimals: 6
				})
			)
		);
	vi.stubGlobal('fetch', fetch);
	vi.resetModules();
	const { network } = await import('./api');
	await expect(network()).rejects.toThrow('Failed to fetch');
	await expect(network()).resolves.toMatchObject({ chainId: 5042002 });
	expect(fetch).toHaveBeenCalledTimes(2);
});

test('API errors keep their machine-readable code', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ error: 'no such product', code: 'unknown_product' }), {
				status: 404
			})
		)
	);
	vi.resetModules();
	const { product, ApiError } = await import('./api');
	const error = await product('acme/app').catch((e) => e);
	expect(error).toBeInstanceOf(ApiError);
	expect(error).toMatchObject({ status: 404, code: 'unknown_product', message: 'no such product' });
});

test('without decimals from the API, the token is asked; 6 is never assumed', async () => {
	vi.stubEnv('PUBLIC_SUB3_ENVIRONMENT', 'sandbox');
	const fetch = vi
		.fn()
		.mockResolvedValueOnce(
			new Response(JSON.stringify({ environment: 'sandbox', chainId: 56, token: '0x01' }))
		)
		.mockResolvedValueOnce(new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: '0x12' })));
	vi.stubGlobal('fetch', fetch);
	vi.resetModules();
	const { network } = await import('./api');
	await expect(network()).resolves.toMatchObject({ decimals: 18 });
	expect(String(fetch.mock.calls[1][0])).toContain('/v1/rpc/56');
});
