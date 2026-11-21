/**
 * How `evidenceOf` (src/lib/explain/evidence.ts) labels the rows that are not
 * plain facts or findings, so a row on the page can carry its evidence id.
 * If these ever drift from evidence.ts, a citation still shows its item in
 * the AI panel; it only stops scrolling to the row.
 */
import type { ChangeRow, CreationRow, MovementRow, StorageRow } from '#lib/core/inspect.ts';

export const SIMULATION = 'Simulation';

export const observedKey = (r: ChangeRow): [string, string] => [
	`Balance change: ${r.asset}${r.token ? ` (${r.token})` : ''}`,
	`${r.account}${r.signer ? ' (the signer)' : ''}: ${r.change}`
];

export const movementKey = (r: MovementRow): [string, string] => [
	`Token event ${r.event}: ${r.asset} (${r.token})`,
	`from ${r.from} to ${r.to}, amount ${r.amount}${r.involves_signer ? '; involves the signer' : ''}`
];

export const createdKey = (r: CreationRow): [string, string] => [
	`Contract created (${r.how})`,
	`${r.address || 'address not derived'}: ${r.result}; ${r.kept ? 'kept' : 'not kept'}`
];

export const storageKey = (r: StorageRow): [string, string] => [
	`Storage change at ${r.account}`,
	`slot ${r.slot}: ${r.before} → ${r.after}; holds: ${r.meaning || 'not known'}`
];
