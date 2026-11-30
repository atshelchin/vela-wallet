package app.getvela.wallet

import app.getvela.wallet.feature.onboarding.core.FailureKind
import app.getvela.wallet.feature.settings.SettingsLive
import app.getvela.wallet.feature.signing.signthis.SignThisCeremonyStep
import app.getvela.wallet.feature.signing.signthis.SignThisChecks
import app.getvela.wallet.feature.signing.signthis.SignThisGateModel
import app.getvela.wallet.feature.signing.signthis.SignThisSigner
import app.getvela.wallet.feature.signing.signthis.SignThisWay
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.BeforeClass
import org.junit.Test

/**
 * Spec 110, "A phone and the extension", on the JVM against the host core:
 * a request given by hand as a code, what the filming screen says of each
 * file it reads, paste as the way below it, and the switch's venue.
 */
class SignThisByHandTest {
    companion object {
        @BeforeClass
        @JvmStatic
        fun offline() {
            // no page is fetched in these tests
            SignThisChecks.fetch = SignThisChecks.Fetch { null to true }
        }
    }

    private val operation = JSONObject().put("type", "register_passkey").put("name", "By hand").put("method", "platform")
        .put("exclude_credential_ids", JSONArray()).toString()

    private fun signer() = SignThisSigner(
        openPage = { false },
        words = { it },
        probe = { SignThisSigner.Probe.Camera },
    )

    private suspend fun SignThisSigner.until(stage: SignThisSigner.Card.Stage): SignThisSigner.Card =
        withTimeout(20_000) {
            while (state.value?.stage != stage) kotlinx.coroutines.delay(20)
            state.value!!
        }

    @Test
    fun a_ceremony_given_by_hand_shows_a_code_and_drops_what_is_not_its_answer() = runBlocking {
        val signer = signer()
        val ceremony = CoroutineScope(Dispatchers.Default).async {
            signer.ceremony(operation, "By hand", "", null, null, null)
        }
        val code = signer.until(SignThisSigner.Card.Stage.ShowCode)
        assertNotNull("the request is a code", code.code)
        signer.scanAnswer()
        signer.until(SignThisSigner.Card.Stage.Film)
        // a file that is not the answer: said, and the camera keeps filming
        signer.filmed("signthis-request.json", "{}".toByteArray())
        assertEquals(SignThisSigner.NOT_THE_ANSWER, signer.state.value?.said)
        // an answer for another request: said, and the camera keeps filming
        signer.filmed("signthis-answer.json", """{"v":1,"id":"0x00000000000000000000000000000001"}""".toByteArray())
        assertEquals(SignThisSigner.OTHER_REQUEST, signer.state.value?.said)
        assertEquals(SignThisSigner.Card.Stage.Film, signer.state.value?.stage)
        signer.showCodeAgain()
        signer.until(SignThisSigner.Card.Stage.ShowCode)
        // paste: a new request, given by hand as text
        signer.use(SignThisWay.Paste)
        val paste = signer.until(SignThisSigner.Card.Stage.Paste)
        assertTrue(paste.text.orEmpty().startsWith("-----BEGIN SIGNTHIS REQUEST-----"))
        signer.pasted("not an answer")
        assertEquals("componentsUi.signing.signthis.pasteNotAnswer", signer.state.value?.said)
        signer.cancel()
        val step = withTimeout(10_000) { ceremony.await() }
        assertTrue("$step", step is SignThisCeremonyStep.Failed && step.kind == FailureKind.Cancelled)
        assertEquals(null, signer.state.value)
    }

    @Test
    fun an_account_set_to_the_extension_shows_the_code_without_waiting_for_the_page() {
        val repoRoot = generateSequence(java.io.File("").absoluteFile) { it.parentFile }.first { java.io.File(it, "assets/i18n/en.json").exists() }
        val strings = app.getvela.wallet.core.i18n.I18nRuntime { tag -> java.io.File(repoRoot, "assets/i18n/$tag.json").readBytes() }.apply { initialize("en") }
        val gate = SignThisGateModel.of(SignThisChecks.State(checking = true), strings, "extension")
        assertTrue(gate.opens)
        assertEquals(false, gate.checking)
        assertEquals(strings.t(SignThisSigner.SHOW_CODE), gate.open)
        val web = SignThisGateModel.of(SignThisChecks.State(checking = true), strings, "web")
        assertEquals(false, web.opens)
    }

    @Test
    fun the_switch_stores_the_signthis_venue_and_reads_it_back() {
        assertTrue(SettingsLive.signThisExtensionOn(SettingsLive.signThisVenueJson(true)))
        assertEquals(false, SettingsLive.signThisExtensionOn(SettingsLive.signThisVenueJson(false)))
        assertEquals(false, SettingsLive.signThisExtensionOn("""{"type":"in_vela"}"""))
        val stored = JSONObject(SettingsLive.signThisVenueJson(true))
        assertEquals("signthis" to "extension", stored.getString("type") to stored.getString("channel"))
    }
}
