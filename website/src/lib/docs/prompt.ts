// The one sentence a developer gives their coding agent. llms.txt (integration.md), the home page, the docs and
// the dashboard all show this exact sentence in English; the pages show it in the reader's language
// (localPromptFor); docs.test.ts keeps llms.txt in step with it.
import { ENVIRONMENT, SITE } from '../config';
import { locale, t } from '../i18n/index';
import { PRODUCTION_SITE } from './sites';

/** Where the sentence sends agents: https://sub3.dev on production and on the sandbox (one llms.txt teaches both,
 *  sandbox first), and the local site in local development so that it works offline. */
export function guideSite(environment: string, site: string): string {
	return environment === 'local' ? site : PRODUCTION_SITE;
}

/** This deployment's guide site (see guideSite). */
export const GUIDE_SITE: string = guideSite(ENVIRONMENT, SITE);

/** "Add sub3 to this app for my product acme/app, following https://sub3.dev/llms.txt." */
export function promptFor(product: string, site: string = GUIDE_SITE): string {
	return `Add sub3 to this app for my product ${product}, following ${site}/llms.txt.`;
}

/**
 * The sentence in the reader's language, for the pages people copy it from (home, dashboard): a developer who reads
 * Japanese pastes a Japanese sentence into their agent. It still points to the English llms.txt. English is
 * promptFor's own sentence, so the pages and llms.txt can never drift apart; llms.txt and examples keep promptFor.
 */
export function localPromptFor(product: string, site: string = GUIDE_SITE): string {
	return locale() === 'en'
		? promptFor(product, site)
		: t('home.agentPrompt', { product, url: `${site}/llms.txt` });
}
