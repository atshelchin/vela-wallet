import { describe, expect, it } from 'vitest';
import { friendlyModel } from './models.ts';

describe('friendlyModel', () => {
	it('names a model by its vendor and model, from the id the server gives', () => {
		expect(friendlyModel('deepseek/deepseek-v4.1-flash')).toBe('DeepSeek V4.1 Flash');
		expect(friendlyModel('anthropic/claude-sonnet-4.5')).toBe('Anthropic Claude Sonnet 4.5');
		expect(friendlyModel('')).toBe('');
	});
});
