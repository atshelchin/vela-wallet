// The recorder runs the real engine (src/lib/server/engine.ts) under Vitest, so
// the wasm core and `?raw` imports resolve exactly as in the server's tests.
// Used only by record.mjs; not part of the test suite.
import { defineConfig } from 'vitest/config';
import base from '../../vite.config.ts';

export default defineConfig({
	plugins: base.plugins,
	test: {
		name: 'showcase-record',
		environment: 'node',
		include: ['scripts/showcase/record.task.ts'],
		testTimeout: 30 * 60_000,
		hookTimeout: 60_000,
		fileParallelism: false
	}
});
