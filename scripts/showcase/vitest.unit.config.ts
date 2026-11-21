// The recorder's network-free checks (quality.spec.ts). Kept apart from
// vitest.config.ts, whose only test records the showcase over the network.
//   npx vitest --run -c scripts/showcase/vitest.unit.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		name: 'showcase-recorder-unit',
		environment: 'node',
		include: ['scripts/showcase/quality.spec.ts']
	}
});
