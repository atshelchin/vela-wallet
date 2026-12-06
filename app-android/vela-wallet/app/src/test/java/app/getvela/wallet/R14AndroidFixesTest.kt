package app.getvela.wallet

import app.getvela.wallet.core.platform.LaunchIntent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Round 14's Android findings, at the shell's pure seams (docs/multisig-machines.md §20). */
class R14AndroidFixesTest {

    // -- r14-9: the fee signed is the fee shown ------------------------------------
    // The core's rule since §19.11 (`fee_moved`); the shell's copy is gone —
    // R14LeftoversTest pins that, and the words of the core's answer.

    // -- r14-2: the launch intent, acted on once ----------------------------------

    @Test
    fun `an activity's starting intent is acted on only on its first creation`() {
        assertTrue(LaunchIntent.firstDelivery(noSavedState = true, flags = 0))
        assertFalse("recreated: a restored task or a configuration change", LaunchIntent.firstDelivery(noSavedState = false, flags = 0))
        assertFalse("reopened from Recents", LaunchIntent.firstDelivery(noSavedState = true, flags = LaunchIntent.LAUNCHED_FROM_HISTORY))
        assertEquals(android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY, LaunchIntent.LAUNCHED_FROM_HISTORY)
    }
}
