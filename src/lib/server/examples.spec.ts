// The API's examples are real: re-run the engine on the example request and
// compare with the snapshot every document reads (refresh with `-u`).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { evidenceOf } from '#lib/explain/evidence.ts';
import type { ReportJson } from '#lib/explain/types.ts';
import { inspectOnServer } from './engine.ts';
import { EXAMPLES, EXAMPLE_REQUEST, examplesFrom } from './examples.ts';
import { llmsTxt } from './llms.ts';
import { configOf } from './handlers.ts';
import { openapi } from './openapi.ts';

const offline = vi.fn<typeof fetch>(() => Promise.reject(new Error('offline')));

describe('examples', () => {
	it('are exactly what the engine produces for the example request', async () => {
		const run = await inspectOnServer(
			{ request: JSON.stringify(EXAMPLE_REQUEST) },
			{ fetch: offline }
		);
		expect(run.report.kind).toBe('Classified');
		const fresh = examplesFrom(
			run.report as { value: Record<string, unknown> },
			evidenceOf(run.report as unknown as ReportJson)
		);
		await expect(`${JSON.stringify(fresh, null, '\t')}\n`).toMatchFileSnapshot(
			'./examples.snapshot.txt'
		);
		// Enums on the wire are { kind } objects, never bare strings.
		expect(EXAMPLES.briefLead.id).toEqual({ kind: expect.any(String) });
		expect(EXAMPLES.brief.when).toEqual({ kind: expect.any(String) });
		expect((EXAMPLES.overview.what as { id: unknown }).id).toEqual({ kind: expect.any(String) });
	});

	it('are what the OpenAPI document (and so the /docs page) shows', () => {
		const schemas = (
			openapi('https://elume.test') as {
				components: { schemas: Record<string, { example?: unknown }> };
			}
		).components.schemas;
		expect(schemas.Brief.example).toEqual(EXAMPLES.brief);
		expect(schemas.BriefLine.example).toEqual(EXAMPLES.briefLead);
		expect(schemas.GistItem.example).toEqual(EXAMPLES.gistItem);
		expect(schemas.Gist.example).toEqual(EXAMPLES.gist);
		expect(schemas.Overview.example).toEqual(EXAMPLES.overview);
		expect(schemas.Layer.example).toEqual(EXAMPLES.layerFacts);
	});

	it('are what /llms.txt and docs/api.md show', () => {
		const text = llmsTxt(
			'https://elume.test',
			configOf(new Request('https://elume.test/'), {}, { dev: false })
		);
		expect(text).toContain(JSON.stringify(EXAMPLES.briefLead));
		const doc = readFileSync(new URL('../../../docs/api.md', import.meta.url), 'utf8');
		const block = (name: string) => {
			const m = new RegExp(`<!-- example: ${name} -->\\s*\`\`\`json\\n([\\s\\S]*?)\\n\`\`\``).exec(
				doc
			);
			expect(m, `docs/api.md has the ${name} example`).not.toBeNull();
			return JSON.parse(m![1]);
		};
		expect(block('briefLead')).toEqual(EXAMPLES.briefLead);
		expect(block('gistItem')).toEqual(EXAMPLES.gistItem);
		expect(block('overview')).toEqual(EXAMPLES.overview);
		expect(block('layerHeadlines')).toEqual(EXAMPLES.layerHeadlines);
		expect(text).toContain(JSON.stringify(EXAMPLES.overview));
	});
});
