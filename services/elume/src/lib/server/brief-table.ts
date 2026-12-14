/**
 * GET /api/v1/tables.json (alias: /api/v1/brief-table.json): the report's
 * closed vocabularies, served so an integrator needs no access to this
 * repository. `tables` holds the generated OVERVIEW_TABLE (overview lines),
 * HEAD_TABLE (layer headlines) and BRIEF_TABLE (brief lines): each id → the slot
 * roles `Kind.Role` and the conditions it may carry; `enums` lists every
 * variant of the enums those lines use, read
 * from the generated core module's own constructors (one per variant), so it
 * is always the deployed core's set.
 */
import * as I from '#lib/core/generated/inspect/inspect.ts';
import { BRIEF_TABLE, HEAD_TABLE, OVERVIEW_TABLE } from '#lib/core/generated/titles/brief-table.ts';
import { ENGINE } from './engine.ts';

/** Enum (as named in the core) → the prefix of its generated constructors. */
export const BRIEF_ENUMS = {
	BriefId: 'briefId',
	OverviewId: 'overviewId',
	HeadId: 'headId',
	Grade: 'grade',
	FlowKind: 'flowKind',
	Subject: 'subject',
	BriefCondition: 'briefCondition',
	BriefSlot: 'briefSlot',
	AmountRole: 'amountRole',
	AssetRole: 'assetRole',
	PartyRole: 'partyRole',
	AccountRole: 'accountRole',
	TimeRole: 'timeRole',
	CountRole: 'countRole',
	TextRole: 'textRole',
	GistRole: 'gistRole',
	When: 'when',
	NeverWhy: 'neverWhy',
	NotYetReason: 'notYetReason',
	SkipReason: 'skipReason',
	RevertKind: 'revertKind',
	IdentityKind: 'identityKind',
	AccountKind: 'accountKind',
	CodeIdentity: 'codeIdentity',
	PartyKnown: 'partyKnown',
	ProtocolNoteId: 'protocolNoteId'
} as const;

/** The variants of one enum, from its generated constructors (`briefConditionRawUnits` → `RawUnits`). */
export function variantsOf(prefix: string): string[] {
	return Object.entries(I as Record<string, unknown>)
		.filter(
			([name, value]) =>
				typeof value === 'function' &&
				name.startsWith(prefix) &&
				/^[A-Z]/.test(name.slice(prefix.length))
		)
		.map(([name]) => name.slice(prefix.length))
		.sort();
}

export function briefTableDocument() {
	return {
		engine: ENGINE,
		rule: 'Render every condition of a line, or do not render the line. Lines in `unknown` (brief) and the `unknown` layer are undetermined, never "none".',
		shapes:
			'Every enum value is an object { "kind": "<Variant>", …fields }; a slot is { kind, role: { kind }, … }; `table` slot roles are written Kind.Role.',
		/** The three closed sentence sets: each id → the slot roles (Kind.Role) and conditions it may carry. */
		tables: { overview: OVERVIEW_TABLE, head: HEAD_TABLE, brief: BRIEF_TABLE },
		/** The brief's table, as /api/v1/brief-table.json always served it. */
		table: BRIEF_TABLE,
		enums: Object.fromEntries(
			Object.entries(BRIEF_ENUMS).map(([name, prefix]) => [name, variantsOf(prefix)])
		)
	};
}
