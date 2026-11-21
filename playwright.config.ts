import { defineConfig } from '@playwright/test';

export default defineConfig({
	// The e2e build carries the legacy full report (`?view=full`) the older tests still read;
	// the shipped bundle does not (vite.config.ts `define`).
	webServer: {
		command: 'PUBLIC_ELUME_LEGACY_VIEW=1 npm run build && npm run preview',
		port: 4173
	},
	testMatch: '**/*.e2e.{ts,js}'
});
