/**
 * The app's one toast: a notice of its own over whatever page is up (owner
 * decision 2026-10-28: a node of the person's that stopped answering is said
 * once a session, with the way to its RPC).
 *
 * Deliberately tiny: the root layout imports this on every page, so it
 * carries no network code and no corpus — the words are handed over with the
 * notice, resolved by the page that raised it.
 */

export interface NoticeToastModel {
	/** Changes with every toast, so a second notice restarts the timer and the entry. */
	id: number;
	tone: 'success' | 'warning';
	title: string;
	/** A place in the app the page that raised it opens. */
	action?: { label: string; onpress: () => void };
	/** What the notice is about, so its sender can take it back. */
	topic?: string;
	closeLabel: string;
}

let nextId = 1;

class NoticeToastState {
	current = $state<NoticeToastModel | null>(null);
	/**
	 * The column the toast belongs to on this page, when the page says so
	 * ({@link toastAnchor}): the toast centres on it, and while it shows the
	 * column's scroll area gains the toast's height at its end (as
	 * `--toast-room`), so the last card can scroll clear of it.
	 */
	anchor = $state<HTMLElement | null>(null);

	/** A notice over whatever page is up — one toast at a time. */
	notify(model: Omit<NoticeToastModel, 'id'>): void {
		this.current = { ...model, id: nextId++ };
	}

	/** Take back a notice whose topic no longer holds; another toast stays. */
	withdraw(topic: string): void {
		if (this.current?.topic === topic) this.current = null;
	}

	dismiss(): void {
		this.current = null;
	}
}

/** App-resident: one toast at a time, whichever page is up. */
export const noticeToast = new NoticeToastState();

/**
 * `{@attach toastAnchor}` on the scroll area of the column a toast should sit
 * over — the desktop settings pane, the phone settings list. Without one, the
 * toast centres on the window.
 */
export function toastAnchor(node: HTMLElement): () => void {
	noticeToast.anchor = node;
	return () => {
		if (noticeToast.anchor === node) noticeToast.anchor = null;
	};
}
