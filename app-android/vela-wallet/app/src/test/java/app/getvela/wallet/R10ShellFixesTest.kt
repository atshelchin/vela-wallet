package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.core.BalanceView
import java.io.File
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Round 10's Android shell fixes, read through the builders the screens draw
 * from: the core's readings and views in (the reading vectors through the
 * link door, the machines' views as JSON), what the app says out.
 */
class R10ShellFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")

    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    // -- r10-1 (shell): never "Updated now" beside "Checking…" -----------------------------

    @Test
    fun the_refresh_control_is_not_updated_while_the_first_read_is_out() {
        // Round 16 leftover 6: the stamp is the core's one answer (`updated_at_ms`),
        // which it withholds while the first read is out.
        val checking = WalletLive.refresh(BalanceView(last_refreshed_at_ms = 1_000.0, checking_key = "wallet.checking", updated_at_ms = null), strings, now = 1_000)
        assertNull(checking.updated)
        val read = WalletLive.refresh(BalanceView(last_refreshed_at_ms = 1_000.0, updated_at_ms = 1_000.0), strings, now = 1_000)
        assertTrue(read.updated != null)
    }
}
