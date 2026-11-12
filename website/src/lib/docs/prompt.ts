// The one sentence a developer gives their coding agent. llms.txt (integration.md), the home page and the
// dashboard all show this exact sentence; docs.test.ts keeps llms.txt in step with it.

/** "Add sub3 to this app for my product acme/app, following https://sub3.dev/llms.txt." */
export function promptFor(product: string, site: string): string {
	return `Add sub3 to this app for my product ${product}, following ${site}/llms.txt.`;
}
