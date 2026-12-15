#!/usr/bin/env node
/**
 * Spec 113 (option B): put the zone controls of `infra/cloudflare/getvela-zone-guard.json` on the
 * Cloudflare zone `getvela.app` — outside every Worker deploy under it.
 *
 *   node scripts/ops/zone-guard.mjs --plan     what would change (reads only; a token makes it exact)
 *   node scripts/ops/zone-guard.mjs --apply    make it so (needs CLOUDFLARE_API_TOKEN)
 *
 * The token needs, for the zone: Zone Read, Transform Rules Edit, Zone WAF Edit (Read for --plan).
 *
 * Idempotent and narrow: in each phase's entrypoint ruleset it adds or updates exactly the rules
 * of the file, found by their `ref`, and leaves every other rule as it is. A phase with no
 * entrypoint yet gets one holding only these rules. Running it twice changes nothing the second
 * time. It warns when another rule could undo one of these (a `skip` before the block rules, a
 * later rewrite of the same header).
 *
 * Then run `scripts/ops/check-signing-boundary.mjs` to verify the result from outside.
 * docs/ops/signing-boundary.md is the procedure.
 */
import { loadGuard } from './lib/zone-rules.mjs';

const API = 'https://api.cloudflare.com/client/v4';
const FIELDS = ['description', 'expression', 'action', 'action_parameters', 'enabled'];

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
if (!apply && !args.has('--plan')) {
	console.error('usage: zone-guard.mjs --plan | --apply');
	process.exit(2);
}
const token = process.env.CLOUDFLARE_API_TOKEN;
const guard = loadGuard();

async function cf(method, path, body) {
	const response = await fetch(`${API}${path}`, {
		method,
		headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const json = await response.json().catch(() => ({}));
	return { status: response.status, json };
}

function must({ status, json }, what) {
	if (status >= 200 && status < 300 && json.success !== false) return json.result;
	const errors = (json.errors ?? []).map((e) => `${e.code} ${e.message}`).join('; ');
	throw new Error(`${what}: HTTP ${status} ${errors}`);
}

/** Only the fields this file decides, for comparison. */
const shape = (rule) =>
	JSON.stringify(
		Object.fromEntries(FIELDS.map((f) => [f, rule[f] ?? (f === 'enabled' ? true : null)]))
	);

const ours = (rule) =>
	Object.fromEntries(
		[['ref', rule.ref], ...FIELDS.map((f) => [f, rule[f]])].filter(([, v]) => v !== undefined)
	);

function warnings(phase, rules) {
	const out = [];
	const refs = new Set((guard.phases[phase].rules ?? []).map((r) => r.ref));
	const firstOurs = rules.findIndex((r) => refs.has(r.ref));
	rules.forEach((rule, i) => {
		if (refs.has(rule.ref)) return;
		if (
			phase === 'http_request_firewall_custom' &&
			rule.action === 'skip' &&
			rule.enabled !== false &&
			(firstOurs === -1 || i < firstOurs)
		) {
			out.push(
				`rule ${rule.id} (${rule.description ?? rule.expression}) is a skip that runs before these rules: check it cannot skip them`
			);
		}
		if (
			phase === 'http_response_headers_transform' &&
			rule.enabled !== false &&
			(firstOurs === -1 || i > firstOurs)
		) {
			const headers = Object.keys(rule.action_parameters?.headers ?? {}).map((h) =>
				h.toLowerCase()
			);
			if (headers.includes('permissions-policy')) {
				out.push(
					`rule ${rule.id} (${rule.description ?? rule.expression}) also rewrites Permissions-Policy, after this one: it would win`
				);
			}
		}
	});
	return out;
}

async function main() {
	console.log(`zone ${guard.zone} — the signing host ${guard.signing_host} is exempt`);
	if (!token) {
		if (apply) throw new Error('--apply needs CLOUDFLARE_API_TOKEN');
		console.log(
			'\nNo CLOUDFLARE_API_TOKEN: the current rules cannot be read. These rules would be present:\n'
		);
		for (const [phase, body] of Object.entries(guard.phases)) {
			for (const rule of body.rules)
				console.log(`  ${phase}  ${rule.ref}\n    ${rule.action}  ${rule.expression}`);
		}
		return;
	}
	const zones = must(
		await cf('GET', `/zones?name=${encodeURIComponent(guard.zone)}`),
		'zone lookup'
	);
	if (zones.length !== 1) throw new Error(`zone ${guard.zone}: ${zones.length} found`);
	const zoneId = zones[0].id;
	let changes = 0;
	for (const [phase, body] of Object.entries(guard.phases)) {
		console.log(`\n${phase}`);
		const got = await cf('GET', `/zones/${zoneId}/rulesets/phases/${phase}/entrypoint`);
		const entry = got.status === 404 ? null : must(got, `${phase} entrypoint`);
		const existing = entry?.rules ?? [];
		for (const w of warnings(phase, existing)) console.log(`  ! ${w}`);
		if (entry === null) {
			console.log(
				`  no entrypoint yet: create it with ${body.rules.length} rule(s): ${body.rules.map((r) => r.ref).join(', ')}`
			);
			changes += body.rules.length;
			if (apply) {
				must(
					await cf('PUT', `/zones/${zoneId}/rulesets/phases/${phase}/entrypoint`, {
						rules: body.rules.map(ours)
					}),
					`${phase} create`
				);
				console.log('  created');
			}
			continue;
		}
		const others = existing.filter((r) => !body.rules.some((o) => o.ref === r.ref));
		if (others.length)
			console.log(`  ${others.length} other rule(s) in this phase, left as they are`);
		for (const rule of body.rules) {
			const found = existing.find((r) => r.ref === rule.ref);
			if (!found) {
				console.log(`  + add ${rule.ref}`);
				changes++;
				if (apply)
					must(
						await cf('POST', `/zones/${zoneId}/rulesets/${entry.id}/rules`, ours(rule)),
						`add ${rule.ref}`
					);
			} else if (shape(found) !== shape(rule)) {
				const differ = FIELDS.filter(
					(f) => JSON.stringify(found[f] ?? null) !== JSON.stringify(rule[f] ?? null)
				);
				console.log(`  ~ update ${rule.ref} (${differ.join(', ')})`);
				changes++;
				if (apply)
					must(
						await cf(
							'PATCH',
							`/zones/${zoneId}/rulesets/${entry.id}/rules/${found.id}`,
							ours(rule)
						),
						`update ${rule.ref}`
					);
			} else {
				console.log(`  = ${rule.ref} unchanged`);
			}
		}
	}
	console.log(
		`\n${changes === 0 ? 'Nothing to change.' : apply ? `${changes} change(s) applied.` : `${changes} change(s) to apply (--apply).`}`
	);
	if (apply && changes > 0) console.log('Now verify: node scripts/ops/check-signing-boundary.mjs');
}

main().catch((error) => {
	console.error(`zone-guard: ${error.message}`);
	process.exit(1);
});
