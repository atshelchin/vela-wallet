/**
 * Spec 110, "What stays in the wallet": the short sheet of an account that
 * signs on SignThis. Two screens answer two questions — the wallet says what
 * this will do and how the person wants it done; SignThis says what exactly
 * is signed — and neither repeats the other (B11).
 *
 * The short sheet holds, and nothing else:
 *
 * 1. one line that says what the request does (the intent, with its amount
 *    when there is one), under the header that says who asks;
 * 2. every choice that changes what is signed — the fee coin and its speed
 *    on the fee row, with the fee and its estimate; an approval's cap — the
 *    request and its `expect` are built after the last of them (the core
 *    builds both when the confirm is pressed, from what the sheet shows);
 * 3. what only the wallet can know: the simulation's verdict, the warnings
 *    of clear signing, a fee the balance does not cover (the fee row's own
 *    warning), and the agent's opinion beside it;
 * 4. one button that opens the signing page.
 *
 * It does not hold the field-by-field reading — the parties, the rows, the
 * message or typed data, the batch's calls, the raw bytes, the technical
 * details, where a name came from: that is the page's, read from the bytes
 * that are signed. A message, which has no fee and no choice, is the line
 * and the button.
 *
 * The confirm is still the core's to open (`confirm.enabled`), and the
 * sheet's own hold after a verdict lands (`SigningSheet`'s `ARM_MS`) still
 * holds it; the page's check adds one more reason to keep it shut while it
 * runs, and when it failed the sheet says what failed in place of the
 * button, with a way to try again.
 *
 * The fee keeps no room for a line it may come to say (spec 110 step 3,
 * stage 3): the room the full sheet holds under its fee card ("no coin can
 * pay", "not enough") is a blank band on a sheet meant to be read at a
 * glance. When such a line does come, the confirm does not move: it stands
 * in the sheet's pinned foot on the phone and on the centred card alike
 * (held by `SigningSheet.svelte.test.ts`, "stage 3"); the sheet's top moves
 * instead, as it does when any line arrives.
 */
import type { SignThisMessages } from './messages';
import type { Block, SigningModel } from './model';
import type {
	SignThisDoorFailure,
	SignThisDoorNotice,
	SignThisDoorPhase
} from './signthis-handoff.svelte';

/** What of a request's reading stays on the short sheet. */
const KEPT: ReadonlySet<Block['kind']> = new Set([
	// 1. what it does
	'intent',
	'amount',
	'swap',
	'nft',
	'sentence',
	// 2. a choice that changes what is signed: an approval's cap
	'allowance',
	// 3. what only the wallet can know
	'warning',
	'balances',
	'verdict'
]);

/** The door's state, as the short sheet draws it. */
export interface SignThisDoorView {
	phase: SignThisDoorPhase;
	failure: SignThisDoorFailure | null;
	/** The chosen extension could not be used: the web page opens instead. Said under the button. */
	notice?: SignThisDoorNotice | null;
	/**
	 * Spec 110 D14: the core says the reminder of Recovery mode is due for
	 * this signature. Absent or `false`: what failed, and Try again, only.
	 */
	reminder?: boolean;
}

/** Why the page cannot be opened, in the person's words. */
export function doorFailureText(failure: SignThisDoorFailure | null, m: SignThisMessages): string {
	switch (failure) {
		case 'not_accepted':
			return m.notAccepted;
		case 'slow':
			return m.slow;
		case 'blocked':
			return m.blocked;
		default:
			return m.unreachable;
	}
}

/**
 * The blocks the short sheet keeps, in their order.
 *
 * The verdict's place keeps its rooms — the height of the verdicts a sheet
 * usually ends on — only while the verdict is out: its "Checking…" holds the
 * room so nothing jumps when it lands. Once something has landed the place
 * is as tall as what it says. A short warning ("couldn't check") then leaves
 * no blank block under it on a sheet meant to be read at a glance. The
 * confirm does not move for it: it stands in the sheet's pinned foot, and
 * the centred card holds its foot where it was across the landing
 * (`SigningSheet`'s `keepAt`).
 */
export function shortBlocks(blocks: Block[]): Block[] {
	return blocks
		.filter((block) => KEPT.has(block.kind))
		.map((block) => (block.kind === 'verdict' && block.landed ? { ...block, rooms: [] } : block));
}

/**
 * The full sheet's model, made short. A sheet that is already a status (the
 * person confirmed; it waits, or failed) keeps its status: only the form is
 * shortened.
 */
export function shortSheet(
	model: SigningModel,
	door: SignThisDoorView,
	m: SignThisMessages
): SigningModel {
	const blocks = shortBlocks(model.blocks);
	const state = door.phase === 'ready' ? 'ready' : door.phase === 'failed' ? 'failed' : 'checking';
	const gateOpen = model.confirm.enabled;
	return {
		...model,
		blocks,
		techOpen: false,
		// A message has no fee and nothing to choose: no row for it. A fee keeps
		// no blank room for a warning it has not said.
		fee: model.fee.kind === 'onchain' ? { ...model.fee, rooms: [] } : { kind: 'hidden' },
		confirm: {
			...model.confirm,
			action: m.open,
			enabled: gateOpen && state === 'ready',
			// The core's reason first; else, while the page is checked, that.
			note: !gateOpen ? model.confirm.note : state === 'checking' ? m.checking : undefined
		},
		signthis: {
			state,
			// The chosen extension could not be used: said under the button,
			// once — its own line, not the confirm's note (an open confirm
			// draws no note; stage 3 found it never said).
			...(state === 'ready' && door.notice
				? {
						notice: door.notice === 'extension_gone' ? m.extensionGone : m.extensionNotAccepted
					}
				: {}),
			...(state === 'failed' ? { failure: doorFailureText(door.failure, m), retry: m.retry } : {}),
			...(state === 'failed' && door.reminder ? { reminder: recoveryReminder(m) } : {})
		}
	};
}

/** Spec 110 D14: the reminder's words — one line, and the button to the setting. */
export function recoveryReminder(m: SignThisMessages): { line: string; open: string } {
	return { line: m.reminder, open: m.modeTitle };
}

/** Spec 110 D14: the full sheet in Recovery mode — not SignThis; SignThis back when it is. */
export function recoveryLine(
	m: SignThisMessages,
	back: boolean
): { line: string; back?: string; open: string } {
	return { line: m.recoveryOn, ...(back ? { back: m.modeBack } : {}), open: m.modeTitle };
}
