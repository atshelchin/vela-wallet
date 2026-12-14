import base from './playwright.config';

/**
 * The e2e suites on a port of their own (4174, never another session's 4173),
 * with a server of their own (spec 082 RJ21).
 *
 * 4174 — or `VELA_E2E_PORT`, for a machine where a second session already has
 * 4174 (several worktrees are tested at once here). The server is never
 * reused: a port somebody else holds fails the run at once, instead of the
 * suites quietly running against another worktree's build.
 */
const PORT = Number(process.env.VELA_E2E_PORT ?? 4174);

export default {
	...base,
	webServer: {
		...base.webServer,
		command: `npm run build && node e2e/preview.mjs ${PORT}`,
		port: PORT,
		timeout: 600_000,
		reuseExistingServer: false
	},
	use: { ...base.use, baseURL: `http://localhost:${PORT}` }
};
