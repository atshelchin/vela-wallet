// A Markdown subset, exactly what the specification documents use: headings (#, ##, ###),
// paragraphs, lists (- and 1.) whose items may hold a table or a fenced block, tables, fenced
// code, blockquotes, and the inline markup of inline.ts. Anything else is a paragraph, and
// markdown.test.ts fails if any markup is left unconverted in the ten documents.

import { inline, type LinkResolver } from "./inline.ts";
import { el, textOf, type VElement, type VNode } from "./vnode.ts";

const HEADING = /^(#{1,6}) +(.*)$/;
const FENCE = /^```([a-z]*)\s*$/;
const FENCE_END = /^```\s*$/;
const ITEM = /^(-|\d+\.) +/;
const TABLE_RULE = /^\|( *:?-+:? *\|)+ *$/;

export interface Document {
  /** The blocks of the document. */
  blocks: VNode[];
  /** The first heading's text. */
  title: string;
  /** The level-2 headings, for a table of contents. */
  sections: { id: string; text: string }[];
}

/** A heading's id: lower case, letters, digits and hyphens (GitHub's rule), unique in the document. */
function slugger(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s/g, "-");
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}-${n}`;
  };
}

const isBlank = (line: string) => line.trim() === "";

/** Splits a table row at the pipes that are not escaped. */
function cells(row: string): string[] {
  const inner = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

interface State {
  link: LinkResolver;
  slug: (text: string) => string;
  headings: { level: number; id: string; text: string }[];
}

function startsBlock(line: string): boolean {
  return HEADING.test(line) || FENCE.test(line) || ITEM.test(line) || line.startsWith("|") || line.startsWith(">");
}

/** The lines of one list item, without its marker and indentation, and the index after it. */
function listItem(lines: string[], start: number): { body: string[]; next: number } {
  const first = lines[start]!;
  const marker = ITEM.exec(first)![0];
  const body = [first.slice(marker.length)];
  let i = start + 1;
  while (i < lines.length) {
    const line = lines[i]!;
    if (isBlank(line)) {
      // A blank line continues the item only when indented content follows.
      let j = i;
      while (j < lines.length && isBlank(lines[j]!)) j++;
      if (j < lines.length && /^ {2,}\S/.test(lines[j]!)) {
        for (; i < j; i++) body.push("");
        continue;
      }
      break;
    }
    if (/^ {2,}/.test(line)) {
      body.push(line.replace(/^ {2,4}/, ""));
    } else if (!startsBlock(line)) {
      body.push(line); // a lazy continuation of the item's paragraph
    } else {
      break;
    }
    i++;
  }
  return { body, next: i };
}

function blocks(lines: string[], state: State): VNode[] {
  const out: VNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (isBlank(line)) {
      i++;
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading !== null) {
      const level = heading[1]!.length;
      const content = inline(heading[2]!, state.link);
      const text = content.map(textOf).join("");
      const id = state.slug(text);
      state.headings.push({ level, id, text });
      out.push(el(`h${level}`, { id }, ...content));
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence !== null) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !FENCE_END.test(lines[i]!)) code.push(lines[i++]!);
      if (i === lines.length) throw new Error(`unclosed code fence: ${line}`);
      i++;
      out.push(el("pre", {}, el("code", fence[1] === "" ? {} : { class: `language-${fence[1]}` }, code.join("\n"))));
      continue;
    }
    if (line.startsWith("|") && TABLE_RULE.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.startsWith("|")) rows.push(cells(lines[i++]!));
      out.push(
        el(
          "div",
          { class: "table" },
          el(
            "table",
            {},
            el("thead", {}, el("tr", {}, ...head.map((cell) => el("th", {}, ...inline(cell, state.link))))),
            el("tbody", {}, ...rows.map((row) => el("tr", {}, ...row.map((cell) => el("td", {}, ...inline(cell, state.link)))))),
          ),
        ),
      );
      continue;
    }
    if (line.startsWith(">")) {
      const quoted: string[] = [];
      while (i < lines.length && lines[i]!.startsWith(">")) quoted.push(lines[i++]!.replace(/^> ?/, ""));
      out.push(el("blockquote", {}, ...blocks(quoted, state)));
      continue;
    }
    const item = ITEM.exec(line);
    if (item !== null) {
      const ordered = item[1] !== "-";
      const start = ordered ? Number.parseInt(item[1]!, 10) : 1;
      const items: VElement[] = [];
      while (i < lines.length && ITEM.exec(lines[i]!) !== null && (ITEM.exec(lines[i]!)![1] !== "-") === ordered) {
        const { body, next } = listItem(lines, i);
        const content = blocks(body, state);
        // A one-paragraph item is written without its <p>.
        const only = content.length === 1 && typeof content[0] !== "string" ? content[0] : null;
        items.push(el("li", {}, ...(only !== null && only.tag === "p" ? only.children : content)));
        i = next;
        while (i < lines.length && isBlank(lines[i]!) && ITEM.test(lines[i + 1] ?? "")) i++;
      }
      out.push(el(ordered ? "ol" : "ul", ordered && start !== 1 ? { start: String(start) } : {}, ...items));
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && !isBlank(lines[i]!) && (paragraph.length === 0 || !startsBlock(lines[i]!))) paragraph.push(lines[i++]!);
    out.push(el("p", {}, ...inline(paragraph.join("\n"), state.link)));
  }
  return out;
}

/** Converts a document. `link` resolves every link target, and throws on one that does not resolve. */
export function markdown(source: string, link: LinkResolver): Document {
  const state: State = { link, slug: slugger(), headings: [] };
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const result = blocks(lines, state);
  return {
    blocks: result,
    title: state.headings.find((h) => h.level === 1)?.text ?? "",
    sections: state.headings.filter((h) => h.level === 2).map(({ id, text }) => ({ id, text })),
  };
}
