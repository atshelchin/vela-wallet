/**
 * Made-up evidence for a made-up request, used as the writer's worked example
 * (each locale in locales.ts explains it). Never any real request.
 */
import type { EvidenceItem } from './types.ts';

const USDT = '0x1111111111111111111111111111111111111111';
const WETH = '0x2222222222222222222222222222222222222222';
export const EXAMPLE_SPENDER = '0x4444444444444444444444444444444444444444';
const OTHER = '0x3333333333333333333333333333333333333333';

export const EXAMPLE_ITEMS: EvidenceItem[] = [
	{
		id: 'E1',
		group: 'request',
		section: 'Request',
		label: 'Kind of request',
		text: 'Typed data (EIP-712)',
		basis: 'Verified',
		basisDetail: 'example'
	},
	{
		id: 'E2',
		group: 'signature',
		section: 'Signature',
		label: 'Format',
		text: 'UniswapX order (signed through Permit2)',
		basis: 'Verified',
		basisDetail: 'example'
	},
	{
		id: 'E3',
		group: 'signature',
		section: 'Signature: UniswapX order',
		label: 'What it lets someone do',
		text: `Until the order's deadline, a filler can have the reactor fill it, once: the reactor takes up to 1000 USDT (${USDT}) from the signer and must pay at least 0.5 WETH (${WETH}) to the signer.`,
		basis: 'Inference',
		basisDetail: ''
	},
	{
		id: 'E4',
		group: 'signature',
		section: 'Signature: UniswapX order',
		label: 'Order deadline',
		text: '2026-11-19 06:52:45 UTC (1795071165)',
		basis: 'Verified',
		basisDetail: 'example'
	},
	{
		id: 'E5',
		group: 'risk',
		section: 'Signature',
		label: 'Part of the proceeds goes to another address',
		text: `Besides what the signer is paid, at least 0.0005 WETH (${WETH}) goes to ${OTHER}.`,
		basis: 'Verified',
		basisDetail: 'example'
	},
	{
		id: 'E6',
		group: 'limit',
		section: 'Request',
		label: 'Scope',
		text: 'This is a classification, not a safety check.',
		basis: 'Verified',
		basisDetail: 'example'
	}
];

/** The ticket the screen shows above the explanation, for the example. */
export const EXAMPLE_TICKET = ['1000', '0.5'];
