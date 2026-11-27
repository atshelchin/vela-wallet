// The homepage in the browser: picks the visitor's language, draws the page again in it with the
// language menu, reads releases.json once, and starts the version list and the demo.

/// <reference lib="dom" />

import { chooseLocale, isLocaleCode, LOCALES, type LocaleCode } from "../locale/locales.ts";
import { textOf } from "./i18n/index.ts";
import { homeBody, type PageContext } from "./home.ts";
import { Demo } from "./demo.ts";
import { readReleases, type Releases, Versions } from "./versions.ts";
import { toDom } from "./vnode.ts";

declare const SIGNTHIS_BUN: string;

const REMEMBER = "signthis-locale";

function remembered(): string | null {
  try {
    return localStorage.getItem(REMEMBER);
  } catch {
    return null;
  }
}

function remember(code: LocaleCode): void {
  try {
    localStorage.setItem(REMEMBER, code);
  } catch {
    // Storage may be off; the choice then lasts for this visit.
  }
}

// The wordmark's hashed file name, as the build wrote it.
const mark = (document.querySelector("img[src*='mark.']")?.getAttribute("src") ?? "").replace(/^.*\//, "");
let locale = chooseLocale(navigator.languages ?? [navigator.language], remembered());
let releases: Releases = { state: "loading" };
const versions = new Versions();
const demo = new Demo();

function render(): void {
  const ctx: PageContext = { t: textOf(locale), locale, root: "", mark };
  const html = document.documentElement;
  html.lang = LOCALES[locale].htmlLang;
  html.dir = LOCALES[locale].dir;
  document.title = ctx.t.title;
  document.querySelector("meta[name='description']")?.setAttribute("content", ctx.t.description);

  const scroll = window.scrollY;
  const body = document.body;
  while (body.firstChild !== null) body.removeChild(body.firstChild);
  for (const node of homeBody(ctx, SIGNTHIS_BUN, true)) body.appendChild(toDom(node));
  window.scrollTo(0, scroll);

  const select = document.getElementById("locale") as HTMLSelectElement | null;
  select?.addEventListener("change", () => {
    if (isLocaleCode(select.value)) {
      locale = select.value;
      remember(locale);
      render();
    }
  });
  versions.mount(document.getElementById("versions-app")!, ctx, releases);
  demo.mount(document.getElementById("demo-app")!, ctx, releases);
}

render();
if (location.hash.length > 1) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
void readReleases().then((result) => {
  releases = result;
  versions.update(releases);
  demo.update(releases);
});
