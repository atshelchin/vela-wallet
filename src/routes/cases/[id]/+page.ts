// A case opens from its recorded report: loaded here (on the server for the
// first paint, in the browser on navigation), so the page never waits on a run.
import { error } from '@sveltejs/kit';
import { loadSnapshot } from '#lib/ui/showcase/snapshots.ts';
import type { PageLoad } from './$types';

// Rendered per request (not prerendered): the server then renders it in the
// reader's language (`?lang=`, the language cookie; see +layout.server.ts).

export const load: PageLoad = async ({ params }) => {
	try {
		return { snapshot: await loadSnapshot(params.id) };
	} catch (e) {
		error(404, e instanceof Error ? e.message : 'no such case');
	}
};
