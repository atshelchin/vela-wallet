// The page's languages (public/i18n.js, public/messages): every language says everything the English says, with
// the same placeholders and markup; the page as written is the English messages, word for word; and every message
// the script names exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import EN from '../public/messages/en.js';
import { LOCALES, matchLocale } from '../public/i18n.js';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const html = await read('public/index.html');
const script = await read('public/app.js');
const context = JSON.parse(await read('messages.context.json'));
const files = await readdir(new URL('../public/messages/', import.meta.url));

const forms = (message) => (typeof message === 'string' ? [message] : Object.values(message));
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();
const tags = (text) =>
	[...text.matchAll(/<\/?(code|strong|em|small|a)>/g)].map(([tag]) => tag).sort();
const PLURAL = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);

test('every English message has a note for translators, and every note a message', () => {
	const notes = Object.keys(context).filter((key) => key !== '_about');
	assert.deepEqual(notes.sort(), Object.keys(EN).sort());
});

test('every language has every message, with the placeholders and markup of the English', async () => {
	const translated = files
		.filter((file) => file.endsWith('.json'))
		.map((file) => file.slice(0, -5));
	assert.deepEqual(translated.sort(), LOCALES.filter((l) => l !== 'en').sort());
	for (const locale of translated) {
		const messages = JSON.parse(await read(`public/messages/${locale}.json`));
		assert.deepEqual(Object.keys(messages).sort(), Object.keys(EN).sort(), `${locale}: keys`);
		for (const [key, english] of Object.entries(EN)) {
			const message = messages[key];
			const where = `${locale} ${key}`;
			const want = forms(english).at(-1);
			if (typeof message === 'object') {
				assert(typeof english === 'object', `${where}: plural forms where English has none`);
				assert(typeof message.other === 'string', `${where}: no "other" form`);
				for (const form of Object.keys(message)) assert(PLURAL.has(form), `${where}: ${form}`);
			} else assert.equal(typeof message, 'string', where);
			for (const text of forms(message)) {
				assert(text.trim(), `${where}: empty`);
				assert.deepEqual(
					placeholders(text),
					placeholders(want),
					`${where}: placeholders in "${text}"`
				);
				assert.deepEqual(tags(text), tags(want), `${where}: markup in "${text}"`);
			}
		}
	}
});

// An element's text as a message: its markup bare, its spaces collapsed.
const asMessage = (inner) =>
	inner
		.replace(/<(\/?)(code|strong|em|small|a)\b[^>]*>/g, '<$1$2>')
		.replace(/<\/(code|strong|em|small|a)\s+>/g, '</$1>')
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&amp;', '&')
		.replace(/\s+/g, ' ')
		.trim();

test('the page as written is the English messages, word for word', () => {
	// Slots first: an element inside a tagged one would end it early.
	const page = html.replace(/<(\w+)[^>]*\bdata-slot="(\w+)"[^>]*><\/\1\s*>/g, '{$2}');
	const tagged = [
		...page.matchAll(/<(\w+)\b[^>]*\sdata-i18n="([\w.]+)"[^>]*>([\s\S]*?)<\/\1\s*>/g)
	];
	assert(tagged.length > 70);
	for (const [, , key, inner] of tagged) {
		assert(key in EN, `index.html names ${key}, which en.js does not have`);
		assert.equal(asMessage(inner), EN[key], key);
	}
	for (const [, label, key] of html.matchAll(/aria-label="([^"]+)"\s+data-i18n-label="([\w.]+)"/g))
		assert.equal(label, EN[key], key);
});

test('every message the script names exists, and every message is used', () => {
	const named = [...script.matchAll(/\b(?:t|nodes)\(\s*'([\w.]+)'/g)].map(([, key]) => key);
	const quoted = [...script.matchAll(/'((?:[a-z]+\d?)\.[a-zA-Z]+\d*)'/g)].map(([, key]) => key);
	const built = [
		...['subscribe', 'renew', 'upgrade'].flatMap((a) => [`shop.${a}`, `shop.${a}1`, `shop.${a}12`]),
		...['plan', 'allowance', 'credits', 'lifetime'].map((k) => `account.${k}`),
		'network.production',
		'network.sandbox'
	];
	for (const key of named) assert(key in EN, `app.js uses ${key}, which en.js does not have`);
	const used = new Set([
		...named,
		...quoted,
		...built,
		...[...html.matchAll(/data-i18n(?:-label)?="([\w.]+)"/g)].map(([, key]) => key),
		'suggest.text',
		'suggest.action',
		'suggest.dismiss'
	]);
	for (const key of Object.keys(EN)) assert(used.has(key), `${key} is never shown`);
});

test('a lang parameter is matched as sub3.dev matches it', () => {
	for (const [tag, locale] of [
		['ja', 'ja'],
		['ja-JP', 'ja'],
		['zh', 'zh-CN'],
		['zh-Hant', 'zh-TW'],
		['zh-HK', 'zh-HK'],
		['pt', 'pt-BR'],
		['es-419', 'es-MX'],
		['in', 'id'],
		['EN-gb', 'en'],
		['xx', undefined],
		['<script>', undefined]
	])
		assert.equal(matchLocale(tag), locale, tag);
});
