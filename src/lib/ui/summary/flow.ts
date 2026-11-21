/**
 * The flow picture of Simple mode, as data: who gives on the left, the
 * other side on the right, and labelled arrows for what leaves and what
 * arrives. Solid: happens when the request runs; dashed: can happen later.
 * Built from the brief only (`brief/flow.ts`).
 */
import type { GistAmount, GistAsset } from '../gist/types.ts';

export interface FlowNode {
	/** What it pictures: an address (identicon), an asset (its disc), a site, a new contract, a document. */
	look: 'address' | 'asset' | 'site' | 'new' | 'you';
	address: string | null;
	asset?: GistAsset | null;
	label: string;
	/** A name the report states (an identity, a site). */
	name?: string | null;
	/** How the core says it knows this party: drawn differently (shape and words, not colour). */
	known?: 'listed' | 'differs' | 'source' | 'unnamed' | null;
}

export interface FlowLeg {
	amount: GistAmount | null;
	asset: GistAsset | null;
	/** "about", "at least", or nothing: from the amount's flags. */
	qualifier: string;
	/** Said instead of number and symbol: an amount in raw units. */
	text?: string;
}

export interface FlowArrow {
	/** Out: from you to them; in: from them to you. */
	dir: 'out' | 'in';
	dashed: boolean;
	leg?: FlowLeg;
	/** Words on the arrow when it carries no amount ("can spend · no limit · no end date"). */
	label?: string;
	/** A document travels (a signature). */
	doc?: boolean;
}

export interface Flow {
	left: FlowNode;
	right: FlowNode | null;
	arrows: FlowArrow[];
	/** Said in words under the picture ("Nothing leaves your wallet when you sign."). */
	words: string | null;
}
