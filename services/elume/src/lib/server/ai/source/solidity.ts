/**
 * A conservative Solidity scanner: comments and strings masked, braces
 * matched, contracts and their members found with their line ranges. No
 * compiler: names are resolved within a contract, its bases (as far as the
 * files name them), libraries and file-level definitions; whatever this cannot
 * resolve is said, never guessed.
 */

export type MemberKind =
	| 'function'
	| 'modifier'
	| 'constructor'
	| 'fallback'
	| 'receive'
	| 'error'
	| 'event'
	| 'struct'
	| 'enum'
	| 'variable'
	| 'using';

export interface Member {
	kind: MemberKind;
	name: string;
	/** The contract it is declared in ('' for a file-level definition). */
	contract: string;
	file: string;
	/** Parameter types, normalised (functions, modifiers, errors, events). */
	params: string[];
	/** 1-based first and last line of the definition. */
	start: number;
	end: number;
	/** First line of the NatSpec right above it (or `start`). */
	doc: number;
	/** The definition with comments and strings masked (for scanning). */
	masked: string;
	/** The definition as written (for string literals, e.g. revert reasons). */
	raw: string;
	/** `using L for T`: the library. */
	library?: string;
}

export interface ContractDef {
	name: string;
	kind: 'contract' | 'abstract' | 'library' | 'interface' | 'file';
	file: string;
	bases: string[];
	start: number;
	end: number;
	members: Member[];
}

/** Comments and string literals replaced by spaces (newlines kept), so braces and names can be scanned. */
export function mask(text: string): string {
	const out = text.split('');
	let i = 0;
	const blank = (from: number, to: number) => {
		for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' ';
	};
	while (i < text.length) {
		const c = text[i];
		const n = text[i + 1];
		if (c === '/' && n === '/') {
			const end = text.indexOf('\n', i);
			const stop = end === -1 ? text.length : end;
			blank(i, stop);
			i = stop;
		} else if (c === '/' && n === '*') {
			const end = text.indexOf('*/', i + 2);
			const stop = end === -1 ? text.length : end + 2;
			blank(i, stop);
			i = stop;
		} else if (c === '"' || c === "'") {
			let k = i + 1;
			while (k < text.length && text[k] !== c && text[k] !== '\n') k += text[k] === '\\' ? 2 : 1;
			// Keep the quotes, blank the content: a string is one token.
			blank(i + 1, Math.min(k, text.length));
			i = k + 1;
		} else i++;
	}
	return out.join('');
}

const lineStarts = (text: string) => {
	const starts = [0];
	for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
	return starts;
};
const lineAt = (starts: number[], offset: number) => {
	let lo = 0;
	let hi = starts.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (starts[mid] <= offset) lo = mid;
		else hi = mid - 1;
	}
	return lo + 1;
};

/** The offset of the bracket closing the one at `open` (same kind), or -1. */
function closing(masked: string, open: number): number {
	const o = masked[open];
	const c = o === '{' ? '}' : o === '(' ? ')' : ']';
	let depth = 0;
	for (let i = open; i < masked.length; i++) {
		if (masked[i] === o) depth++;
		else if (masked[i] === c && --depth === 0) return i;
	}
	return -1;
}

/** Split at top-level commas. */
const splitTop = (text: string) => {
	const parts: string[] = [];
	let depth = 0;
	let from = 0;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (ch === '(' || ch === '[' || ch === '{') depth++;
		else if (ch === ')' || ch === ']' || ch === '}') depth--;
		else if (ch === ',' && depth === 0) {
			parts.push(text.slice(from, i));
			from = i + 1;
		}
	}
	parts.push(text.slice(from));
	return parts.map((p) => p.trim()).filter(Boolean);
};

