// The English messages, the source every other language is translated from. One file per area of the site, so that
// several people (or agents) can work on different areas at once: messages/<locale>/<area>.json.
import account from './messages/en/account.json';
import checkout from './messages/en/checkout.json';
import common from './messages/en/common.json';
import connect from './messages/en/connect.json';
import dashboard from './messages/en/dashboard.json';
import docs from './messages/en/docs.json';
import errors from './messages/en/errors.json';
import home from './messages/en/home.json';
import login from './messages/en/login.json';
import stats from './messages/en/stats.json';
import wallet from './messages/en/wallet.json';

export const EN = {
	account,
	checkout,
	common,
	connect,
	dashboard,
	docs,
	errors,
	home,
	login,
	stats,
	wallet
};

export type Catalog = typeof EN;
export type Area = keyof Catalog;
export const AREAS = Object.keys(EN) as Area[];

/** A message: text with {placeholders}, or, for a count, one text per plural category (Intl.PluralRules). */
export type Message = string | Partial<Record<Intl.LDMLPluralRule, string>>;

/** Every message key, `area.key`: checked by TypeScript wherever t() is called. */
export type Key = {
	[A in Area]: `${A}.${Extract<keyof Catalog[A], string>}`;
}[Area];
