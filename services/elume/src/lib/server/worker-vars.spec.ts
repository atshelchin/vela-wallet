import { describe, expect, it } from 'vitest';
import { parseJsonc, readWorkerVars } from './worker-vars.ts';

describe('readWorkerVars', () => {
	it('reads JSON with comments and trailing commas, URLs in strings kept', () => {
		const text = `{
			// a comment
			"vars": {
				/* block */ "A": "https://x.test/a//b", // after
				"B": "say \\"//\\" here",
				"N": 1,
			},
			"list": [1, 2,],
		}`;
		expect(parseJsonc(text)).toEqual({
			vars: { A: 'https://x.test/a//b', B: 'say "//" here', N: 1 },
			list: [1, 2]
		});
		expect(readWorkerVars(text)).toEqual({ A: 'https://x.test/a//b', B: 'say "//" here' });
		expect(readWorkerVars('{}')).toEqual({});
	});
});
