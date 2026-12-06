package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.net.ProductionWriteGuard
import app.getvela.wallet.feature.onboarding.core.OnboardingExecutor
import app.getvela.wallet.feature.onboarding.core.PromptKind
import app.getvela.wallet.feature.onboarding.core.RegistryClient
import app.getvela.wallet.feature.onboarding.core.RegistryFailure
import app.getvela.wallet.feature.onboarding.core.SessionShellResult
import app.getvela.wallet.feature.onboarding.flow.promptCopy
import java.io.File
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * r18-8 (§28, §32): a test build's write the guard refused is its own kind.
 * The shell tells the core so (`refused: true` on `http_unreachable`,
 * `index_failed` and `registry_landing_unconfirmed`), and every sentence the
 * core then names is the test build's own
 * (`common.testBuild.productionWriteRefused`) — never "can't be reached",
 * "didn't answer" or "offline", which only a service that did not answer is.
 */
class R19RefusedWriteTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")
    private val strings: I18nRuntime = I18nRuntime { t -> File(assets, "$t.json").readBytes() }.apply {
        initialize("en")
    }
    private val sentence = strings.t("common.testBuild.productionWriteRefused")

    /** Never the words of a service that did not answer. */
    private fun saysTheTestBuild(line: String) {
        assertEquals(sentence, line)
        val lower = line.lowercase()
        for (outage in listOf("can't be reached", "can’t be reached", "didn't answer", "didn’t answer", "offline")) {
            assertFalse(line, lower.contains(outage))
        }
    }

    @Test
    fun `the catalog has the test build's sentence`() {
        assertEquals("common.testBuild.productionWriteRefused", uniffi.vela_core_uniffi.productionWriteRefusedKey())
        assertTrue(sentence, sentence.contains("test build"))
    }

    // -- the shell tells the core -----------------------------------------------------------

    @Test
    fun `a key index write the guard refused reaches the core as refused`() {
        val url = "https://p256-index-v2.getvela.app"
        // This debug unit-test build is a test build: the guard refuses the
        // write before RegistryClient opens a connection (asserted first, so
        // nothing below can reach the live index).
        assertNotNull(ProductionWriteGuard.refusal("POST", "$url/api/challenge") { "{}" })
        val failure = runCatching {
            runBlocking { RegistryClient(url).memberChallenge("0x04", "0x04", "", "getvela.app") }
        }.exceptionOrNull() as RegistryFailure
        assertTrue(failure.refused)
        assertFalse(failure.network)

        val indexFailed = OnboardingExecutor.failureFor(JSONObject().put("type", "sign_member_proof"), failure)
        assertEquals("index_failed", indexFailed.getString("type"))
        assertTrue(indexFailed.getBoolean("refused"))
        assertFalse(indexFailed.getBoolean("network"))

        // An index that did not answer: no `refused`.
        val away = OnboardingExecutor.failureFor(JSONObject().put("type", "sign_member_proof"), RegistryFailure("x", network = true))
        assertFalse(away.has("refused"))

        // The session's publish: refused is said; omitted otherwise.
        val landing = SessionShellResult.RegistryLandingUnconfirmed("Challenge: refused", refused = true)
        assertTrue(Wire.json.encodeToString(SessionShellResult.serializer(), landing).contains("\"refused\":true"))
        assertFalse(Wire.json.encodeToString(SessionShellResult.serializer(), SessionShellResult.RegistryLandingUnconfirmed("x")).contains("refused"))
    }

    // -- the core's words for it ------------------------------------------------------------

    @Test
    fun `the kept key's sheet says the test build's sentence`() {
        // The core's `PromptKind::key_kept_refused`.
        val kind = PromptKind.from(
            JSONObject("""{"type":"create_failed","detail":"Challenge: refused","key_kept":true,"local":false,"words_key":"common.testBuild.productionWriteRefused"}"""),
        )
        saysTheTestBuild(promptCopy(kind, strings).message)
    }
}
