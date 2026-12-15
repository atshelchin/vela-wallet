/**
 * The language a server render is in, decided once per request by its URL alone (hooks.server.ts
 * and the root layout use it): the locale prefix of the path, English when there is none. No
 * cookie, header or query overrides it (`?lang=` redirects before this is asked; see
 * #lib/locale/url.ts). /embed takes its language from its embedder (`lang` in its fragment or
 * message, else the browser's), decided in the page: it renders in English first.
 */
export { requestLang, requestLocale, withHtmlLang } from '#lib/locale/request.ts';
