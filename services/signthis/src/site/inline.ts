// Inline markup: `code`, **bold**, [text](target) and backslash escapes. The specification
// documents use exactly this inside a paragraph, a list item or a table cell, and the site's own
// text uses the same subset (src/site/i18n/en.ts).

import { el, type VNode } from "./vnode.ts";

/** Turns a link target into attributes; throws on a target that does not resolve. */
export type LinkResolver = (target: string) => Record<string, string>;

const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)/;
const PUNCTUATION = /[!-/:-@[-`{-~]/;

/** The end of a `**` run that closes the one starting before `from`, skipping code spans; -1 if none. */
function closingStars(text: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      if (end === -1) return -1;
      i = end;
    } else if (text.startsWith("**", i)) {
      return i;
    }
  }
  return -1;
}

export function inline(text: string, link: LinkResolver): VNode[] {
  const out: VNode[] = [];
  let buffer = "";
  const flush = () => {
    if (buffer !== "") out.push(buffer);
    buffer = "";
  };
  let i = 0;
  while (i < text.length) {
    const c = text[i]!;
    if (c === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        out.push(el("code", {}, text.slice(i + 1, end)));
        i = end + 1;
        continue;
      }
    } else if (c === "*" && text.startsWith("**", i)) {
      const end = closingStars(text, i + 2);
      if (end > i + 2) {
        flush();
        out.push(el("strong", {}, ...inline(text.slice(i + 2, end), link)));
        i = end + 2;
        continue;
      }
    } else if (c === "[") {
      const match = LINK.exec(text.slice(i));
      if (match !== null) {
        flush();
        out.push(el("a", link(match[2]!), ...inline(match[1]!, link)));
        i += match[0].length;
        continue;
      }
    } else if (c === "\\" && i + 1 < text.length && PUNCTUATION.test(text[i + 1]!)) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }
    buffer += c;
    i++;
  }
  flush();
  return out;
}
