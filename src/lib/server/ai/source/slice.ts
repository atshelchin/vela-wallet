/**
 * The part of a contract's sources that says what one call does: the called
 * function whole (with its NatSpec), the modifiers it uses, the functions it
 * calls (depth ≤ 3, as far as names resolve), the errors and events it
 * names, the state it touches (declarations only), and every site that
 * raises the error a run reverted with. Never whole repositories: within
 * a token budget, the called function stays whole and the rest is cut from
 * the far end, and what was cut is said.
 */
import { literal } from '#lib/explain/regex.ts';
import type { AbiEntry, ContractSource } from './fetch.ts';
import { selectorOf } from './keccak.ts';
import { lineage, parseSources, type ContractDef, type Member } from './solidity.ts';

export interface SourcePiece {
	file: string;
	/** The lines it shows (sorted; a function's are contiguous, declarations may not be). */
	lines: number[];
	/** "function claim", "modifier onlyOwner", "declarations", "reverts with NothingToClaim" (a raising site, alone or after its own label). */
	what: string;
	/** 0: the called function; 1, 2, 3: callees by depth; reverts and declarations ranked between. */
	rank: number;
}

export interface SourceSlice {
	contract: string;
	target: string;
	/** The called function as found, or why not. */
	called: { name: string; file: string; from: number; to: number } | null;
	notFound?: string;
	pieces: SourcePiece[];
	/** What was left out for the budget, by name. */
	cut: string[];
	/** Names called that no definition in these files resolves (external calls, interfaces). */
	unresolved: string[];
	/** The error a run reverted with, matched by selector against the ABI and the sources. */
	revertError?: { name: string; signature: string; selector: string; sites: number };
	tokens: number;
}

export interface SliceRequest {
	/** The call's canonical signature as the report decoded it ("claim(uint256,address,uint256,bytes32[])"). */
	signature: string;
	/**
	 * No call to look up (a party's code, a verifying contract): the public or external functions
	 * whose body `test` matches are the entry points, each taken whole with its modifiers and
	 * callees, at most `max` (default 4). `what` names each piece.
	 */
	entries?: { test: (body: string) => boolean; what: (name: string) => string; max?: number };
	/** A run's revert: a custom error's selector, or an Error(string) reason. */
	revert?: { selector?: string; reason?: string };
	budgetTokens?: number;
	maxDepth?: number;
}

/** About 3 bytes a token for code (a high estimate, as prompt.ts's). */
export const codeTokens = (text: string) => Math.ceil(new TextEncoder().encode(text).length / 3);

/** Yul built-ins (inline assembly): not calls of the contract's own functions. */
const YUL = new Set(
	(
		'add sub mul div sdiv mod smod exp not lt gt slt sgt eq iszero and or xor byte shl shr sar ' +
		'addmod mulmod signextend keccak256 pop mload mstore mstore8 sload sstore tload tstore msize gas ' +
		'address balance selfbalance caller callvalue calldataload calldatasize calldatacopy codesize ' +
		'codecopy extcodesize extcodecopy returndatasize returndatacopy mcopy extcodehash create create2 ' +
		'call callcode delegatecall staticcall return revert selfdestruct invalid log0 log1 log2 log3 log4 ' +
		'chainid basefee blobbasefee origin gasprice blockhash coinbase timestamp number prevrandao ' +
		'gaslimit stop datasize dataoffset datacopy'
	).split(' ')
);

const NOT_CALLS = new Set([
	'if',
	'for',
	'while',
	'return',
	'returns',
	'require',
	'assert',
	'revert',
	'emit',
	'new',
	'mapping',
	'function',
	'keccak256',
	'sha256',
	'ripemd160',
	'ecrecover',
	'abi',
	'type',
	'payable',
	'address',
	'bool',
	'string',
	'bytes',
	'unchecked',
	'assembly',
	'delete',
	'super',
	'this',
	'catch',
	'try',
	'modifier',
	'event',
	'error',
	'blockhash',
	'gasleft',
	'addmod',
	'mulmod',
	'selfdestruct',
	'push',
	'pop',
	'concat',
	'encode',
	'encodePacked',
	'encodeCall',
	'encodeWithSelector',
	'encodeWithSignature',
	'decode',
	'wrap',
	'unwrap'
]);
const isTypeCast = (name: string) => /^(?:u?int\d*|bytes\d*|address|bool|string|bytes)$/.test(name);

