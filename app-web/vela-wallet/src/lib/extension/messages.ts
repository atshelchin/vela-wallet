/**
 * The packaged extension's own notices (spec 094): what every extension page
 * may have to say about the extension itself, above whatever it shows.
 * Client-safe — keys and shapes only; `engine.server.ts` resolves them at
 * build time into every `[locale]` page's layout data.
 */
export interface ExtensionMessages {
	/** A fresh install found web pages already open (S3): reload them. */
	installedNote: string;
	/** The person limited Vela's site access (S2): what that breaks. */
	accessNote: string;
	/** The one-click grant. */
	accessAllow: string;
	/** Dismisses the install note. */
	dismiss: string;
	/** The side panel while a wallet tab is open in its window (one wallet per window). */
	openInTabTitle: string;
	openInTabBody: string;
	goToTab: string;
	useHereInstead: string;
	/** A wallet tab while its window's side panel is the wallet (the person chose it there). */
	openInPanelTitle: string;
	openInPanelBody: string;
	goToPanel: string;
	/**
	 * Spec 111 D8: a newer release of the self-distributed extension — its
	 * title, the link to the download page, and "Later". (The core has no
	 * extension-specific words for it yet; requested: `connect.ext.update*`.)
	 */
	updateTitle: string;
	updateDownload: string;
	updateLater: string;
}
