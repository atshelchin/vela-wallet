/**
 * A wallet URL that opens a money flow: `?to=<address>` opens Send with the
 * recipient prefilled, `?flow=receive` the receive card. The send and receive
 * flows live on /wallet, as pushed screens inside that one route (spec 021);
 * the URL is what survives a reload mid-way, and is what the phone's deep
 * links (`prefilled_recipient`) already are. The wallet route reads it once,
 * opens the flow, and the core is told exactly what a scanned code would have
 * told it.
 */

export type FlowHandoff = { kind: 'send'; recipient: string } | { kind: 'receive' };

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** The hand-off a wallet URL carries, or `null` for a plain visit. */
export function readFlowHandoff(search: string): FlowHandoff | null {
	const params = new URLSearchParams(search);
	const to = params.get('to');
	if (to !== null && ADDRESS.test(to)) return { kind: 'send', recipient: to };
	if (params.get('flow') === 'receive') return { kind: 'receive' };
	return null;
}
