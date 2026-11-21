/**
 * The six kinds of evidence a statement can rest on, as the core labels them
 * (`Basis` in the view model). Presentation only: the words for each are in
 * the locale files (`t.basis`); which basis a statement has is decided in the
 * core, never here.
 */
import type { IconName } from './Icon.svelte';

export type BasisKind = 'Verified' | 'Rpc' | 'Claim' | 'Simulated' | 'Inference' | 'Inconclusive';

export const BASIS: Record<BasisKind, { icon: IconName }> = {
	Verified: { icon: 'verified' },
	Rpc: { icon: 'rpc' },
	Claim: { icon: 'claim' },
	Simulated: { icon: 'simulated' },
	Inference: { icon: 'inference' },
	Inconclusive: { icon: 'inconclusive' }
};

export const BASIS_ORDER: BasisKind[] = [
	'Verified',
	'Rpc',
	'Claim',
	'Simulated',
	'Inference',
	'Inconclusive'
];
