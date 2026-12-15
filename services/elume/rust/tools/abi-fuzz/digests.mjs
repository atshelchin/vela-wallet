// Records ethers' EIP-712 digest for each signature fixture (or that ethers
// refuses it), so elume's digests of realistic requests are anchored to an
// independent implementation. Run after changing a fixture:
//
//   node rust/tools/abi-fuzz/digests.mjs rust/crates/elume-core/src/inspect/fixtures/signatures
import fs from 'node:fs';
import path from 'node:path';
import { TypedDataEncoder } from 'ethers';

const [dir] = process.argv.slice(2);
const out = {};
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'digests.json').sort()) {
	const request = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
	const typed = JSON.parse(request.params[1]);
	const types = { ...typed.types };
	delete types.EIP712Domain;
	try {
		out[file] = TypedDataEncoder.hash(typed.domain, types, typed.message);
	} catch (e) {
		out[file] = { refused: e.shortMessage ?? e.message.split('(')[0].trim() };
	}
}
fs.writeFileSync(path.join(dir, 'digests.json'), JSON.stringify(out, null, 2) + '\n');
console.log(out);
