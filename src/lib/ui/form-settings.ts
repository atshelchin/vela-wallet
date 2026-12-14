/**
 * Whether the form's advanced settings hold something of their own (a block, an RPC, the compile
 * mode, auditors, app data): only then do they open by themselves. The network alone does not
 * (the result's network picker says it), nor does input that is not a request.
 */
export function advancedSet(view: {
	at_block: string;
	rpc: string;
	compile_mode: { kind: string };
	auditors: string;
	app_data: string;
}): boolean {
	return (
		!!view.at_block ||
		!!view.rpc ||
		view.compile_mode.kind === 'TrustChannel' ||
		!!view.auditors ||
		!!view.app_data
	);
}
