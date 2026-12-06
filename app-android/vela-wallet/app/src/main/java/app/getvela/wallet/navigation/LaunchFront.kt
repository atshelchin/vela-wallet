package app.getvela.wallet.navigation

import app.getvela.wallet.feature.onboarding.core.SessionRoute

/**
 * r18-3 (§33; iOS r16-11 / r17-7, §26 / §30): what the root draws while a
 * cold start finds out which account is in front.
 *
 * Welcome ("Create Wallet / I already have a wallet", live buttons) says this
 * device holds no account, so it is drawn only once the core has READ the
 * account store and found it empty. Before that (`Loading`) the root draws
 * the page's own ground — nothing of any screen, nothing to press: the
 * NavHost's start destination (Welcome) flashed for 0.13–0.38 s on every
 * cold start the weekly lockup did not cover. Once the session says Wallet,
 * the ground stands until the wallet route is the only one shown — bounded
 * by [HOLD_MS].
 */
object LaunchFront {
    /** The longest the wallet holds for the NavHost to settle on it. */
    const val HOLD_MS = 2_000L

    /** What the root draws. */
    enum class Screen { Ground, Welcome, Wallet }

    /**
     * [expired]: [HOLD_MS] has passed since the session said Wallet.
     * [walletSettled]: the wallet route is the only one the NavHost shows (no
     * cross-fade out of Welcome under the lifted ground).
     */
    fun screen(route: SessionRoute, expired: Boolean, walletSettled: Boolean = true): Screen =
        when (route) {
            SessionRoute.Loading -> Screen.Ground
            SessionRoute.Onboarding -> Screen.Welcome
            SessionRoute.Wallet -> if (expired || walletSettled) Screen.Wallet else Screen.Ground
        }
}
