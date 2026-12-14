/**
 * The showcase snapshots were recorded by a core that did not yet type the request's signer
 * (`RequestEnvelope.signer`, txhash V1). The field is added to each recording from the current
 * core's own classification of the recording's request (offline: classifying reads no chain), so
 * the card and the wallet-compare step read it typed, never from a fact's label. Nothing else in a
 * recording changes. `ELUME_WRITE_SIGNER=1 npx vitest --run src/lib/ui/showcase/snapshot-signer`
 * adds it; otherwise each recording must carry the current core's value.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';

const DIR = new URL('./snapshots/', import.meta.url);

describe('each snapshot types its signer as the current core does', () => {
	for (const file of readdirSync(DIR).filter((f) => f.endsWith('.json')))
		it(
			file,
			async () => {
				const path = new URL(file, DIR);
				const snap = JSON.parse(readFileSync(path, 'utf8'));
				const view = await inspectOffline(snap.request, { chain: snap.input?.chain ?? undefined });
				const result = view.result as {
					kind: string;
					value?: { request?: { signer?: string | null } };
				};
				const signer =
					result.kind === 'Classified' ? (result.value?.request?.signer ?? null) : null;
				const req = snap.report?.value?.request;
				if (!req) return void expect(signer).toBeNull();
				if (process.env.ELUME_WRITE_SIGNER && !('signer' in req)) {
					req.signer = signer;
					writeFileSync(path, `${JSON.stringify(snap, null, '\t')}\n`);
				}
				expect(req.signer).toEqual(signer);
			},
			60_000
		);
});
