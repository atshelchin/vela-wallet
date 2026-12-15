// The cards' numbers, from each recorded gist (not from any prose).
import { cardCounts } from '#lib/ui/showcase/counts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ counts: await cardCounts() });
