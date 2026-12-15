import { describe, expect, it } from 'vitest';
import { advancedSet } from './form-settings.ts';

const base = {
	at_block: '',
	rpc: '',
	compile_mode: { kind: 'Compile' },
	auditors: '',
	app_data: ''
};
describe('advanced settings open by themselves only for their own settings', () => {
	it('nothing set (a network alone, junk input): closed', () =>
		expect(advancedSet(base)).toBe(false));
	it('a block, an RPC, auditors, app data or trusting the channel: open', () => {
		for (const x of [
			{ at_block: '1' },
			{ rpc: 'https://x' },
			{ auditors: 'a' },
			{ app_data: '{}' }
		])
			expect(advancedSet({ ...base, ...x })).toBe(true);
		expect(advancedSet({ ...base, compile_mode: { kind: 'TrustChannel' } })).toBe(true);
	});
});
