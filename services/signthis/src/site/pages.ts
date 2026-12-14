// The pages of the site that are drawn from its text: the build writes each in English, and the
// browser draws it again in the visitor's language (site.ts).

import { developersBody } from "./developers.ts";
import { homeBody } from "./home.ts";
import type { Strings } from "./i18n/index.ts";
import type { PageContext, SitePage } from "./layout.ts";
import { securityBody } from "./security.ts";
import type { VNode } from "./vnode.ts";

export interface SitePageSpec {
  /** The page's <title>. */
  title(t: Strings): string;
  body(ctx: PageContext, bun: string, interactive: boolean): VNode[];
  /** Whether the page fetches from its own site (releases.json, the signing page it checks). */
  fetches: boolean;
}

export const PAGES: Record<SitePage, SitePageSpec> = {
  home: { title: (t) => t.title, body: (ctx, _bun, interactive) => homeBody(ctx, interactive), fetches: true },
  developers: { title: (t) => `${t.navDevelopers} · SignThis`, body: (ctx, _bun, interactive) => developersBody(ctx, interactive), fetches: false },
  security: { title: (t) => `${t.navSecurity} · SignThis`, body: securityBody, fetches: true },
};
