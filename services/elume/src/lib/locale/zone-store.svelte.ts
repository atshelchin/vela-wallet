/**
 * Makes the reader's zone (zone.ts) reactive: a page that imports this re-renders its times when
 * the zone changes (after hydration, to the browser's own). Imported by the root layout.
 */
import { useZoneStore } from './zone.ts';

let zone = $state('UTC');
useZoneStore({
	get: () => zone,
	set: (z) => {
		zone = z;
	}
});
