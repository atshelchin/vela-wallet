package app.getvela.wallet

import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.net.ProductionWriteGuard
import app.getvela.wallet.feature.onboarding.core.PromptKind
import app.getvela.wallet.feature.onboarding.flow.promptCopy
import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * r18-8 (§28, §32): a test build's write the guard refused is its own kind.
 * The shell tells the core so (`refused: true` on `http_unreachable`), and
 * every sentence the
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

    // -- the core's words for it ------------------------------------------------------------

    @Test
    fun `a failed create the test build refused says the test build's sentence`() {
        val kind = PromptKind.from(
            JSONObject("""{"type":"create_failed","detail":"refused","words_key":"common.testBuild.productionWriteRefused"}"""),
        )
        saysTheTestBuild(promptCopy(kind, strings).message)
    }
}
