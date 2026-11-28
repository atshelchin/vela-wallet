// A page of the site in the browser (the homepage, the developers page, the security page): picks
// the visitor's language, draws the page again in it with the language menu, reads releases.json
// once where the page needs it, and starts the version list and the demo where the page has them.

/// <reference lib="dom" />

import { chooseLocale, isLocaleCode, LOCALES } from "../locale/locales.ts";
import { rememberedLocale, rememberLocale, type StorageLike } from "../locale/remember.ts";
import { Demo } from "./demo.ts";
import { hashGrid, LUMEN_TEXT } from "./home.ts";
import { fill, textOf } from "./i18n/index.ts";
import { isSitePage, ownerOf, type PageContext } from "./layout.ts";
import { LumenFigure } from "./lumen-figure.ts";
import { PAGES } from "./pages.ts";
import { Specimen } from "./specimen.ts";
import { newest, readReleases, type Releases, Versions } from "./versions.ts";
import { toDom } from "./vnode.ts";

declare const SIGNTHIS_BUN: string;
declare const SIGNTHIS_RP_ID: string;

/** Local storage, or null where reading it throws (storage turned off). */
const storage: StorageLike | null = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();

// Which page this is, as the build wrote it on <body>.
const pageName = document.body.dataset.page;
const page = isSitePage(pageName) ? pageName : "home";
const spec = PAGES[page];
// The wordmark's hashed file name, as the build wrote it.
const mark = (document.querySelector("img[src*='mark.']")?.getAttribute("src") ?? "").replace(/^.*\//, "");
let locale = chooseLocale(navigator.languages ?? [navigator.language], rememberedLocale(storage));
let releases: Releases = { state: "loading" };
const versions = new Versions();
const demo = new Demo();
// Whose own deployment this is, or null on the official site (layout.ts).
const own = ownerOf(SIGNTHIS_RP_ID, location.hostname);
const specimen = new Specimen();
const lumen = new LumenFigure(LUMEN_TEXT);
// H of the signing page, as the build wrote it on the homepage; releases.json has the last word.
let version: string | null = document.getElementById("version-hash")?.dataset.h ?? null;

function render(): void {
  const ctx: PageContext = { t: textOf(locale), locale, root: "", mark, page, version, own };
  const html = document.documentElement;
  html.lang = LOCALES[locale].htmlLang;
  html.dir = LOCALES[locale].dir;
  document.title = spec.title(ctx.t);
  document.querySelector("meta[name='description']")?.setAttribute("content", ctx.t.description);

  const scroll = window.scrollY;
  const body = document.body;
  while (body.firstChild !== null) body.removeChild(body.firstChild);
  for (const node of spec.body(ctx, SIGNTHIS_BUN, true)) body.appendChild(toDom(node));
  window.scrollTo(0, scroll);

  const select = document.getElementById("locale") as HTMLSelectElement | null;
  select?.addEventListener("change", () => {
    if (isLocaleCode(select.value)) {
      locale = select.value;
      rememberLocale(storage, locale);
      render();
    }
  });
  const versionsRoot = document.getElementById("versions-app");
  if (versionsRoot !== null) versions.mount(versionsRoot, ctx, releases);
  const demoRoot = document.getElementById("demo-app");
  if (demoRoot !== null) demo.mount(demoRoot, ctx, releases);
  const slip = document.querySelector<HTMLElement>(".slip");
  if (slip !== null) specimen.mount(slip, ctx);
  const lumenSlot = document.getElementById("lumen-slot");
  if (lumenSlot !== null) lumen.mount(lumenSlot, fill(ctx.t.codeAlt, { text: LUMEN_TEXT }));
}

render();
if (location.hash.length > 1) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
if (spec.fetches) {
  void readReleases().then((result) => {
    releases = result;
    // Only what this page has: the demo checks the signing page as soon as it learns of a version.
    if (document.getElementById("versions-app") !== null) versions.update(releases);
    if (document.getElementById("demo-app") !== null) demo.update(releases);
    // The version the demo opens is the one the homepage shows.
    const H = result.state === "ready" ? (newest(result.list)?.H ?? null) : version;
    if (H !== version) {
      version = H;
      document.getElementById("version-hash")?.replaceWith(toDom(hashGrid(version)));
    }
  });
}
