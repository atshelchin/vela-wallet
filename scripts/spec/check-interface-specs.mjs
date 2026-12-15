#!/usr/bin/env node
/**
 * The interface specifications under docs/spec/ are well formed (spec 111 D16).
 *
 *   node scripts/spec/check-interface-specs.mjs
 *
 * - VELA-RELAY-API-001 (openrpc.json): method names are unique; every schema reachable from a
 *   method and every component schema uses only keywords the validators implement; every worked
 *   example's params and result validate against the method's own schemas; every error a method
 *   lists is a component error.
 * - SIGNTHIS-PROTOCOL-001 and -002: both JSON Schemas use only implemented keywords; each README's
 *   worked example validates; the normative files (services/signthis SPEC.md, CHANNELS.md,
 *   DEPLOY.md) hash to the LAST revision of -002's normative.json — an edit without an appended
 *   revision fails (the specification is append-only); -001's text, kept where its last revision
 *   says (`at`), hashes to that revision; -002's schemas are -001's but for `$id` and `title`.
 * - ELUME-API-001 (openapi.json): every component schema uses only implemented keywords; every
 *   200 declares a schema; every example in it validates.
 * - The validator bites: a broken copy of an example is refused (self-test).
 *
 * Whether the implementations conform is checked beside them: services/vela-relay (cargo test),
 * services/signthis (bun test), services/elume (vitest), the web wallet (vitest) and the
 * independent client (vectors mode).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertSupported, resolvePointer, validate } from './json-schema.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const readJson = (path) => JSON.parse(read(path));

let failures = 0;
let checks = 0;
const fail = (message) => {
	failures++;
	console.log(`FAIL  ${message}`);
};
const ok = (message) => console.log(`OK    ${message}`);
function expectNone(label, problems) {
	checks++;
	if (problems.length === 0) ok(label);
	else fail(`${label}\n        ${problems.join('\n        ')}`);
}
function supported(label, schema, root) {
	try {
		assertSupported(schema, root, label);
		return [];
	} catch (error) {
		return [error.message];
	}
}

// --- VELA-RELAY-API-001 -------------------------------------------------------------------------
{
	const doc = readJson('docs/spec/VELA-RELAY-API-001/openrpc.json');
	const names = doc.methods.map((m) => m.name);
	expectNone('VELA-RELAY-API-001: method names are unique', names.filter((n, i) => names.indexOf(n) !== i));
	const problems = [];
	for (const [name, schema] of Object.entries(doc.components.schemas)) problems.push(...supported(name, schema, doc));
	for (const m of doc.methods) {
		for (const p of m.params) problems.push(...supported(`${m.name}.${p.name}`, p.schema, doc));
		problems.push(...supported(`${m.name} result`, m.result.schema, doc));
	}
	expectNone('VELA-RELAY-API-001: every schema uses only implemented keywords', problems);
	for (const m of doc.methods) {
		const errs = [];
		if (!m.examples?.length) errs.push('no worked example');
		for (const ex of m.examples ?? []) {
			ex.params.forEach((p, i) => {
				const declared = m.params[i];
				if (!declared || declared.name !== p.name) errs.push(`${ex.name}: param ${i} is ${p.name}, declared ${declared?.name}`);
				else errs.push(...validate(declared.schema, p.value, { root: doc, path: `${ex.name}.${p.name}` }));
			});
			m.params.slice(ex.params.length).forEach((p) => p.required && errs.push(`${ex.name}: required ${p.name} missing`));
			errs.push(...validate(m.result.schema, ex.result.value, { root: doc, path: `${ex.name}.result` }));
		}
		for (const e of m.errors ?? []) {
			try {
				resolvePointer(doc, e.$ref);
			} catch (error) {
				errs.push(error.message);
			}
		}
		expectNone(`VELA-RELAY-API-001: ${m.name} examples conform, errors resolve`, errs);
	}
}

// --- SIGNTHIS-PROTOCOL-001 and -002 -----------------------------------------------------------
/**
 * One SignThis protocol identifier: its schemas, its worked example, and its normative text as the
 * last revision of its normative.json records it. A revision may name where the files are kept
 * (`at`: SIGNTHIS-PROTOCOL-001's text, kept byte for byte once -002 holds the canonical place).
 */
