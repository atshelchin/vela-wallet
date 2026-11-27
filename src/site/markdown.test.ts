import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildSite } from "./build-site.ts";
import { inline } from "./inline.ts";
import { markdown } from "./markdown.ts";
import { toHtml, type VNode } from "./vnode.ts";

const ROOT = join(import.meta.dir, "../..");
const FILES = ["SPEC", "CHANNELS", "DEPLOY", "EXAMPLES", "AIRKEYS"].flatMap((d) => [`${d}.md`, `${d}.zh.md`]);
const keep = (target: string) => ({ href: target });

/** Every text node outside code, with the tag of the element that holds it. */
function prose(nodes: VNode[], parent = "", out: { tag: string; text: string }[] = []): { tag: string; text: string }[] {
  for (const node of nodes) {
    if (typeof node === "string") out.push({ tag: parent, text: node });
    else if (node.tag !== "code" && node.tag !== "pre") prose(node.children, node.tag, out);
  }
  return out;
}

describe("the Markdown subset", () => {
  test("blocks and inline markup", () => {
    const doc = markdown(
      [
        "# Title",
        "",
        "> **Rule.** A [link](SPEC.md).",
        "",
        "1. One `a|b`",
        "2. Two:",
        "",
        "   | A | B |",
        "   | --- | --- |",
        "   | `x \\| y` | **z** |",
        "",
        "- item",
        "",
        "  ```",
        "  code <here>",
        "  ```",
        "",
        "## Sec 1.2 `op`",
        "Para line one",
        "line two",
      ].join("\n"),
      keep,
    );
    const html = doc.blocks.map(toHtml).join("");
    expect(html).toBe(
      '<h1 id="title">Title</h1>' +
        '<blockquote><p><strong>Rule.</strong> A <a href="SPEC.md">link</a>.</p></blockquote>' +
        "<ol><li>One <code>a|b</code></li><li><p>Two:</p>" +
        '<div class="table"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td><code>x | y</code></td><td><strong>z</strong></td></tr></tbody></table></div></li></ol>' +
        "<ul><li><p>item</p><pre><code>code &lt;here&gt;</code></pre></li></ul>" +
        '<h2 id="sec-12-op">Sec 1.2 <code>op</code></h2>' +
        "<p>Para line one\nline two</p>",
    );
    expect(doc.title).toBe("Title");
    expect(doc.sections).toEqual([{ id: "sec-12-op", text: "Sec 1.2 op" }]);
  });

  test("inline: escapes, nesting, and a link resolver that refuses", () => {
    expect(inline("a \\* b **`c`** [`d`](x)", keep).map(toHtml).join("")).toBe('a * b <strong><code>c</code></strong> <a href="x"><code>d</code></a>');
    expect(() => inline("[a](nowhere)", () => { throw new Error("no"); })).toThrow("no");
  });

  test("an unclosed fence is an error, not a paragraph", () => {
    expect(() => markdown("```\ncode", keep)).toThrow("unclosed");
  });

  for (const file of FILES) {
    test(`${file}: nothing is left unconverted`, () => {
      const doc = markdown(readFileSync(join(ROOT, file), "utf8"), keep);
      expect(doc.title).not.toBe("");
      for (const { tag, text } of prose(doc.blocks)) {
        expect(`${file} <${tag}> ${text}`).not.toMatch(/\*\*|\]\(|`|\\[|*`]|^ *#{1,6} |^\s*\|.*\|\s*$/m);
        if (tag === "p" || tag === "li") expect(`${file} <${tag}> ${text}`).not.toMatch(/^<[a-z0-9]+> (> |- |\d+\. )/);
      }
      // Every table row has as many cells as its header.
      const html = doc.blocks.map(toHtml).join("\n");
      for (const table of html.match(/<table>[\s\S]*?<\/table>/g) ?? []) {
        const widths = (table.match(/<tr>[\s\S]*?<\/tr>/g) ?? []).map((row) => (row.match(/<t[hd]>/g) ?? []).length);
        expect(new Set(widths).size).toBe(1);
      }
    });
  }
});

describe("the document pages", () => {
  let files: Map<string, Uint8Array>;

  test("build", async () => {
    files = await buildSite({ root: ROOT, bun: "1.4.4" });
    expect([...files.keys()].filter((n) => n.startsWith("docs/")).sort()).toEqual(
      ["airkeys", "channels", "deploy", "examples", "spec"].flatMap((d) => [`docs/${d}.html`, `docs/${d}.zh.html`]).sort(),
    );
  });

  test("every link between pages resolves, anchors included", () => {
    const text = (name: string) => new TextDecoder().decode(files.get(name)!);
    const ids = (name: string) => new Set([...text(name).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const name of [...files.keys()].filter((n) => n.endsWith(".html"))) {
      for (const [, href] of text(name).matchAll(/<(?:a|link|img|script)\b[^>]*? (?:href|src)="([^"]+)"/g)) {
        if (/^https:\/\//.test(href!)) continue;
        const url = new URL(href!, `https://site.test/${name}`);
        let target = url.pathname.slice(1);
        if (target === "" || target.endsWith("/")) target += "index.html";
        if (target === "releases.json") continue; // written by build.ts beside the site
        expect(`${name} → ${href} ${files.has(target) ? "exists" : "missing"}`).toBe(`${name} → ${href} exists`);
        if (url.hash !== "") expect(`${name} → ${href} ${ids(target).has(decodeURIComponent(url.hash.slice(1))) ? "anchored" : "no anchor"}`).toBe(`${name} → ${href} anchored`);
      }
    }
  });

  test("a document links to the other documents in its own language", () => {
    const zh = new TextDecoder().decode(files.get("docs/spec.zh.html")!);
    expect(zh).toContain('href="channels.zh.html"');
    expect(zh).toContain('<html lang="zh-Hans-CN"');
    const en = new TextDecoder().decode(files.get("docs/spec.html")!);
    expect(en).toContain('href="channels.html"');
    expect(en).toContain('href="https://elume.dev" rel="noopener noreferrer"');
  });
});
