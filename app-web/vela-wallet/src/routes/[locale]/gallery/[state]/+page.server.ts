/**
 * Full-screen states (spec 015 US1/US2): one prerendered page per mock —
 * wallet H1–H8 / D1–D3, the flows, settings and the signing sheet —
 * fixture-driven and offline.
 */
import { error } from '@sveltejs/kit';
import {
	resolveWalletFlowMessages,
	resolveHandoffMessages,
	resolveSigningMessages,
	resolveSettingsMessages,
	resolveWalletMessages
} from '#lib/i18n/engine.server.ts';
import { toLocale } from '#lib/i18n/locales.ts';
import {
	buildDesktopState,
	buildMobileState,
	DESKTOP_STATES,
	MOBILE_STATES
} from '#lib/wallet/fixtures.ts';
import {
	buildDesktopFlowState,
	buildDesktopScan,
	buildFlowState,
	DESKTOP_FLOW_STATES,
	MOBILE_FLOW_STATES
} from '#lib/flows/fixtures.ts';
import { identiconSvgFor } from '#lib/wallet/identicon.server.ts';
import type { DesktopStateId, MobileStateId } from '#lib/wallet/model.ts';
import type { DesktopFlowStateId, FlowStateId } from '#lib/flows/model.ts';
import { ALL_STATES as SIGNING_STATES, buildSigningState } from '#lib/signing/fixtures.ts';
import { buildHandoffState, HANDOFF_STATES, type HandoffStateId } from '#lib/signing/handoff.ts';
import {
	buildVerdictState,
	VERDICT_STATES,
	verdictBoardOver,
	type VerdictStateId
} from '#lib/signing/verdict-boards.ts';
import type { SigningStateId } from '#lib/signing/model.ts';
import {
	buildDesktopState as buildSettingsDesktopState,
	buildMobileState as buildSettingsMobileState,
	DESKTOP_STATES as SETTINGS_DESKTOP_STATES,
	MOBILE_STATES as SETTINGS_MOBILE_STATES
} from '#lib/settings/fixtures.ts';
import type { DesktopSettingsStateId, MobileSettingsStateId } from '#lib/settings/model.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () =>
	(['zh', 'en'] as const).flatMap((locale) =>
		[
			...MOBILE_STATES,
			...DESKTOP_STATES,
			...MOBILE_FLOW_STATES,
			...DESKTOP_FLOW_STATES,
			...SIGNING_STATES,
			...HANDOFF_STATES,
			...VERDICT_STATES,
			...SETTINGS_MOBILE_STATES,
			...SETTINGS_DESKTOP_STATES
		].map((state) => ({ locale, state }))
	);

export const load: PageServerLoad = ({ params }) => {
	const locale = toLocale(params.locale ?? '');
	if (locale === undefined) error(404, `unsupported locale "${params.locale}"`);

	if ((MOBILE_STATES as string[]).includes(params.state)) {
		const messages = resolveWalletMessages(locale);
		const state = params.state as MobileStateId;
		return { kind: 'mobile' as const, model: buildMobileState(state, messages, identiconSvgFor) };
	}
	if ((DESKTOP_STATES as string[]).includes(params.state)) {
		const messages = resolveWalletMessages(locale);
		const state = params.state as DesktopStateId;
		return { kind: 'desktop' as const, model: buildDesktopState(state, messages, identiconSvgFor) };
	}
	if ((SETTINGS_MOBILE_STATES as string[]).includes(params.state)) {
		const messages = resolveSettingsMessages(locale);
		const state = params.state as MobileSettingsStateId;
		return {
			kind: 'settings-mobile' as const,
			model: buildSettingsMobileState(state, messages, identiconSvgFor)
		};
	}
	if ((SETTINGS_DESKTOP_STATES as string[]).includes(params.state)) {
		const messages = resolveSettingsMessages(locale);
		const state = params.state as DesktopSettingsStateId;
		// The app sidebar is spec 015's, with 设置 selected — the settings page
		// is a destination inside the wallet shell, not a shell of its own.
		const wallet = buildDesktopState('d1', resolveWalletMessages(locale), identiconSvgFor);
		return {
			kind: 'settings-desktop' as const,
			model: buildSettingsDesktopState(state, messages, identiconSvgFor),
			sidebar: {
				...wallet.sidebar,
				nav: wallet.sidebar.nav.map((item) => ({ ...item, selected: item.id === 'settings' }))
			}
		};
	}
	if ((MOBILE_FLOW_STATES as string[]).includes(params.state)) {
		const messages = resolveWalletFlowMessages(locale);
		const state = params.state as FlowStateId;
		return {
			kind: 'flow-mobile' as const,
			model: buildFlowState(state, messages, identiconSvgFor)
		};
	}
	if ((DESKTOP_FLOW_STATES as string[]).includes(params.state)) {
		const messages = resolveWalletFlowMessages(locale);
		const state = params.state as DesktopFlowStateId;
		return {
			kind: 'flow-desktop' as const,
			model: buildDesktopFlowState(state, messages, identiconSvgFor),
			// `ds1` is a modal over the window, not a panel — the page needs
			// the scanner model to draw it that way.
			scan: buildDesktopScan(messages),
			wallet: buildDesktopState('d1', resolveWalletMessages(locale), identiconSvgFor)
		};
	}
	if ((SIGNING_STATES as readonly string[]).includes(params.state)) {
		const state = params.state as SigningStateId;
		const signing = buildSigningState(state, resolveSigningMessages(locale), identiconSvgFor);
		return {
			kind: 'signing' as const,
			model: buildMobileState('h1', resolveWalletMessages(locale), identiconSvgFor),
			// The wallet's own request (cs36) is raised from Settings (spec 062's
			// backup row), not by a page: drawn over the screen that asked.
			settings: signing.headline
				? buildSettingsMobileState('st1', resolveSettingsMessages(locale), identiconSvgFor)
				: undefined,
			signing
		};
	}
	// Spec 102 (D4): the hand-off card — the apps' sheet when an account
	// reviews and signs on a trusted page. A board only: the web opens no page.
	if ((HANDOFF_STATES as readonly string[]).includes(params.state)) {
		const base = buildSigningState('cs1', resolveSigningMessages(locale), identiconSvgFor);
		return {
			kind: 'signing' as const,
			model: buildMobileState('h1', resolveWalletMessages(locale), identiconSvgFor),
			settings: undefined,
			signing: buildHandoffState(
				params.state as HandoffStateId,
				base,
				resolveHandoffMessages(locale),
				locale
			)
		};
	}
	// The simulation verdict's boards: the sheet with each thing its verdict's
	// place can say, over a CS board's own request. Read by the real core and
	// built by the live sheet's own builder (`verdict-boards.ts`).
	if ((VERDICT_STATES as readonly string[]).includes(params.state)) {
		const state = params.state as VerdictStateId;
		const m = resolveSigningMessages(locale);
		return {
			kind: 'signing' as const,
			model: buildMobileState('h1', resolveWalletMessages(locale), identiconSvgFor),
			settings: undefined,
			signing: buildVerdictState(
				state,
				buildSigningState(verdictBoardOver(state), m, identiconSvgFor),
				m
			)
		};
	}
	error(404, `unknown state "${params.state}"`);
};