const canonical = (inputs: AbiEntry['inputs'] = []): string =>
	inputs
		.map((i) =>
			i.type.startsWith('tuple') ? `(${canonical(i.components)})${i.type.slice(5)}` : i.type
		)
		.join(',');

/** A custom error's name and signature from its 4-byte selector: the ABI first, then the sources. */
export function errorOf(
	selector: string,
	abi: AbiEntry[],
	defs: ContractDef[]
): { name: string; signature: string } | null {
	const want = selector.toLowerCase();
	for (const e of abi) {
		if (e.type !== 'error' || !e.name) continue;
		const signature = `${e.name}(${canonical(e.inputs)})`;
		if (selectorOf(signature) === want) return { name: e.name, signature };
	}
	for (const d of defs) {
		for (const m of d.members) {
			if (m.kind !== 'error') continue;
			const signature = `${m.name}(${m.params.join(',')})`;
			if (selectorOf(signature) === want) return { name: m.name, signature };
		}
	}
	return null;
}

const paramsOf = (signature: string) => {
	const inner = /\((.*)\)$/.exec(signature)?.[1] ?? '';
	const parts: string[] = [];
	let depth = 0;
	let from = 0;
	for (let i = 0; i < inner.length; i++) {
		if (inner[i] === '(') depth++;
		else if (inner[i] === ')') depth--;
		else if (inner[i] === ',' && depth === 0) {
			parts.push(inner.slice(from, i));
			from = i + 1;
		}
	}
	if (inner.length) parts.push(inner.slice(from));
	return parts;
};

/** Does a source parameter type stand for this ABI type? Elementary ones must match; others may. */
const sameType = (source: string, abi: string) =>
	source === abi ||
	(!/^(?:u?int\d+|bytes\d*|address|bool|string)(?:\[\d*\])*$/.test(source) &&
		(abi.startsWith('(') || /^(?:u?int8|address)(?:\[\d*\])*$/.test(abi)));

