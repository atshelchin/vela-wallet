// The offline refresh of the recorded snapshots (refresh-offline.mjs): decodes the core's
// reports of the corpus cases and writes them into the snapshots. No network. Used only by
// refresh-offline.mjs; not part of the test suite.
// Without the app's Vite plugins: nothing here needs the Worker platform or its environment
// (`.env` is never loaded), only the generated decoder, `toPlain` and the explain layer's evidence.
import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		name: 'showcase-refresh-offline',
		environment: 'node',
		include: ['scripts/showcase/refresh-offline.task.ts'],
		testTimeout: 10 * 60_000,
		fileParallelism: false
	}
});
