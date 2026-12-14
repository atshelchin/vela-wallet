/**
 * A model's id as served by `/api/v1/config` ("deepseek/deepseek-v4.1-flash"),
 * shown by a friendly name ("DeepSeek V4.1 Flash"), the raw id on hover. Never
 * a hard-coded model in the copy: whatever the server says is what is named.
 */
const VENDORS: Record<string, string> = {
	anthropic: 'Anthropic',
	deepseek: 'DeepSeek',
	google: 'Google',
	'meta-llama': 'Meta',
	mistralai: 'Mistral',
	openai: 'OpenAI',
	qwen: 'Qwen',
	'x-ai': 'xAI',
	moonshotai: 'Moonshot',
	'z-ai': 'Z.ai'
};

const word = (w: string) =>
	/^v?\d/.test(w) ? w.toUpperCase().replace(/^V/, 'V') : w.charAt(0).toUpperCase() + w.slice(1);

export function friendlyModel(id: string | null | undefined): string {
	if (!id) return '';
	const [vendor, model] = id.includes('/') ? id.split('/', 2) : ['', id];
	const v = VENDORS[vendor] ?? (vendor ? word(vendor) : '');
	// "deepseek-v4.1-flash" under DeepSeek: "V4.1 Flash" (the vendor's name is not repeated).
	const parts = model
		.split(/[-_]/)
		.filter(Boolean)
		.filter((p, i) => !(i === 0 && v && p.toLowerCase() === v.toLowerCase()));
	return [v, ...parts.map(word)].filter(Boolean).join(' ');
}

/** Who carries the report to the models, as `/api/v1/config` names it ("openrouter"): by its own name. */
const PROVIDERS: Record<string, string> = { openrouter: 'OpenRouter' };

export function friendlyProvider(id: string | null | undefined): string {
	if (!id) return '';
	return PROVIDERS[id] ?? VENDORS[id] ?? word(id);
}
