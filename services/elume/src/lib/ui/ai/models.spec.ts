import { describe, expect, it } from 'vitest';
import { friendlyModel, friendlyProvider } from './models.ts';

describe('friendlyModel', () => {
	it('names a model by its vendor and model, from the id the server gives', () => {
		expect(friendlyModel('deepseek/deepseek-v4.1-flash')).toBe('DeepSeek V4.1 Flash');
		expect(friendlyModel('anthropic/claude-sonnet-4.5')).toBe('Anthropic Claude Sonnet 4.5');
		expect(friendlyModel('')).toBe('');
	});
});

describe('friendlyProvider', () => {
	it('names the provider the server gives by its own name', () => {
		expect(friendlyProvider('openrouter')).toBe('OpenRouter');
		expect(friendlyProvider('someone')).toBe('Someone');
		expect(friendlyProvider(undefined)).toBe('');
	});
});
