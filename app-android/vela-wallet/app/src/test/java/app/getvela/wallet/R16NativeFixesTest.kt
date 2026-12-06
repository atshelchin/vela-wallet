package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.AssetFiatModel
import app.getvela.wallet.feature.wallet.WalletFixtures
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.WalletScreenState
import app.getvela.wallet.feature.wallet.core.BalanceToken
import app.getvela.wallet.feature.wallet.core.BalanceView
import app.getvela.wallet.feature.wallet.core.FeedView
import app.getvela.wallet.feature.wallet.core.UnreachableNetwork
import java.io.File
import kotlinx.serialization.json.JsonElement
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Round 16's Android findings (docs/multisig-machines.md §26):
 *
 * - r16-4: the one press does both or nothing, and a stop is said beside it.
 * - r16-5: a Reject that could not be drafted says why beside it, with Try again.
 * - r16-12: Settings → Switch account wears one check.
 * - r16-13: a figure not read this round is said as last seen.
 * - r16-14: while the review is not read the button and its note stand still.
 * - r16-15: the one-time setup is one block, its head and its lines together.
 */
class R16NativeFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")
    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    private fun json(text: String): JsonElement = Wire.json.parseToJsonElement(text)

    // -- the proposal sheet's model ---------------------------------------------------------

    private val alice = "0xD400866e00B055B20752a826CD5C89b811de130b"

    private val ready = """{"kind":"ready"}"""
    private val priced = """{"kind":"priced","fee":{"amount":"120000"},"balance":"900000","canPay":true}"""
    private val unchecked = """{"kind":"unchecked"}"""
    private val unpriced = """{"kind":"unpriced"}"""

    // -- r16-13 ---------------------------------------------------------------------------

    private val usdc = BalanceToken(chain_id = 5042002, symbol = "USDC", name = "USDC", balance = "0.827013", decimals = 6, token_address = null, price_usd = 1.0)

    private fun home(view: BalanceView, noValue: String?) = WalletLive.home(
        WalletFixtures.buildMobileState(WalletScreenState.H1, strings),
        view,
        FeedView(),
        CurrencyView(code = "USD", committed = true),
        strings,
        mapOf(5042002 to "Arc Testnet"),
        noValue = noValue,
        shownAccount = alice,
    )

    @Test
    fun `a holding its network did not answer is said as last seen, in the testnet space too`() {
        val arcDown = BalanceView(
            address = alice, tokens = listOf(usdc), failed_chain_ids = listOf(5042002),
            unreachable_networks = listOf(UnreachableNetwork(5042002, "held", 0.827013, "assets.lastSeen")),
        )
        val testnet = home(arcDown, noValue = "No real value").assetRows.single()
        assertTrue(testnet.stale)
        assertEquals(strings.t("assets.lastSeen", mapOf("amount" to "0.827013 USDC")), testnet.balance)
        val mainnet = home(arcDown, noValue = null).assetRows.single()
        assertTrue(mainnet.stale)
        assertEquals("0.827013 USDC", mainnet.balance)
        assertEquals(strings.t("assets.lastSeen", mapOf("amount" to "$0.83")), (mainnet.fiat as AssetFiatModel.Value).text)
        // Read this round: the figure is current.
        val read = home(BalanceView(address = alice, tokens = listOf(usdc)), noValue = "No real value").assetRows.single()
        assertFalse(read.stale)
        assertEquals("0.827013 USDC", read.balance)
    }

    @Test
    fun `rows kept from last session are last seen until the first read of the account ends`() {
        // A cold start with Arc hung: the restored rows under "Checking…".
        val checking = BalanceView(address = alice, tokens = listOf(usdc), checking_key = "componentsUi.funding.checking")
        val row = home(checking, noValue = "No real value").assetRows.single()
        assertTrue(row.stale)
        assertEquals(strings.t("assets.lastSeen", mapOf("amount" to "0.827013 USDC")), row.balance)
    }
}
