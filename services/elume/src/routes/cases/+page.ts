// The shelf filter comes from the URL here, so the first paint already shows
// the right cards (nothing moves after load). Rendered per request, not
// prerendered, since it reads the query.
import type { PageLoad } from './$types';

/** Two shelves; everyday operations first. */
export type Filter = 'everyday' | 'incident';

export const load: PageLoad = ({ url, data }) => {
	const asked = url.searchParams.get('shelf');
	return {
		...data,
		shelf: (asked === 'incident' ? 'incident' : 'everyday') as Filter
	};
};