function signThisProtocol(id) {
	const dir = `docs/spec/${id}`;
	const request = readJson(`${dir}/request.schema.json`);
	const answer = readJson(`${dir}/answer.schema.json`);
	expectNone(`${id}: both schemas use only implemented keywords`, [
		...supported('request', request, request),
		...supported('answer', answer, answer)
	]);
	// The README's worked example: its request and answer blocks.
	const readme = read(`${dir}/README.md`);
	const blocks = [...readme.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
	const exampleRequest = blocks.find((b) => b.method === 'get');
	const exampleAnswer = blocks.find((b) => b.signer);
	expectNone(`${id}: the worked example request conforms`, exampleRequest ? validate(request, exampleRequest) : ['not found']);
	expectNone(`${id}: the worked example answer conforms`, exampleAnswer ? validate(answer, exampleAnswer) : ['not found']);
	const record = readJson(`${dir}/normative.json`);
	const last = record.revisions.at(-1);
	const drift = record.files.flatMap((file) => {
		const path = last.at?.[file] ?? file;
		// Line endings as committed (a Windows checkout may convert them).
		const sha = createHash('sha256').update(read(path).replace(/\r\n/g, '\n')).digest('hex');
		return sha === last.sha256[file]
			? []
			: [`${path} is ${sha}, the last revision (${last.date}, ${last.kind}) records ${last.sha256[file]}: append a revision to normative.json saying why, or make the change a new identifier`];
	});
	expectNone(`${id}: the normative text is the last recorded revision`, drift);
	return { request, answer };
}

{
	const v1 = signThisProtocol('SIGNTHIS-PROTOCOL-001');
	const v2 = signThisProtocol('SIGNTHIS-PROTOCOL-002');
	// -002 changes one rule, not a message: its schemas are -001's but for their own name.
	const named = ({ $id, title, ...rest }) => JSON.stringify(rest);
	expectNone('SIGNTHIS-PROTOCOL-002: both schemas are SIGNTHIS-PROTOCOL-001\'s but for $id and title', [
		...(named(v1.request) === named(v2.request) ? [] : ['request.schema.json differs']),
		...(named(v1.answer) === named(v2.answer) ? [] : ['answer.schema.json differs'])
	]);
	// Both name the same canonical files; -001's are kept elsewhere once -002 holds them.
	const files = (id) => readJson(`docs/spec/${id}/normative.json`).files.join(' ');
	expectNone('SIGNTHIS-PROTOCOL-001 and -002 record the same normative files', files('SIGNTHIS-PROTOCOL-001') === files('SIGNTHIS-PROTOCOL-002') ? [] : ['the lists differ']);
}

// --- ELUME-API-001 ------------------------------------------------------------------------------
{
	const doc = readJson('docs/spec/ELUME-API-001/openapi.json');
	const problems = [];
	for (const [name, schema] of Object.entries(doc.components.schemas)) problems.push(...supported(name, schema, doc));
	expectNone('ELUME-API-001: every component schema uses only implemented keywords', problems);
	const errs = [];
	for (const [path, item] of Object.entries(doc.paths)) {
		for (const [method, op] of Object.entries(item)) {
			if (!op.responses?.['200']?.content?.['application/json']?.schema) errs.push(`${method} ${path}: 200 has no schema`);
			const bodies = [op.requestBody?.content?.['application/json'], ...Object.values(op.responses ?? {}).map((r) => r.content?.['application/json'])];
			for (const body of bodies.filter(Boolean)) {
				const examples = [...(body.example === undefined ? [] : [body.example]), ...Object.values(body.examples ?? {}).map((e) => e.value)];
				for (const ex of examples) errs.push(...validate(body.schema, ex, { root: doc, path: `${method} ${path}` }));
			}
		}
	}
	expectNone('ELUME-API-001: every 200 declares its schema, every example conforms', errs);
}

// --- self-test: the validator refuses a broken example ------------------------------------------
{
	const doc = readJson('docs/spec/VELA-RELAY-API-001/openrpc.json');
	const send = doc.methods.find((m) => m.name === 'eth_sendUserOperation');
	const op = structuredClone(send.examples[0].params[0].value);
	op.maxFeePerGas = '0x1';
	op.unknown = true;
	checks++;
	if (validate(send.params[0].schema, op, { root: doc }).length >= 2) ok('self-test: a broken operation is refused');
	else fail('self-test: the validator accepted a broken operation');
}

console.log(`\n${checks - failures} OK, ${failures} FAIL`);
process.exit(failures === 0 ? 0 : 1);
