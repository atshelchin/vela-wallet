/**
 * Doing an intent (spec 103): the calls the UI itself makes — the same
 * resident, the same event, the same service — so every tap reaches the rule
 * that owns it by one road.
 *
 * Resolves with why it was refused, or `null` once every call was made. Seeing
 * the change land is the caller's (`rules.ts` → `verdict`).
 */
import { goto } from '$app/navigation';
import { match } from '$app/paths';
import { networkSpace } from '#lib/network-space/network-space.svelte.ts';
import type { IntentAction } from '#lib/core/generated/IntentAction.ts';
import type { IntentPreference } from '#lib/core/generated/IntentPreference.ts';
import { revokeAll } from '#lib/dapp/connections.ts';
import { localeOfPath, SUPPORTED_LOCALES, type Locale } from '#lib/i18n/locales.ts';
import { i18nSystemLanguage } from '#lib/core/kernels.ts';
import {
	clearAllCaches,
	clearStorageItem,
	type StorageItemId
} from '#lib/services/device-storage.ts';
import {
	preferences,
	type DateFormatKey,
	type NumberFormatKey,
	type TextScaleLevel,
	type ThemeChoice,
	type TimeFormatKey
} from '#lib/services/preferences.svelte.ts';
import { session } from '#lib/session/core/session.svelte.ts';
import { currency } from '#lib/settings/core/currency.svelte.ts';
import { feeTierPreference } from '#lib/settings/core/fee-tier.svelte.ts';
import type { IntentReason } from '#lib/core/generated/IntentReason.ts';
import { balance } from '#lib/wallet/core/balance.svelte.ts';
import { feed } from '#lib/wallet/core/feed.svelte.ts';
import * as networks from './networks';
import type { World } from './world';

/**
 * What doing it came to: `null` (done — the change is for the caller to see),
 * or why it was refused (in words, or with a code).
 */
export type Performed = null | string | IntentReason;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The locale the page is in now. */
function currentLocale(): Locale {
	return localeOfPath(location.pathname) ?? 'en';
}

/** The session indexes its wallets its own way: read from it, by address. */
function indexOf(world: World, address: string): number | null {
	return world.session?.accounts.find((row) => same(row.account.address, address))?.index ?? null;
}

/**
 * The language is part of the URL on the web: the page goes to its own locale.
 * `auto` follows the BROWSER's language (set-13), not the page the person is on.
 */
async function chooseLanguage(value: string): Promise<void> {
	preferences.setLanguage(value);
	const here = currentLocale();
	// The core's rule (spec 111 B12): the browser's first language that ships.
	const target = value === 'auto' ? i18nSystemLanguage(navigator.languages) : value;
	if (target === here || !SUPPORTED_LOCALES.includes(target as Locale)) return;
	const path = location.pathname.replace(/^\/[^/.]+/, `/${target}`);
	const destination = `${path}${location.search}`;
	// The packaged extension's pages are files (`/zh/settings.html`) that no
	// route matches. SvelteKit 2's `goto` loaded such an address as a document;
	// SvelteKit 3's rejects it, so it is loaded here the way it always was.
	if (!(await match(destination))) {
		location.assign(destination);
		return;
	}
	// eslint-disable-next-line svelte/no-navigation-without-resolve -- this very page, in another locale
	await goto(destination);
}

async function setPreference(preference: IntentPreference): Promise<void> {
	switch (preference.kind) {
		case 'theme':
			preferences.setTheme(preference.value as ThemeChoice);
			return;
		case 'language':
			await chooseLanguage(preference.value);
			return;
		case 'text_scale':
			preferences.setTextScale(preference.value as TextScaleLevel);
			return;
		case 'number_format':
			preferences.setNumberFormat(preference.value as NumberFormatKey);
			return;
		case 'date_format':
			preferences.setDateFormat(preference.value as DateFormatKey);
			return;
		case 'time_format':
			preferences.setTimeFormat(preference.value as TimeFormatKey);
			return;
		case 'currency':
			currency.choose(preference.value);
			return;
		case 'fee_speed':
			if (preference.value !== 'rapid') feeTierPreference.choose(preference.value);
			return;
	}
}

export async function perform(action: IntentAction, world: World): Promise<Performed> {
	switch (action.type) {
		case 'switch_account':
		case 'remove_wallet': {
			const index = indexOf(world, action.address);
			if (index === null) return 'no wallet on this device has that address';
			if (action.type === 'switch_account') session.switchAccount(index);
			else session.removeAccount(index);
			return null;
		}
		case 'sign_out':
			session.signOut();
			return null;
		case 'set_preference':
			await setPreference(action.preference);
			return null;
		case 'clear_storage_item':
			if (action.item === 'dapps') {
				await revokeAll();
				return null;
			}
			await clearStorageItem(action.item as Exclude<StorageItemId, 'dapps'>);
			// So is the feed: it reads its cleared store again.
			if (action.item === 'transactions') feed.historyCleared();
			return null;
		case 'clear_caches':
			await clearAllCaches();
			return null;
		case 'delete_activity':
			// History's "Delete record": the feed tombstones it and drops the row.
			feed.deleteRecord(action.id);
			return null;
		case 'set_balance_privacy':
			// The eye is a toggle: pressed only when it is not already so.
			if (balance.view.hidden !== action.hidden) balance.togglePrivacy();
			return null;
		case 'set_network_space':
			// The device's space (spec 105): every list follows it.
			networkSpace.set(action.space);
			return null;
		case 'refresh_balances':
			// The home's refresh: balances read again, the feed looks again —
			// a refresh to the cadence (r10 follow-up), which reads the store,
			// scans, and starts the back-off again.
			balance.refresh(true, true);
			feed.refreshed();
			return null;
		case 'add_network':
			return networks.addNetwork({
				chain_id: action.chain_id,
				name: action.name,
				native_symbol: action.native_symbol,
				rpc_url: action.rpc_url,
				...(action.explorer_url === undefined ? {} : { explorer_url: action.explorer_url })
			});
		case 'remove_network':
			await networks.removeNetwork(action.chain_id);
			return null;
		case 'reset_service_endpoints':
			await networks.resetServiceEndpoints();
			return null;
	}
}
