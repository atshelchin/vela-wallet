package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.flows.FlowBase
import app.getvela.wallet.feature.flows.FlowFixtures
import app.getvela.wallet.feature.flows.FlowLive
import app.getvela.wallet.feature.flows.FlowState
import app.getvela.wallet.feature.flows.HistoryMode
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.SectionMode
import app.getvela.wallet.feature.wallet.WalletFixtures
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.WalletScreenState
import app.getvela.wallet.feature.wallet.core.BalanceView
import app.getvela.wallet.feature.wallet.core.FeedDirection
import app.getvela.wallet.feature.wallet.core.FeedItem
import app.getvela.wallet.feature.wallet.core.FeedRow
import app.getvela.wallet.feature.wallet.core.FeedShellResult
import app.getvela.wallet.feature.wallet.core.FeedView
import app.getvela.wallet.feature.wallet.core.TrustView
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Round 16's leftovers, adopted on Android (core commit "every press over no
 * figure signs nothing; busy on the sheet; failures are kinds; Activity names
 * unread networks; one "Updated" answer"):
 *
 * - 3: a rate-limited multisig service is said busy on the proposal sheet
 *   (`ProposalsView.busy`, `review.missing {busy}`, a link's `busyNote`),
 *   never "Couldn't reach the multisig service".
 * - 4: a failed multisig action is a stable KIND (`review.failure`), worded
 *   from the catalog — never a detail's or a message's English.
 * - 5: Activity says which networks its scan could not read
 *   (`FeedView.unread_key`), over the rows or in the empty state's place.
 * - 6: "Updated <ago>" is the core's one answer (`BalanceView.updated_at_ms`).
 */
class R16LeftoversTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")
    private val vectors = File(repoRoot, "rust/crates/vela-core/tests/vectors/multisig/review-state.json")
    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    // -- item 5: Activity names the networks it could not read -----------------------------

    private val account = "0x88cca0eedbf2c4426110bbfc998f048689266894"
    private val chainNames = mapOf(137 to "Polygon", 100 to "Gnosis")

    private fun received(id: String) = FeedRow.Item(
        FeedItem(
            id = id, direction = FeedDirection.In, counterparty = "0x3e9b9555EC4b80d0aaf59Da8E956A494ab31692D",
            value = "0.3", symbol = "USDC", decimals = 6, usd_value = 0.3, chain_id = 100,
            timestamp = 1_790_000_000.0, day_start_ms = 1_789_948_800_000.0,
        ),
    )

    private fun feed(unread: List<Int>, rows: List<FeedRow> = emptyList(), settled: Boolean = unread.isEmpty()): FeedView {
        val all = if (rows.isEmpty()) rows else listOf(FeedRow.Header(id = "day-1", day_start_ms = 1_789_948_800_000.0, timestamp = 1_790_000_000.0)) + rows
        val key = when (unread.size) {
            0 -> null
            1 -> "home.activityUnreadOne"
            else -> "home.activityUnreadMany"
        }
        return FeedView(rows = all, home_rows = all, account = account, settled = settled, unread_chains = unread, unread_key = key)
    }

    private fun home(feed: FeedView) = WalletLive.home(
        WalletFixtures.buildMobileState(WalletScreenState.H1, strings),
        BalanceView(address = account),
        feed,
        CurrencyView(code = "USD", committed = true),
        strings,
        chainNames,
        shownAccount = account,
    )

    @Test
    fun `the feed and trust views and the scan's answer carry the unread networks`() {
        val view = Wire.json.decodeFromString(FeedView.serializer(), """{"unread_chains":[137],"unread_key":"home.activityUnreadOne","settled":false}""")
        assertEquals(listOf(137), view.unread_chains)
        assertEquals("home.activityUnreadOne", view.unread_key)
        assertEquals(listOf(100, 137), Wire.json.decodeFromString(TrustView.serializer(), """{"unread_chains":[100,137]}""").unread_chains)
        val answer = Wire.json.encodeToString(FeedShellResult.serializer(), FeedShellResult.SyncCompleted(new_count = 2, unread_chains = listOf(137)))
        assertTrue(answer, answer.contains("\"unread_chains\":[137]"))
        // A view from a core before it: nothing unread.
        assertEquals(emptyList<Int>(), Wire.json.decodeFromString(FeedView.serializer(), "{}").unread_chains)
        assertNull(Wire.json.decodeFromString(FeedView.serializer(), "{}").unread_key)
    }

    @Test
    fun `an Activity with no rows and an unread network says so in the empty state's place`() {
        val one = home(feed(listOf(137)))
        assertEquals("not the skeleton, not 'No activity yet'", SectionMode.Empty, one.activitySection.mode)
        assertEquals("Activity can't be read on Polygon right now.", one.activitySection.empty?.title)
        assertEquals(strings.t("home.activityUnreadOne", mapOf("network" to "Polygon")), one.activitySection.empty?.title)
        assertNotEquals(strings.t("home.emptyNoActivity"), one.activitySection.empty?.title)
        assertNull("no line over rows that are not there", one.activitySection.note)
        val many = home(feed(listOf(100, 137)))
        assertEquals(SectionMode.Empty, many.activitySection.mode)
        assertEquals(strings.t("home.activityUnreadMany", mapOf("n" to "2")), many.activitySection.empty?.title)
        assertTrue(many.activitySection.empty!!.title.contains("2"))
        // r17-4: a network neither this space's list nor the core's catalog
        // names (Arc is the catalog's: "Arc Testnet"). r18-1 (§29, §33): a
        // raw chain id is never said — the many-networks words, never a blank.
        val catalogued = home(feed(listOf(5042002)))
        assertFalse(catalogued.activitySection.empty!!.title.contains("5042002"))
        val unnamed = home(feed(listOf(987_654_321)))
        assertFalse(unnamed.activitySection.empty!!.title.contains("987654321"))
        assertEquals(strings.t("home.activityUnreadMany", mapOf("n" to "1")), unnamed.activitySection.empty?.title)
        // Every network read and nothing there: the core's own empty line.
        assertEquals(strings.t("home.emptyNoActivity"), home(feed(emptyList())).activitySection.empty?.title)
        // Another account's feed is never said under this one.
        assertEquals(SectionMode.Loading, home(feed(listOf(137)).copy(account = "0xother")).activitySection.mode)
    }

    @Test
    fun `an Activity with rows and an unread network says the line above them`() {
        val model = home(feed(listOf(137), rows = listOf(received("r1"))))
        assertEquals(SectionMode.Rows, model.activitySection.mode)
        assertEquals("Activity can't be read on Polygon right now.", model.activitySection.note)
        assertEquals(1, model.activityGroups.single().rows.size)
        assertNull(home(feed(emptyList(), rows = listOf(received("r1")))).activitySection.note)
    }

    @Test
    fun `History says the unread networks the same way`() {
        val fallback = (FlowFixtures.build(FlowState.A1, strings).base as FlowBase.History).model
        val empty = FlowLive.history(fallback, feed(listOf(137)), strings, chainNames = chainNames, shownAccount = account)
        assertEquals(HistoryMode.Empty, empty.mode)
        assertEquals("Activity can't be read on Polygon right now.", empty.emptyText)
        assertNull(empty.note)
        val rows = FlowLive.history(fallback, feed(listOf(100, 137), rows = listOf(received("r1"))), strings, chainNames = chainNames, shownAccount = account)
        assertEquals(HistoryMode.Rows, rows.mode)
        assertEquals(strings.t("home.activityUnreadMany", mapOf("n" to "2")), rows.note)
        assertNull(FlowLive.history(fallback, feed(emptyList(), rows = listOf(received("r1"))), strings, chainNames = chainNames, shownAccount = account).note)
    }

    @Test
    fun `the unread keys are registered`() {
        assertEquals("home.activityUnreadOne", I18nKeys.Wallet.ACTIVITY_UNREAD_ONE)
        assertEquals("home.activityUnreadMany", I18nKeys.Wallet.ACTIVITY_UNREAD_MANY)
        for (key in listOf(I18nKeys.Wallet.ACTIVITY_UNREAD_ONE, I18nKeys.Wallet.ACTIVITY_UNREAD_MANY)) {
            assertNotEquals(key, strings.t(key))
        }
    }

    @Test
    fun `the home and History draw the unread line`() {
        val screen = File(repoRoot, "app-android/vela-wallet/app/src/main/java/app/getvela/wallet/feature/wallet/WalletScreen.kt").readText()
        assertTrue(screen.contains("home.activity.unread"))
        val flows = File(repoRoot, "app-android/vela-wallet/app/src/main/java/app/getvela/wallet/feature/flows/FlowScreens.kt").readText()
        assertTrue(flows.contains("history.unread"))
    }

    // -- item 6: "Updated" is one core answer --------------------------------------------

    @Test
    fun `Updated is drawn only from the core's updated_at_ms`() {
        val now = 1_000_000L
        // A round settled, but a network was not read: the core gives no stamp.
        val unread = WalletLive.refresh(BalanceView(last_refreshed_at_ms = (now - 60_000).toDouble(), updated_at_ms = null), strings, now)
        assertNull(unread.updated)
        // The core's stamp, drawn as said.
        val read = WalletLive.refresh(BalanceView(last_refreshed_at_ms = (now - 60_000).toDouble(), updated_at_ms = (now - 60_000).toDouble()), strings, now)
        assertNotNull(read.updated)
        assertTrue(read.updated!!.startsWith(strings.t(I18nKeys.Wallet.LAST_UPDATED, mapOf("ago" to "")).trim().substringBefore(" ")))
        // The view decodes it.
        assertEquals(5.0, Wire.json.decodeFromString(BalanceView.serializer(), """{"updated_at_ms":5}""").updated_at_ms!!, 0.0)
        assertNull(Wire.json.decodeFromString(BalanceView.serializer(), "{}").updated_at_ms)
    }
}