/** A parameter's type, as the ABI would name an elementary one. */
export function normaliseType(param: string): string {
	const tokens = param
		.replace(/\s+/g, ' ')
		.trim()
		.split(' ')
		.filter((t) => !['memory', 'calldata', 'storage', 'indexed', 'payable'].includes(t));
	let type =
		tokens.length > 1 && /^[A-Za-z_]\w*$/.test(tokens.at(-1)!)
			? tokens.slice(0, -1).join('')
			: tokens.join('');
	type = type
		.replace(/^uint(?=$|\[)/, 'uint256')
		.replace(/^int(?=$|\[)/, 'int256')
		.replace(/^byte(?=$|\[)/, 'bytes1');
	return type;
}

const KEYWORD =
	/^(?:function|modifier|constructor|fallback|receive|error|event|struct|enum|using|pragma|import)$/;

function membersOf(
	masked: string,
	raw: string,
	starts: number[],
	file: string,
	contract: string,
	from: number,
	to: number
): Member[] {
	const members: Member[] = [];
	const rawLines = raw.split('\n');
	const docOf = (line: number) => {
		let l = line - 1;
		while (l >= 1) {
			const t = rawLines[l - 1].trim();
			if (t.startsWith('///') || t.startsWith('/**') || t.startsWith('*') || t.startsWith('*/'))
				l--;
			else break;
		}
		return l + 1;
	};
	let i = from;
	while (i < to) {
		// The next statement at this depth: skip blanks and stray semicolons.
		while (i < to && /[\s;]/.test(masked[i])) i++;
		if (i >= to) break;
		const rest = masked.slice(i, Math.min(to, i + 400));
		const word = /^([A-Za-z_]\w*)/.exec(rest)?.[1] ?? '';
		let end: number;
		let kind: MemberKind;
		let name: string;
		let params: string[] = [];
		let library: string | undefined;
		if (['function', 'modifier', 'constructor', 'fallback', 'receive'].includes(word)) {
			kind = word as MemberKind;
			const m = /^(?:function|modifier)\s+([A-Za-z_]\w*)/.exec(rest);
			name = m?.[1] ?? word;
			// Solidity < 0.6: `function () external payable` is the fallback.
			if (word === 'function' && !m) {
				kind = 'fallback';
				name = 'fallback';
			}
			const open = masked.indexOf('(', i);
			let k = i + word.length;
			if (open !== -1 && open < to && (kind !== 'modifier' || /^modifier\s+\w+\s*\(/.test(rest))) {
				const close = closing(masked, open);
				params = splitTop(masked.slice(open + 1, close)).map(normaliseType);
				k = close + 1;
			}
			// The header runs to the first `{` or `;` outside parentheses.
			let depth = 0;
			while (k < to) {
				const ch = masked[k];
				if (ch === '(') depth++;
				else if (ch === ')') depth--;
				else if (depth === 0 && (ch === '{' || ch === ';')) break;
				k++;
			}
			end = masked[k] === '{' ? closing(masked, k) : k;
		} else if (word === 'struct' || word === 'enum') {
			kind = word;
			name = /^(?:struct|enum)\s+([A-Za-z_]\w*)/.exec(rest)?.[1] ?? '';
			const open = masked.indexOf('{', i);
			end = closing(masked, open);
		} else if (word === 'error' || word === 'event') {
			kind = word;
			name = /^(?:error|event)\s+([A-Za-z_]\w*)/.exec(rest)?.[1] ?? '';
			const open = masked.indexOf('(', i);
			const close = closing(masked, open);
			params = splitTop(masked.slice(open + 1, close)).map(normaliseType);
			end = masked.indexOf(';', close);
		} else if (word === 'using') {
			kind = 'using';
			library = /^using\s+([A-Za-z_][\w.]*)/.exec(rest)?.[1];
			name = library ?? '';
			end = masked.indexOf(';', i);
		} else if (word === 'pragma' || word === 'import') {
			end = masked.indexOf(';', i);
			i = end === -1 ? to : end + 1;
			continue;
		} else {
			// A state variable (or a constant): up to its `;` outside brackets.
			kind = 'variable';
			let depth = 0;
			let k = i;
			while (k < to) {
				const ch = masked[k];
				if (ch === '(' || ch === '[' || ch === '{') depth++;
				else if (ch === ')' || ch === ']' || ch === '}') depth--;
				else if (ch === ';' && depth === 0) break;
				k++;
			}
			end = k;
			const decl = masked.slice(i, end).split(/=(?!>)/)[0];
			name = /([A-Za-z_]\w*)\s*$/.exec(decl)?.[1] ?? '';
			if (KEYWORD.test(name)) name = '';
		}
		if (end === -1 || end < i) break;
		const start = lineAt(starts, i);
		const last = lineAt(starts, end);
		if (name) {
			members.push({
				kind,
				name,
				contract,
				file,
				params,
				start,
				end: last,
				doc: docOf(start),
				masked: masked.slice(i, end + 1),
				raw: raw.slice(i, end + 1),
				...(library && { library })
			});
		}
		i = end + 1;
	}
	return members;
}

/** Every contract, library and interface in the files, with its members; file-level ones as kind "file". */
export function parseSources(files: Record<string, string>): ContractDef[] {
	const defs: ContractDef[] = [];
	for (const [file, raw] of Object.entries(files)) {
		if (!/\.sol$/i.test(file)) continue;
		const masked = mask(raw);
		const starts = lineStarts(raw);
		const spans: [number, number][] = [];
		const re = /\b(abstract\s+contract|contract|library|interface)\s+([A-Za-z_]\w*)([^{;]*)\{/g;
		for (const m of masked.matchAll(re)) {
			const open = m.index + m[0].length - 1;
			// Inside another contract's span: a name in a string or the like; skip.
			if (spans.some(([a, b]) => open > a && open < b)) continue;
			const close = closing(masked, open);
			if (close === -1) continue;
			spans.push([m.index, close]);
			const head = m[3];
			const bases = /\bis\b([\s\S]*)$/.exec(head)?.[1];
			defs.push({
				name: m[2],
				kind: m[1].startsWith('abstract')
					? 'abstract'
					: (m[1] as 'contract' | 'library' | 'interface'),
				file,
				bases: bases ? splitTop(bases).map((b) => /^([A-Za-z_][\w.]*)/.exec(b)?.[1] ?? b) : [],
				start: lineAt(starts, m.index),
				end: lineAt(starts, close),
				members: membersOf(masked, raw, starts, file, m[2], open + 1, close)
			});
		}
		// File-level definitions: whatever lies outside every contract span.
		const outside: Member[] = [];
		let at = 0;
		for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
			if (a > at) outside.push(...membersOf(masked, raw, starts, file, '', at, a));
			at = b + 1;
		}
		if (at < masked.length)
			outside.push(...membersOf(masked, raw, starts, file, '', at, masked.length));
		const fileLevel = outside.filter((m) => m.kind !== 'variable' || /constant/.test(m.masked));
		if (fileLevel.length) {
			defs.push({
				name: '',
				kind: 'file',
				file,
				bases: [],
				start: 1,
				end: starts.length,
				members: fileLevel
			});
		}
	}
	return defs;
}

/** A contract and its bases, most derived first (an approximation of C3 that suffices for lookup). */
export function lineage(defs: ContractDef[], name: string, file?: string): ContractDef[] {
	const byName = (n: string, prefer?: string) =>
		defs.find((d) => d.name === n && (!prefer || d.file === prefer)) ??
		defs.find((d) => d.name === n && d.kind !== 'file');
	const out: ContractDef[] = [];
	const visit = (d: ContractDef | undefined) => {
		if (!d || out.includes(d)) return;
		out.push(d);
		for (const b of [...d.bases].reverse()) visit(byName(b.split('.').at(-1)!));
	};
	visit(byName(name, file));
	return out;
}
