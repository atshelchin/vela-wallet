// The reader's time zone, if the browser has told the server (the `elume.tz` cookie, set by the
// page after its first run; #lib/locale/zone.ts): the render and the hydration then show
// times in it. Unknown on a first visit: both say UTC, and the browser switches after hydration.
// The language is the URL's, read by the layout itself (it needs no server data).
import { TZ_COOKIE } from '#lib/locale/zone.ts';
import { zoneOfCookie } from '#lib/server/locale-request.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ cookies }) => ({
	tz: zoneOfCookie(cookies.get(TZ_COOKIE)) ?? null
});
