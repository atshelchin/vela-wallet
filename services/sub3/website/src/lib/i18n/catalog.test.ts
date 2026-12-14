import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AREAS, EN, type Message } from './catalog';
import { LOCALES } from './locales';
import { human, render, translations } from '../docs/human';

const DIR = join(import.meta.dirname, 'messages');
/** Every language must be complete once it is released; until then only the languages that have files are checked. */
const ALL_REQUIRED = true;

const TAG = /<\/?([a-z]+)(\s[^>]*)?>/g;
const tagsOf = (text: string) =>
	[...text.matchAll(TAG)]
		.map((m) => `${m[0].startsWith('</') ? '/' : ''}${m[1]}${(m[2] ?? '').replace(/\s+/g, ' ')}`)
		.sort();
const placeholdersOf = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
const texts = (message: Message) =>
	typeof message === 'string' ? [message] : Object.values(message);

function area(locale: string, name: string): Record<string, Message> | undefined {
	const file = join(DIR, locale, `${name}.json`);
	return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
}

describe('the English source', () => {
	it.each(AREAS)('%s: every key has a note for translators', (name) => {
		const context = JSON.parse(
			readFileSync(join(import.meta.dirname, 'context', `${name}.json`), 'utf8')
		);
		expect(Object.keys(context).sort()).toEqual(Object.keys(EN[name]).sort());
	});

	it.each(AREAS)('%s: counts give `other`, and markup is only what rich() allows', (name) => {
		expect(EN[name]).toBeTypeOf('object');
		for (const [key, message] of Object.entries(EN[name] as Record<string, Message>)) {
			if (typeof message !== 'string') expect(message.other, key).toBeTruthy();
			for (const text of texts(message))
				for (const tag of tagsOf(text))
					expect(tag.replace(/^\//, '').split(' ')[0], `${name}.${key}`).toMatch(
						/^(strong|em|b|code|br|a)$/
					);
		}
	});
});

const translated = LOCALES.filter((l) => l !== 'en' && (ALL_REQUIRED || existsSync(join(DIR, l))));

describe.each(translated)('%s', (locale) => {
	it('has no area English lacks', () => {
		const names = existsSync(join(DIR, locale)) ? readdirSync(join(DIR, locale)) : [];
		expect(
			names.map((n) => n.replace(/\.json$/, '')).filter((n) => !(AREAS as string[]).includes(n))
		).toEqual([]);
	});

	it.each(AREAS)('%s: every key, and the same placeholders and markup', (name) => {
		const english = EN[name] as Record<string, Message>;
		const own = area(locale, name);
		expect(own, `messages/${locale}/${name}.json`).toBeDefined();
		expect(Object.keys(own!).sort()).toEqual(Object.keys(english).sort());
		for (const [key, message] of Object.entries(english)) {
			const theirs = own![key];
			const where = `${locale} ${name}.${key}`;
			expect(typeof theirs, where).toBe(typeof message);
			if (typeof theirs !== 'string') expect(theirs.other, where).toBeTruthy();
			const englishText = texts(message).join(' ');
			for (const text of texts(theirs)) {
				expect(text.trim(), where).not.toBe('');
				// A count's own number may be left out in a language's singular ("one product" for {count} = 1).
				const expected = placeholdersOf(englishText).filter(
					(p) => !(typeof message !== 'string' && p === '{count}')
				);
				for (const p of expected) expect(text, where).toContain(p);
				for (const p of placeholdersOf(text))
					expect(placeholdersOf(englishText), where).toContain(p);
				expect(tagsOf(text), where).toEqual(tagsOf(texts(message)[0]));
			}
		}
	});

	it('has the guide, with the headings of the English one', () => {
		const source = translations[`./human.${locale}.md`];
		if (!ALL_REQUIRED && !source) return;
		expect(source, `src/lib/docs/human.${locale}.md`).toBeDefined();
		const levels = (markdown: string) =>
			[...markdown.matchAll(/^(#{2,6}) /gm)].map((m) => m[1].length);
		const english = readFileSync(join(import.meta.dirname, '../docs/human.md'), 'utf8');
		expect(levels(source!)).toEqual(levels(english));
		expect(render(source!, human.anchors).anchors).toEqual(human.anchors);
		// Code is code: every block exactly as in the English guide (comments included), in the same order.
		const blocks = (markdown: string) =>
			[...markdown.matchAll(/^```[^\n]*\n[\s\S]*?^```$/gm)].map((m) => m[0]);
		expect(blocks(source!)).toEqual(blocks(english));
		// The links that name a network stay, so local builds can still rewrite them (human.ts).
		for (const token of ['%PRODUCTION_SITE%', '%SANDBOX_SITE%'])
			expect(source!.split(token).length, token).toBe(english.split(token).length);
	});
});