export function sliceSource(source: ContractSource, request: SliceRequest): SourceSlice {
	const budget = request.budgetTokens ?? 20_000;
	const maxDepth = request.maxDepth ?? 3;
	const defs = parseSources(source.files);
	const [targetFile, targetName] = source.target.includes(':')
		? [source.target.slice(0, source.target.lastIndexOf(':')), source.target.split(':').at(-1)!]
		: ['', source.name];
	const chain = lineage(defs, targetName || source.name, targetFile || undefined);
	const libraries = defs.filter((d) => d.kind === 'library');
	const fileLevel = defs.filter((d) => d.kind === 'file');
	const scope = [...chain, ...fileLevel];
	const all = (kind: Member['kind'][], name: string, within = scope) =>
		within.flatMap((d) => d.members.filter((m) => kind.includes(m.kind) && m.name === name));
	/** A definition with a body wins over a declaration (an interface's, an abstract one). */
	const hasBody = (m: Member) =>
		!['function', 'modifier'].includes(m.kind) || m.masked.includes('{');
	const first = (kind: Member['kind'][], name: string, within = scope) => {
		for (const pass of [true, false]) {
			for (const d of within) {
				const found = d.members.filter(
					(m) => kind.includes(m.kind) && m.name === name && (!pass || hasBody(m))
				);
				if (found.length) return found;
			}
		}
		return [];
	};

	const out: SourceSlice = {
		contract: targetName || source.name,
		target: source.target,
		called: null,
		pieces: [],
		cut: [],
		unresolved: [],
		tokens: 0
	};
	if (!chain.length) {
		out.notFound = `the compilation target ${source.target || source.name} is not in the sources served`;
		return out;
	}

	// The called function: by name, then by parameter types among overloads.
	const name = /^([A-Za-z_]\w*)\(/.exec(request.signature)?.[1] ?? '';
	const types = paramsOf(request.signature);
	const candidates = first(['function'], name, chain).filter(
		(m) => m.params.length === types.length
	);
	const called =
		candidates.find((m) => m.params.every((t, i) => sameType(t, types[i]))) ??
		(candidates.length === 1 ? candidates[0] : undefined);
	if (!called && !name && !request.entries) out.notFound = 'no decoded function to look up';

	const taken = new Map<Member, { rank: number; what: string }>();
	const take = (m: Member, rank: number, what: string) => {
		const had = taken.get(m);
		if (!had || had.rank > rank) taken.set(m, { rank, what });
	};
	/** A raising site: taken as one, or, already taken (the called function), said to raise it too. */
	const raises = (m: Member, what: string) => {
		const had = taken.get(m);
		if (had && had.rank <= 1.5) {
			if (!had.what.includes(what)) taken.set(m, { ...had, what: `${had.what}; ${what}` });
		} else take(m, 1.5, what);
	};
	const unresolved = new Set<string>();
	/** Callees past the depth limit: named, not shown. */
	const beyond = new Set<string>();
	const usings = chain.flatMap((d) =>
		d.members.filter((m) => m.kind === 'using').map((m) => m.library!)
	);

	/** Where a member's own names resolve: its contract's lineage (a library: itself), then file level. */
	const scopeOf = (m: Member): ContractDef[] => {
		const own = defs.find((d) => d.name === m.contract && d.file === m.file);
		if (!own || own.kind === 'file') return scope;
		if (own.kind === 'library') return [own, ...fileLevel];
		return chain.includes(own) ? scope : [...lineage(defs, own.name, own.file), ...fileLevel];
	};
	/** What a function body names: callees, modifiers, errors, events, state, types. */
	const walk = (m: Member, depth: number) => {
		const here = scopeOf(m);
		const firstHere = (kind: Member['kind'][], n: string) => first(kind, n, here);
		const body = m.masked;
		const rank = depth;
		// Modifiers in its header.
		const header = body.slice(0, body.indexOf('{') === -1 ? body.length : body.indexOf('{'));
		for (const w of header.matchAll(/\b([A-Za-z_]\w*)\b/g)) {
			for (const mod of firstHere(['modifier'], w[1]))
				take(mod, Math.max(1, rank), `modifier ${mod.name}`);
		}
		const inner = body.slice(header.length);
		const next: Member[] = [];
		// Internal calls: f(…), super.f(…), Lib.f(…), x.f(…) with `using Lib for …`.
		for (const c of inner.matchAll(/(?:\b([A-Za-z_]\w*)\s*\.\s*)?\b([A-Za-z_]\w*)\s*\(/g)) {
			const [, owner, fn] = c;
			if (NOT_CALLS.has(fn) || isTypeCast(fn) || (!owner && YUL.has(fn))) continue;
			if (all(['error', 'event', 'struct'], fn).length) continue;
			let found: Member[] = [];
			if (owner === 'abi') continue;
			if (!owner || owner === 'super' || owner === 'this') found = firstHere(['function'], fn);
			if (!found.length && owner) {
				const lib = libraries.find((l) => l.name === owner);
				// `Base.f(…)`: an explicit call of a base contract's own function.
				const base = defs.find(
					(d) => d.name === owner && (d.kind === 'contract' || d.kind === 'abstract')
				);
				if (lib) found = lib.members.filter((x) => x.kind === 'function' && x.name === fn);
				else if (base) found = first(['function'], fn, lineage(defs, base.name, base.file));
				else
					found = libraries
						.filter((l) => usings.includes(l.name))
						.flatMap((l) => l.members.filter((x) => x.kind === 'function' && x.name === fn));
			}
			if (!found.length) {
				// A contract or interface type (a cast like IERC20(x)) is no call.
				if (!defs.some((d) => d.name === fn)) unresolved.add(owner ? `${owner}.${fn}` : fn);
				continue;
			}
			if (depth + 1 > maxDepth) {
				for (const f of found)
					if (!taken.has(f)) beyond.add(`${f.contract ? `${f.contract}.` : ''}${f.name}`);
				continue;
			}
			for (const f of found) if (f !== m && !taken.has(f)) next.push(f);
			for (const f of found)
				if (f !== m) take(f, depth + 1, `function ${f.contract ? `${f.contract}.` : ''}${f.name}`);
		}
		for (const e of inner.matchAll(/\brevert\s+([A-Za-z_]\w*)\s*\(|\b([A-Z]\w*)\s*\(/g)) {
			for (const err of all(['error'], e[1] ?? e[2])) take(err, 4, 'declarations');
		}
		for (const e of inner.matchAll(/\bemit\s+([A-Za-z_]\w*)/g)) {
			for (const ev of all(['event'], e[1])) take(ev, 4, 'declarations');
		}
		for (const w of new Set([...inner.matchAll(/\b([A-Za-z_]\w*)\b/g)].map((x) => x[1]))) {
			for (const v of firstHere(['variable'], w)) take(v, depth <= 1 ? 4 : 6, 'declarations');
			for (const st of firstHere(['struct', 'enum'], w)) take(st, 6, 'declarations');
		}
		if (depth < maxDepth) for (const f of next) walk(f, depth + 1);
	};
	const entries = request.entries;
	if (!called && !name && entries) {
		// Entry points by what their bodies do: public or external functions with a body.
		const seen = new Set<string>();
		const picked = chain
			.flatMap((d) => d.members)
			.filter((m) => m.kind === 'function' && hasBody(m))
			.filter((m) => {
				const head = m.masked.slice(0, Math.max(0, m.masked.indexOf('{')));
				return /\b(?:external|public)\b/.test(head) && !/\b(?:view|pure)\b/.test(head);
			})
			.filter((m) => entries.test(m.masked))
			.filter(
				(m) =>
					!seen.has(`${m.name}(${m.params.join(',')})`) &&
					!!seen.add(`${m.name}(${m.params.join(',')})`)
			)
			.slice(0, entries.max ?? 4);
		for (const m of picked) take(m, 0, entries.what(m.name));
		for (const m of picked) walk(m, 0);
		const lead = picked[0];
		if (lead) out.called = { name: lead.name, file: lead.file, from: lead.doc, to: lead.end };
		else
			out.notFound = `${out.contract}'s source (as read) has no public function of the kind looked for`;
	} else if (called) {
		take(called, 0, `function ${called.name} (the called function)`);
		walk(called, 0);
		out.called = { name: called.name, file: called.file, from: called.doc, to: called.end };
	} else if (name) {
		// Not defined here: say what was read. A fallback that hands calls on (a proxy, a
		// diamond's facets) is shown, and the code it hands them to is named as not read.
		const fallback = first(['fallback'], 'fallback', chain)[0];
		if (fallback) {
			take(fallback, 0, 'fallback (what runs for a function this contract does not define)');
			walk(fallback, 0);
			const hands = /\bdelegatecall\b/.test(fallback.masked);
			out.notFound = `${out.contract}'s source (as read) defines no ${name}; ${
				hands
					? 'its fallback hands such calls on, by delegatecall, to other code (a facet or an implementation) that these sources do not include'
					: 'its fallback runs instead'
			}`;
		} else {
			out.notFound = `${out.contract}'s source (as read) defines no ${request.signature}, and its bases in these files do not either`;
		}
	}

	// The run's revert: every site that raises it.
	const rev = request.revert;
	if (rev?.selector) {
		const err = errorOf(rev.selector, source.abi, defs);
		if (err) {
			const sites = [...scope, ...libraries].flatMap((d) =>
				d.members.filter(
					(m) =>
						['function', 'modifier'].includes(m.kind) &&
						new RegExp(
							`\\brevert\\s+${literal(err.name)}\\s*\\(|[,(]\\s*${literal(err.name)}\\s*\\(`
						).test(m.masked)
				)
			);
			for (const s of sites) raises(s, `reverts with ${err.name}`);
			// The error's declaration is where it is named, not where it is raised.
			for (const d of all(['error'], err.name, [...scope, ...libraries]))
				take(d, 1.5, `the error ${err.name} (declared)`);
			out.revertError = { ...err, selector: rev.selector.toLowerCase(), sites: sites.length };
		}
	} else if (rev?.reason) {
		const lit = JSON.stringify(rev.reason);
		const sites = [...scope, ...libraries].flatMap((d) =>
			d.members.filter((m) => ['function', 'modifier'].includes(m.kind) && m.raw.includes(lit))
		);
		for (const s of sites) raises(s, `reverts with "${rev.reason}"`);
		out.revertError = {
			name: rev.reason,
			signature: `Error(${lit})`,
			selector: '0x08c379a0',
			sites: sites.length
		};
	}
	out.unresolved = [...unresolved].sort();
	for (const b of beyond) {
		if (![...taken.keys()].some((m) => `${m.contract ? `${m.contract}.` : ''}${m.name}` === b)) {
			out.cut.push(`${b} (called beyond depth ${maxDepth})`);
		}
	}

	// Pieces: functions and modifiers whole (with NatSpec); declarations grouped per file.
	const ranked = [...taken.entries()].sort(
		(a, b) => a[1].rank - b[1].rank || a[0].start - b[0].start
	);
	const pieces: SourcePiece[] = [];
	const declarations = new Map<string, { lines: Set<number>; rank: number }>();
	for (const [m, { rank, what }] of ranked) {
		const span = Array.from({ length: m.end - m.doc + 1 }, (_, k) => m.doc + k);
		if (what === 'declarations') {
			const d = declarations.get(m.file) ?? { lines: new Set<number>(), rank };
			for (const l of span) d.lines.add(l);
			d.rank = Math.min(d.rank, rank);
			declarations.set(m.file, d);
		} else pieces.push({ file: m.file, lines: span, what, rank });
	}
	for (const [file, d] of declarations) {
		pieces.push({
			file,
			lines: [...d.lines].sort((a, b) => a - b),
			what: 'declarations',
			rank: d.rank
		});
	}
	// Overlaps (a revert site that is also a callee): keep the better-ranked one.
	pieces.sort((a, b) => a.rank - b.rank);
	const shown = new Map<string, Set<number>>();
	const kept: SourcePiece[] = [];
	for (const p of pieces) {
		const seen = shown.get(p.file) ?? new Set<number>();
		const lines = p.lines.filter((l) => !seen.has(l));
		if (!lines.length) continue;
		for (const l of lines) seen.add(l);
		shown.set(p.file, seen);
		kept.push({ ...p, lines });
	}

	// The budget: the called function always; the rest from the far end.
	let tokens = 0;
	for (const p of kept) {
		const cost = codeTokens(render(source, p));
		if (p.rank === 0 || tokens + cost <= budget) {
			out.pieces.push(p);
			tokens += cost;
		} else out.cut.push(`${p.what} (${p.file}:${p.lines[0]}-${p.lines.at(-1)})`);
	}
	out.tokens = tokens;
	return out;
}

/**
 * The code a fallback hands calls to, when it names it: the state variable, immutable or
 * constant used as the `delegatecall` target (through one local alias), with a constant's
 * literal address when it has one. Null when the fallback delegates to nothing it names.
 */
export function fallbackDelegateOf(
	source: ContractSource
): { name: string; literal: string | null } | null {
	const defs = parseSources(source.files);
	const targetName = source.target.includes(':') ? source.target.split(':').at(-1)! : source.name;
	const targetFile = source.target.includes(':')
		? source.target.slice(0, source.target.lastIndexOf(':'))
		: undefined;
	const chain = lineage(defs, targetName || source.name, targetFile);
	const fallback = chain.flatMap((d) => d.members).find((m) => m.kind === 'fallback');
	if (!fallback || !/\bdelegatecall\b/.test(fallback.masked)) return null;
	const body = fallback.masked;
	let id =
		/\bdelegatecall\s*\(\s*gas\s*\(\s*\)\s*,\s*([A-Za-z_]\w*)/.exec(body)?.[1] ??
		/\b(?:address\s*\(\s*)?([A-Za-z_]\w*)\s*\)?\s*\.\s*delegatecall\s*\(/.exec(body)?.[1] ??
		null;
	if (!id) return null;
	// One local alias: `address delegate = extensionDelegate;`.
	const alias = new RegExp(
		`\\b${literal(id)}\\s*(?::=|=)\\s*([A-Za-z_]\\w*)\\s*(?:\\(\\s*\\))?\\s*;`
	).exec(body)?.[1];
	if (alias) id = alias;
	const variable = chain
		.flatMap((d) => d.members)
		.find((m) => m.kind === 'variable' && m.name === id);
	if (!variable) return null;
	const lit = /=\s*(0x[0-9a-fA-F]{40})\b/.exec(variable.raw)?.[1] ?? null;
	return { name: id, literal: lit };
}

/** A piece's text with its line numbers ("430| …"); a gap in the lines is "…". */
export function render(source: ContractSource, piece: SourcePiece): string {
	const lines = (source.files[piece.file] ?? '').split('\n');
	const out: string[] = [];
	let last = 0;
	for (const n of piece.lines) {
		if (last && n !== last + 1) out.push('   …');
		out.push(`${n}| ${lines[n - 1] ?? ''}`);
		last = n;
	}
	return out.join('\n');
}

/** "src/MerkleDistributor.sol:131-151" or, for scattered lines, "src/A.sol:30,45-47". */
export function rangeOf(piece: SourcePiece): string {
	const runs: string[] = [];
	let from = piece.lines[0];
	let prev = from;
	for (const n of [...piece.lines.slice(1), Number.NaN]) {
		if (n === prev + 1) {
			prev = n;
			continue;
		}
		runs.push(from === prev ? `${from}` : `${from}-${prev}`);
		from = prev = n;
	}
	return `${piece.file}:${runs.join(',')}`;
}
