// Vendored from signthis.dev src/core/json-keys.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Duplicate keys in JSON text.
//
// JSON.parse keeps the last of two equal keys without a word. Another parser may keep the first,
// so an explainer (SPEC §4.1) handed the same bytes could show a different request than the page.
// A request with a duplicate key is therefore rejected.

/**
 * The first key that appears twice in one object of `text`, or null if there is none.
 * Keys are compared after unescaping, so "a" and "a" are the same key.
 *
 * `text` MUST be valid JSON (JSON.parse accepted it). The scan relies on that: it only tracks
 * strings, brackets and commas, and skips everything else (numbers, literals, colons, spaces).
 */
export function findDuplicateKey(text: string): string | null {
  // One entry per open container: the keys seen so far in an object, null for an array.
  const open: (Set<string> | null)[] = [];
  // The next string is a key of the innermost object (just after "{" or after "," in an object).
  let atKey = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      let end = i + 1;
      while (text[end] !== '"') {
        end += text[end] === "\\" ? 2 : 1;
      }
      if (atKey) {
        const keys = open[open.length - 1]!;
        const key = JSON.parse(text.slice(i, end + 1)) as string;
        if (keys.has(key)) {
          return key;
        }
        keys.add(key);
        atKey = false;
      }
      i = end;
    } else if (char === "{") {
      open.push(new Set());
      atKey = true;
    } else if (char === "[") {
      open.push(null);
      atKey = false;
    } else if (char === "}" || char === "]") {
      open.pop();
      atKey = false;
    } else if (char === ",") {
      atKey = open[open.length - 1] instanceof Set;
    }
  }
  return null;
}
