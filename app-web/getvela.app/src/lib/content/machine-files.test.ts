import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { llmsFullTxt, llmsTxt, MACHINE_FILES, machineFileText } from './machine-files.ts';

const REPO = join(import.meta.dirname, '../../../../..');
const read = (path: string) => readFileSync(join(REPO, path), 'utf8');

function walk(dir: string): string[] {
	return readdirSync(join(REPO, dir)).flatMap((name) => {
		const path = `${dir}/${name}`;
		return statSync(join(REPO, path)).isDirectory() ? walk(path) : [path];
	});
}

describe('the files served to programs (spec 111 D16; whitepaper A.13)', () => {
	test.each(MACHINE_FILES.map((f) => [f.path, f]))('%s is its source, byte for byte', (_, file) => {
		expect(
			Buffer.from(machineFileText(file), 'utf8').equals(readFileSync(join(REPO, file.source)))
		).toBe(true);
	});

	test('every file of docs/spec is served', () => {
		const served = new Set(MACHINE_FILES.map((f) => f.source));
		expect(walk('docs/spec').filter((p) => !served.has(p))).toEqual([]);
	});

	test('llms.txt lists every file at its address, and llms-full.txt holds every Markdown text', () => {
		const list = llmsTxt();
		const full = llmsFullTxt();
		for (const f of MACHINE_FILES) {
			expect(list).toContain(`](https://getvela.app${f.path}): `);
			if (f.full) expect(full).toContain(machineFileText(f).trimEnd());
		}
	});
});

// `llms.txt` is generated from MACHINE_FILES at build time; this copy is committed so that it
// exists, and can be read and cited, without a build (scripts/spec/agent-acceptance/BRIEF.md).
// After an intended change: VELA_WRITE_LLMS_TXT=1 bun run test:unit -- --run machine-files
describe('the committed llms.txt (src/content/llms.txt)', () => {
	const committed = 'app-web/getvela.app/src/content/llms.txt';
	test('is what the build serves at /llms.txt, byte for byte', () => {
		if (process.env.VELA_WRITE_LLMS_TXT === '1') writeFileSync(join(REPO, committed), llmsTxt());
		expect(read(committed)).toBe(llmsTxt());
	});
});

describe('whitepaper A.13: the worked example is the vectors', () => {
	const w = JSON.parse(read('docs/spec/VELA-ACCOUNT-001/vectors.json')).walkthrough;
	const values: string[] = [
		w.create.signThisRequest,
		w.create.requestHash,
		w.create.signThisUrl,
		w.create.answer,
		w.create.publicKey,
		w.account.address,
		w.account.saltNonce
	];
	for (const op of w.operations) {
		values.push(
			op.signThisRequest,
			op.requestHash,
			op.signThisUrl,
			op.answer,
			op.callData,
			op.safeOpHash,
			op.signature.userOpSignature,
			op.userOpHash,
			JSON.stringify(op.sendRequest),
			JSON.stringify(op.receiptRequest),
			JSON.stringify(op.calls),
			op.estimateRequest.params[0].signature,
			op.fingerprint
		);
		// A.13.9: the deploying transaction, found by its events through the agent's own RPC.
		if (op.confirm)
			values.push(
				JSON.stringify(op.confirm.request),
				JSON.stringify(op.confirm.result),
				op.confirm.transactionHash
			);
	}
	values.push(
		w.create.fingerprint,
		w.message.signThisRequest,
		w.message.requestHash,
		w.message.signThisUrl,
		w.message.answer,
		w.message.safeMessageHash,
		w.message.originalHash,
		w.message.signature.contractSignature,
		w.message.signature.erc6492Signature,
		w.message.isValidSignature.params[0].data,
		JSON.stringify(w.record)
	);
	test.each(['whitepaper.md', 'zh/whitepaper.md'])(
		'%s shows every value as the vectors hold it',
		(file) => {
			const text = read(`app-web/getvela.app/src/content/docs/${file}`);
			expect(values.filter((v) => !text.includes(v))).toEqual([]);
		}
	);
});
