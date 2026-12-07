/**
 * Gallery root: component boards + links to full screen states (spec 015
 * FR-004). Prerendered for
 * the review locales; not linked from any user-facing page. All resolution
 * (strings, identicons) happens here at build time.
 */
import { error } from '@sveltejs/kit';
import {
	resolveIntroMessages,
	resolveSettingsMessages,
	resolveWalletMessages
} from '#lib/i18n/engine.server.ts';
import { toLocale } from '#lib/i18n/locales.ts';
import {
	buildDesktopState,
	buildMobileState,
	DESKTOP_STATES,
	IDENTICON_BOARD_SEEDS,
	MOBILE_STATES
} from '#lib/wallet/fixtures.ts';
import {
	buildMobileState as buildSettingsMobileState,
	DESKTOP_STATES as SETTINGS_DESKTOP_STATES,
	MOBILE_STATES as SETTINGS_MOBILE_STATES,
	unreachableBoards
} from '#lib/settings/fixtures.ts';
import { identiconSvgFor } from '#lib/wallet/identicon.server.ts';
import type { WalletHomeModel } from '#lib/wallet/model.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

/** Review locales (spec US4: zh mocks + en). Other locales 404 here. */
export const entries: EntryGenerator = () => [{ locale: 'zh' }, { locale: 'en' }];

export const load: PageServerLoad = ({ params }) => {
	const locale = toLocale(params.locale ?? '');
	if (locale === undefined) error(404, `unsupported locale "${params.locale}"`);
	const messages = resolveWalletMessages(locale);
	const settingsMessages = resolveSettingsMessages(locale);
	const identicon = identiconSvgFor;

	const models: Partial<Record<string, WalletHomeModel>> = {};
	for (const state of ['h1s', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7'] as const) {
		models[state] = buildMobileState(state, messages, identicon);
	}

	// One settings state feeds most of the component board: every primitive the
	// forty mocks use appears somewhere in ST1b's model or in the sub-pages it
	// carries, so the board never has to invent data of its own.
	const st1b = buildSettingsMobileState('st1b', settingsMessages, identicon);
	const st9b = buildSettingsMobileState('st9b', settingsMessages, identicon);
	const st10b = buildSettingsMobileState('st10b', settingsMessages, identicon);
	const st10c = buildSettingsMobileState('st10c', settingsMessages, identicon);
	const sr1 = buildSettingsMobileState('sr1', settingsMessages, identicon);
	const sr2b = buildSettingsMobileState('sr2b', settingsMessages, identicon);
	return {
		messages,
		/** Spec 020: the first-run intro's copy, for the slide board. */
		intro: resolveIntroMessages(locale),
		settingsMessages,
		settingsMobileStates: SETTINGS_MOBILE_STATES,
		settingsDesktopStates: SETTINGS_DESKTOP_STATES,
		settings: {
			sections: st1b.sections,
			account: st1b.account,
			appearance: st1b.appearance,
			networks: st1b.networks,
			networkDetail: st9b.networkDetail,
			storage: st1b.storage,
			about: st1b.about,
			erase: st1b.erase,
			languageSheet: st1b.languageSheet,
			currencySheet: st1b.currencySheet,
			numberSheet: st1b.numberSheet,
			signOutSheet: st1b.signOutSheet,
			clearCachesSheet: st1b.clearCachesSheet,
			checks: { compatible: st10b.addNetwork, incompatible: st10c.addNetwork },
			banner: sr1.rpcBanner,
			// Spec 092's list, and PR 3 note 4's token-list state beside it.
			unreachable: unreachableBoards(settingsMessages),
			rpcFixFailing: st1b.rpcFix,
			rpcFixRestored: sr2b.rpcFix,
			balanceDetail: st1b.balanceDetail,
			relayer: st1b.relayer,
			endpoints: st1b.endpoints,
			feedback: st1b.feedback
		},
		models,
		mobileStates: MOBILE_STATES,
		desktopStates: DESKTOP_STATES,
		sidebar: buildDesktopState('d1', messages, identicon).sidebar,
		board: IDENTICON_BOARD_SEEDS.map((seed) => ({
			seed: seed === '' ? '(empty)' : seed,
			svg: identicon(seed)
		}))
	};
};
