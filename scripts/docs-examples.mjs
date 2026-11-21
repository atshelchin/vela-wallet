#!/usr/bin/env node
// Rewrites the marked example blocks of docs/api.md (`<!-- example: <name> -->`
// followed by a ```json block) from src/lib/server/examples.snapshot.txt, the
// snapshot of a real engine run. After the core changes:
//
//   npx vitest run --project server src/lib/server/examples.spec.ts -u   # refresh the snapshot
//   node scripts/docs-examples.mjs                       # refresh docs/api.md
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const examples = JSON.parse(
	readFileSync(new URL('src/lib/server/examples.snapshot.txt', root), 'utf8')
);
const file = new URL('docs/api.md', root);
let doc = readFileSync(file, 'utf8');
let count = 0;
doc = doc.replace(
	/(<!-- example: (\w+) -->\s*```json\n)[\s\S]*?(\n```)/g,
	(all, head, name, tail) => {
		if (!(name in examples)) throw new Error(`no example named ${name}`);
		count++;
		return `${head}${JSON.stringify(examples[name], null, '\t')}${tail}`;
	}
);
writeFileSync(file, doc);
console.log(`docs/api.md: ${count} example block(s) refreshed`);
