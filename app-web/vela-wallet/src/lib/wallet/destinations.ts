/**
 * The destinations THIS client has: the wallet and Settings (spec 111: no
 * address book, and no dApp browser — this client already lives inside a
 * browser, and dApps reach it through the extension and Vela Connect).
 *
 * ONE list, read by every route's tab bar and sidebar, so no route can grow a
 * destination the others do not have.
 */
export const WEB_DESTINATIONS = ['wallet', 'settings'] as const;

export type WebDestination = (typeof WEB_DESTINATIONS)[number];
