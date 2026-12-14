/**
 * Vela Connect's request window: its message manifest (spec 027 T322, spec 109).
 *
 * Client-safe: names keys and shapes only — resolution happens in
 * `engine.server.ts` at build time, exactly like `wallet/messages.ts`.
 *
 * Every key here already exists in the corpus. The words a person reads when a
 * site asks for their address were written for the in-app browser's connect
 * sheet (spec 022), and they say the right thing wherever the request came
 * from — which is the point of keeping copy in one corpus rather than one per
 * surface.
 */
export interface RequestMessages {
	/** Template — 'Connect to {{host}}'. */
	title: string;
	body: string;
	connect: string;
	cancel: string;
	preparing: string;
	/**
	 * The request window with nobody signed in (spec 094 S5): it cannot go to
	 * the welcome (it is the request), so it says this and offers the way in.
	 */
	noWallet: string;
	createWallet: string;
	haveWallet: string;
	/** dapp-8: the window's title while a signature waits for somebody to sign in. */
	signInTitle: string;
	/**
	 * Spec 096 F11: the consent names what a Connect shares — the account and
	 * the network (`connect.browser.a11yAccount`,
	 * `componentsUi.signing.labelNetwork`; spec 111 retired the in-app
	 * browser's `explore` words).
	 */
	accountLabel: string;
	networkLabel: string;
}
