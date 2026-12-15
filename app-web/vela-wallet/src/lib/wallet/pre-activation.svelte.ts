/**
 * Spec 111 B14: the account on screen, while it is not known to be active on
 * Ethereum (not saved to Ethereum, in the copy) — the core's
 * `pre_activation` answer (`PreActivation`) and the way to the Receive
 * screen.
 *
 * The wallet page writes it; what reads it is everything that offers the
 * address outside Receive: the header's copy and the identicon viewer's Copy
 * take the person to Receive instead (Ethereum only, with the warning), since
 * a bare copy would say nothing about where it is safe to use. The address
 * itself is never hidden — it is the same on every network.
 */
import type { PreActivation } from '#lib/core/generated/PreActivation.ts';

class PreActivationState {
	/** The account this is about, as the page shows it. */
	address = $state('');
	/** The core's answer for it; `null` once active (or not read). */
	view = $state<PreActivation | null>(null);
	/** Opens Receive. Set by the wallet page; `null` elsewhere. */
	openReceive: (() => void) | null = null;

	/** The answer for `address`, when it is the account this is about. */
	for(address: string | null | undefined): PreActivation | null {
		if (!address || this.view === null) return null;
		return address.toLowerCase() === this.address.toLowerCase() ? this.view : null;
	}

	/**
	 * Instead of copying `address`: open Receive, when the account is not
	 * known to be active and the page can. `true` when it did.
	 */
	redirect(address: string | null | undefined): boolean {
		if (this.for(address) === null || this.openReceive === null) return false;
		this.openReceive();
		return true;
	}
}

export const preActivation = new PreActivationState();
