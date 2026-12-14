// The specification (docs/INTERFACES.md), rendered at build time. A static page: no JavaScript is shipped.
import { renderSpec, specTitle } from '#lib/spec.ts';
import type { PageServerLoad } from './$types';

export const prerender = true;
export const csr = false;

export const load: PageServerLoad = () => ({ title: specTitle, ...renderSpec() });
