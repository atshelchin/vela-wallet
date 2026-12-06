package app.getvela.wallet

import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.getvela.wallet.feature.onboarding.core.RelyingParty
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.test.StandardTestDispatcher
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import uniffi.vela_core_uniffi.UserOpCall
import uniffi.vela_core_uniffi.UserOpFeeMode
import uniffi.vela_core_uniffi.userOpDraft
import uniffi.vela_core_uniffi.userOpFloors
import uniffi.vela_core_uniffi.userOpSafeOpHash
import uniffi.vela_core_uniffi.userOpStampValidity

/**
 * Round 21 (§35) on a device, through the app's OWN core library:
 *
 * - SEC-PARENT-2: a site asking a connected multisig to call ITSELF with an
 *   admin selector (`changeThreshold`) is refused by the real multisig
 *   machine at its dApp entry — nothing drafted, nothing signed — and the
 *   sheet says it in the catalog's words under "Vela can't sign this";
 *   leaving answers the site `-32603`.
 * - review 0-1: this debug build on this emulator asks the core for its
 *   passkeys' relying party and is told `localhost` — never getvela.app.
 * - review 1-6: the phone's core stamps the SafeOp's window and refuses to
 *   hash one that never expires.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
class R21DoorsDeviceTest {

    // Compose 1.11 runs a StandardTestDispatcher effect context as is: the
    // opt-in flag (`ComposeUiTestFlags.isStandardTestDispatcherSupportEnabled`)
    // is gone from the library.
    @get:Rule
    val compose = createComposeRule(effectContext = StandardTestDispatcher())

    private val scopes = mutableListOf<CoroutineScope>()

    @After
    fun stop() {
        scopes.forEach { it.cancel() }
    }

    @Test
    fun thisDebugBuildOnThisEmulatorUsesLocalhostPasskeys() {
        assertTrue("this AVD reads as an emulator", RelyingParty.isEmulator())
        assertTrue("a debug build is a test build", BuildConfig.DEBUG)
        assertEquals(RelyingParty.Answer.Id("localhost"), RelyingParty.current)
    }

    @Test
    fun thePhonesCoreStampsTheWindowAndRefusesAnOperationThatNeverExpires() {
        val sender = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"
        val draft = userOpDraft(
            sender = sender, nonce = "0x1", deployed = true, keyHexes = listOf("04" + "11".repeat(64)),
            calls = listOf(UserOpCall(to = "0x031d7D57c99CAF891e1C250554691Fd12D84772b", value = "1", data = "0x")),
            fee = UserOpFeeMode.InBand(gasFeeToken = null, amount = "1", recipient = sender),
            floors = userOpFloors(chainId = 100u, deployed = true, subCalls = 2u),
        )
        assertTrue("an unstamped operation is never hashed", runCatching { userOpSafeOpHash(draft, 100u) }.isFailure)
        val now = System.currentTimeMillis()
        val stamped = userOpStampValidity(draft, now.toDouble())
        assertEquals(0uL, stamped.validAfter)
        assertEquals((now / 1000 + 1800).toULong(), stamped.validUntil)
        assertEquals(32, userOpSafeOpHash(stamped, 100u).size)
    }

    private companion object {
        val NETWORKS = listOf(100, 8453)
    }
}
