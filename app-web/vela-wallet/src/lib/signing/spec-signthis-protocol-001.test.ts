/**
 * SIGNTHIS-PROTOCOL-001 held to the requester (spec 111 D16): every SignThis
 * request the Vela core builds, and every answer it accepts, validates
 * against the specification's JSON Schemas
 * (`docs/spec/SIGNTHIS-PROTOCOL-001/request.schema.json`, `answer.schema.json`).
 *
 * The requests are the core's own vectors (`rust/crates/vela-core/tests/vectors/signthis/`):
 * the core's tests regenerate them byte for byte (`signthis_support`,
 * `signthis_answer.rs`), so they are what the core sends. The pins are held to
 * SignThis's releases: a version Vela accepts is one SignThis published.
 * The page's side of the same schemas is checked in services/signthis
 * (`dev/protocol-schemas.test.ts`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { assertSupported, validate } from '../../../../../scripts/spec/json-schema.mjs';

const ROOT = join(import.meta.dirname, '../../../../..');
const read = (path: string) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const SPEC = 'docs/spec/SIGNTHIS-PROTOCOL-001';
const requestSchema = read(`${SPEC}/request.schema.json`);
const answerSchema = read(`${SPEC}/answer.schema.json`);
const VECTORS = 'rust/crates/vela-core/tests/vectors/signthis';

type Case = { name: string; request?: string; answer?: string };
const cases = (file: string): Case[] => read(`${VECTORS}/${file}`).cases;

function conforms(schema: Record<string, unknown>, value: unknown, label: string) {
	const errors = validate(schema, value);
	expect(errors, `${label}: ${errors.join('; ')}`).toEqual([]);
}

test('the schemas use only what the validator checks', () => {
	expect(() => assertSupported(requestSchema)).not.toThrow();
	expect(() => assertSupported(answerSchema)).not.toThrow();
});

describe('every request the core builds is a SIGNTHIS-PROTOCOL-001 request', () => {
	for (const file of ['requests.json', 'ceremonies.json']) {
		test(file, () => {
			const list = cases(file);
			expect(list.length).toBeGreaterThan(0);
			for (const c of list) conforms(requestSchema, JSON.parse(c.request!), `${file} ${c.name}`);
		});
	}

	test('the requests name the protocol version and Vela’s rpId', () => {
		for (const c of [...cases('requests.json'), ...cases('ceremonies.json')]) {
			const request = JSON.parse(c.request!);
			expect(request.v).toBe(1);
			// Spec 114 (C1): every new key's rpId.
			expect(request.rpId).toBe('signthis.getvela.app');
		}
	});
});

test('every answer the core accepts is a SIGNTHIS-PROTOCOL-001 answer', () => {
	const list = cases('answers.json');
	expect(list.length).toBeGreaterThan(0);
	for (const c of list) {
		const answer = JSON.parse(c.answer!);
		conforms(answerSchema, answer, c.name);
		expect(answer.result, c.name).toBeDefined();
	}
});

test('the versions the core pins are SignThis releases, none revoked', () => {
	const pins = readFileSync(join(ROOT, 'rust/crates/vela-core/src/signthis/pins.rs'), 'utf8');
	const pinned = new Set(
		[...pins.matchAll(/const H_[0-9A-Z]+: &str = "([0-9a-f]{64})"/g)].map((m) => m[1])
	);
	expect(pinned.size).toBeGreaterThan(0);
	const releases = read('services/signthis/releases.json').releases as {
		H: string;
		revoked: boolean;
	}[];
	for (const H of pinned) {
		const release = releases.find((r) => r.H === H);
		expect(release, `pinned ${H} is not a SignThis release`).toBeDefined();
		expect(release!.revoked).toBe(false);
	}
	// The identifier page names the same releases.
	const page = readFileSync(join(ROOT, SPEC, 'README.md'), 'utf8');
	for (const H of pinned) expect(page).toContain(H);
});
