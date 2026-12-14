/**
 * An identity's name for display. A listed protocol's address on a chain
 * its listing does not cover is the core's claim "same address as X on
 * chain N": said as such, never as X itself. A listed protocol's name
 * reads each locale's natural way where its table has one (zh: "Uniswap 的
 * Universal Router v2", "Safe 的批量工具（MultiSendCallOnly 1.4.1）");
 * any other name is the core's, unchanged (`name.<key>.ts`).
 */
//
// Shared (the explain layer uses it too): no Svelte, no i18n runtime, no
// import from `src/lib/ui`. Plain functions taking a locale code.
import type { LangKey } from '#lib/locale/registry.ts';
import { say } from '#lib/locale/text/say.ts';
import { NAMES_EN } from './name.en.ts';
import { NAMES_ZH } from './name.zh.ts';
import { NAMES_VI } from './name.vi.ts';
import { NAMES_KO } from './name.ko.ts';
import { NAMES_JA } from './name.ja.ts';
import { NAMES_IT } from './name.it.ts';
import { NAMES_TR } from './name.tr.ts';
import { NAMES_ES_MX } from './name.es-MX.ts';
import { NAMES_FR } from './name.fr.ts';
import { NAMES_DE } from './name.de.ts';
import { NAMES_ID } from './name.id.ts';
import { NAMES_PT_BR } from './name.pt-BR.ts';
import { NAMES_ZH_HK } from './name.zh-HK.ts';
import { NAMES_RU } from './name.ru.ts';
import { NAMES_ZH_TW } from './name.zh-TW.ts';

/** Names for the chains people meet most; any other is shown by its ID. */
export const CHAIN_NAMES: Record<string, string> = {
	'1': 'Ethereum',
	'10': 'OP Mainnet',
	'56': 'BNB Chain',
	'100': 'Gnosis',
	'130': 'Unichain',
	'137': 'Polygon',
	'143': 'Monad',
	'196': 'X Layer',
	'480': 'World Chain',
	'1868': 'Soneium',
	'4217': 'Tempo',
	'4663': 'Robinhood Chain',
	'5000': 'Mantle',
	'5042': 'Arc',
	'8217': 'Kaia',
	'42220': 'Celo',
	'57073': 'Ink',
	'324': 'zkSync Era',
	'1116': 'Core',
	'8453': 'Base',
	'42161': 'Arbitrum One',
	'43114': 'Avalanche C-Chain',
	'59144': 'Linea',
	'11155111': 'Sepolia'
};

const OFF_LIST = /^same address as (.+) on chain (\d+)$/;

/** A locale's words for names (`name.<key>.ts`). */
export interface NameWords {
	/** The locale's own names for chains, where it has one (else `CHAIN_NAMES`). */
	chains: Record<string, string>;
	/** A chain with no name, by its ID (`{id}`). */
	chain: string;
	/** "same address as {what} on {chain} (not confirmed…)". */
	sameAddress: string;
	/**
	 * A listed protocol's English name ("Uniswap's Universal Router v2") read the locale's
	 * natural way: a pattern and its template (`{a}`, `{b}`: the pattern's groups, cited).
	 */
	protocols: readonly (readonly [RegExp, string])[];
}

const NAMES: Record<LangKey, NameWords> = {
	en: NAMES_EN,
	zh: NAMES_ZH,
	vi: NAMES_VI,
	ko: NAMES_KO,
	ja: NAMES_JA,
	it: NAMES_IT,
	tr: NAMES_TR,
	'es-MX': NAMES_ES_MX,
	fr: NAMES_FR,
	de: NAMES_DE,
	id: NAMES_ID,
	'pt-BR': NAMES_PT_BR,
	'zh-HK': NAMES_ZH_HK,
	ru: NAMES_RU,
	'zh-TW': NAMES_ZH_TW
};

/** A listed protocol's name the locale's natural way (unchanged where no pattern matches). */
export function protocolName(name: string, code: LangKey): string {
	for (const [re, template] of NAMES[code].protocols) {
		const m = re.exec(name);
		if (m) return say(code, template, { a: m[1], b: m[2] });
	}
	return name;
}

/** A listed protocol's name in Chinese, where it has a natural form. */
export const zhProtocol = (name: string): string => protocolName(name, 'zh');

/**
 * `name` (the core's) for display in the locale whose strings' key is `code`; `kind` is the
 * identity's kind (a listed protocol's name reads the locale's natural way).
 */
export function displayName(name: string, code: LangKey, kind?: string | null): string {
	const m = OFF_LIST.exec(name);
	if (m) {
		const [, what, id] = m;
		return say(code, NAMES[code].sameAddress, {
			what: protocolName(what, code),
			chain: chainLabel(id, code)
		});
	}
	return kind === 'KnownProtocol' ? protocolName(name, code) : name;
}

/** A chain's name in the locale, from the shared table; its ID where it has none. */
export function chainLabel(id: string, code: LangKey): string {
	return NAMES[code].chains[id] ?? CHAIN_NAMES[id] ?? say(code, NAMES[code].chain, { id });
}
