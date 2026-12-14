/**
 * The docs page's examples, built from the server's OpenAPI document (the
 * same source of truth as /api/v1/openapi.json and /llms.txt), so the page
 * cannot describe fields the API does not have.
 */

type Schema = Record<string, unknown>;
type Doc = {
	components: { schemas: Record<string, Schema> };
	paths: Record<string, Record<string, Schema>>;
};

const deref = (doc: Doc, s: Schema): Schema => {
	const ref = s.$ref;
	return typeof ref === 'string' ? deref(doc, doc.components.schemas[ref.split('/').pop()!]) : s;
};

/** An example value for a schema: its own example, else a skeleton ("…" for strings, one item for arrays). */
export function exampleOf(doc: Doc, schema: Schema, depth = 0): unknown {
	const s = deref(doc, schema);
	if ('example' in s) return s.example;
	if ('const' in s) return s.const;
	const one = (s.oneOf ?? s.anyOf) as Schema[] | undefined;
	if (one?.length) return exampleOf(doc, one[0], depth);
	if (Array.isArray(s.enum)) return s.enum[0];
	const type = Array.isArray(s.type) ? s.type[0] : s.type;
	if (type === 'object' || s.properties) {
		if (depth > 3) return {};
		const props = (s.properties ?? {}) as Record<string, Schema>;
		return Object.fromEntries(
			Object.entries(props).map(([k, v]) => [k, exampleOf(doc, v, depth + 1)])
		);
	}
	if (type === 'array')
		return depth > 3 ? [] : [exampleOf(doc, (s.items ?? {}) as Schema, depth + 1)];
	if (type === 'integer' || type === 'number') return 0;
	if (type === 'boolean') return false;
	if (type === 'null') return null;
	return '…';
}

/** Every property name the document defines anywhere (for the docs test). */
export function fieldsOf(doc: Doc): Set<string> {
	const out = new Set<string>();
	const walk = (v: unknown) => {
		if (Array.isArray(v)) v.forEach(walk);
		else if (v && typeof v === 'object') {
			const o = v as Record<string, unknown>;
			if (o.properties && typeof o.properties === 'object') {
				for (const k of Object.keys(o.properties)) out.add(k);
			}
			Object.values(o).forEach(walk);
		}
	};
	walk(doc);
	return out;
}

/** The error statuses the API documents, with their codes, across every path. */
export function errorsOf(doc: Doc): { status: string; description: string }[] {
	const seen = new Map<string, string>();
	for (const methods of Object.values(doc.paths)) {
		for (const op of Object.values(methods)) {
			const responses = (op.responses ?? {}) as Record<string, { description?: string }>;
			for (const [status, r] of Object.entries(responses)) {
				if (Number(status) >= 400 && !seen.has(status)) seen.set(status, r.description ?? '');
			}
		}
	}
	return [...seen.entries()]
		.sort(([a], [b]) => Number(a) - Number(b))
		.map(([status, description]) => ({ status, description }));
}

/** The examples the docs page shows, from the document. */
export function docsExamples(doc: Doc) {
	const schemas = doc.components.schemas;
	return {
		inspectResponse: JSON.stringify(exampleOf(doc, schemas.InspectResponse), null, 2),
		explainResponse: JSON.stringify(
			{
				explanation: exampleOf(doc, schemas.Explanation),
				evidence: [{}],
				charged: exampleOf(doc, schemas.Charged)
			},
			null,
			2
		),
		errors: errorsOf(doc)
	};
}
