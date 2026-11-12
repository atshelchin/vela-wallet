// /docs: the step-by-step guide, rendered from human.md at build time (no Markdown parser ships to the browser).
import { human } from '#lib/docs/human.ts';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => human;
