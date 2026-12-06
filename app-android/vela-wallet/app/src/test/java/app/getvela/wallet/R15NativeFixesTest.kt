package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.SectionMode
import app.getvela.wallet.feature.wallet.WalletFixtures
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.WalletScreenState
import app.getvela.wallet.feature.wallet.core.BalanceView
import app.getvela.wallet.feature.wallet.core.FeedDirection
import app.getvela.wallet.feature.wallet.core.FeedItem
import app.getvela.wallet.feature.wallet.core.FeedRow
import app.getvela.wallet.feature.wallet.core.FeedView
import java.io.File
import kotlinx.serialization.json.JsonElement
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Round 15's Android findings (docs/multisig-machines.md §23):
 *
 * - r15-1: the home's Activity is the account in front's — never another
 *   account's rows, never "No activity yet" before its history was read.
 * - r15-7: an undeployed multisig's one press says its one-time setup, and a
 *   setup whose Safe contracts went unread is said there too.
 * - r15-8: a Safe imported by its row's Try again says "Imported".
 */
class R15NativeFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")
    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    private fun json(text: String): JsonElement = Wire.json.parseToJsonElement(text)

    // -- r15-1: Activity is the shown account's -----------------------------------------

    private val interleave = "0x88cCA0000000000000000000000000000266894"
    private val und = "0x7f3cE90000000000000000000000000000A0de87"

    private fun received(id: String) = FeedRow.Item(
        FeedItem(
            id = id, direction = FeedDirection.In, counterparty = "0x3e9b9555EC4b80d0aaf59Da8E956A494ab31692D",
            value = "0.3", symbol = "USDC", decimals = 6, usd_value = 0.3, chain_id = 5042002,
            timestamp = 1_790_000_000.0, day_start_ms = 1_789_948_800_000.0,
        ),
    )

    private fun feed(account: String, settled: Boolean, rows: List<FeedRow> = emptyList()): FeedView {
        val all = if (rows.isEmpty()) rows else listOf(FeedRow.Header(id = "day-1", day_start_ms = 1_789_948_800_000.0, timestamp = 1_790_000_000.0)) + rows
        return FeedView(rows = all, home_rows = all, account = account.lowercase(), settled = settled)
    }

    private fun home(feed: FeedView, shown: String?) = WalletLive.home(
        WalletFixtures.buildMobileState(WalletScreenState.H1, strings),
        BalanceView(address = shown ?: ""),
        feed,
        CurrencyView(code = "USD", committed = true),
        strings,
        emptyMap(),
        shownAccount = shown,
    )

    @Test
    fun `another account's rows are never drawn under the account in front`() {
        // The tester's frame: Interleave's "Received +0.3 USDC" rows under R15 Und.
        val model = home(feed(interleave, settled = true, rows = listOf(received("r1"), received("r2"))), shown = und)
        assertTrue("no row of another account", model.activityGroups.isEmpty())
        assertEquals("being read, never 'No activity yet'", SectionMode.Loading, model.activitySection.mode)
        // The same rows under their own account are drawn.
        val own = home(feed(interleave, settled = true, rows = listOf(received("r1"))), shown = interleave)
        assertEquals(SectionMode.Rows, own.activitySection.mode)
        assertEquals(1, own.activityGroups.single().rows.size)
        // Addresses compare without case.
        assertEquals(SectionMode.Rows, home(feed(interleave.uppercase().replace("0X", "0x"), settled = true, rows = listOf(received("r1"))), shown = interleave).activitySection.mode)
    }

    @Test
    fun `an empty Activity not looked at yet is being read, never 'No activity yet'`() {
        // The tester's other frame: Interleave's own home, its history unread.
        val unread = home(feed(interleave, settled = false), shown = interleave)
        assertEquals(SectionMode.Loading, unread.activitySection.mode)
        // Nothing told yet (a cold start before the feed hears the account).
        assertEquals(SectionMode.Loading, home(FeedView(), shown = interleave).activitySection.mode)
        // Read and scanned: the claim is the core's to make.
        val looked = home(feed(interleave, settled = true), shown = interleave)
        assertEquals(SectionMode.Empty, looked.activitySection.mode)
        assertEquals(strings.t("home.emptyNoActivity"), looked.activitySection.empty?.title)
        // Rows read before the scan came back are drawn.
        assertEquals(SectionMode.Rows, home(feed(interleave, settled = false, rows = listOf(received("r1"))), shown = interleave).activitySection.mode)
    }

    @Test
    fun `the home tells the feed's account apart from the one shown`() {
        val source = File(repoRoot, "app-android/vela-wallet/app/src/main/java/app/getvela/wallet/navigation/VelaNavHost.kt").readText()
        // The live home names the account it shows; the fixture boards do not.
        assertTrue(source.contains("shownAccount = shownAddress"))
    }
}
