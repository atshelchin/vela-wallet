package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.flows.FlowBase
import app.getvela.wallet.feature.flows.FlowFixtures
import app.getvela.wallet.feature.flows.FlowState
import app.getvela.wallet.feature.send.SendLive
import app.getvela.wallet.feature.send.core.SendToken
import app.getvela.wallet.feature.send.core.SendView
import app.getvela.wallet.feature.send.core.UserOpSpine
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.AssetFiatModel
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.core.HeldChains
import java.io.File
import kotlinx.serialization.json.JsonElement
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Round 17's Android findings (docs/multisig-machines.md, the round-17 fixes):
 *
 * - r17-6: the chip says "Executing…" whenever the body does — before a finished one's count.
 * - r17-16: a failure a later press made stale is not drawn; a kept approval is always worded.
 * - r17-15: the create sheet's networks are the same in every language.
 * - r17-12: an execution the relay never took, or a read before the passkey that failed, is said by its kind.
 * - r17-14: the testnet space prices nothing in Send.
 * - r17-21: "Try again" for a read again, "Check again" only for a fee.
 * - r17-17 / r17-19: a link's failure and a refused create record are said in words, never a key.
 */
class R17NativeFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")
    private fun runtime(tag: String): I18nRuntime = I18nRuntime { t -> File(assets, "$t.json").readBytes() }.apply {
        initialize(tag)
    }

    private val strings: I18nRuntime = runtime("en")

    private fun json(text: String): JsonElement = Wire.json.parseToJsonElement(text)

    private fun source(path: String) = File(repoRoot, "app-android/vela-wallet/app/src/main/java/app/getvela/wallet/$path").readText()

    private val alice = "0xD400866e00B055B20752a826CD5C89b811de130b"
    private val bob = "0x031d7D57c99CAF891e1C250554691Fd12D84772b"
    private val safe = "0x7f3cE90000000000000000000000000000A0de87"
    private val hash = "0x" + "cd".repeat(32)

    // -- r17-16 (1): a failure a later press made stale ------------------------------------------

    private val failed = """{"kind":"failed","detail":"{\"kind\":\"unknown\"}"}"""
    private val done = """{"kind":"done","safe_tx_hash":"$hash","kept":false}"""

    // -- r17-16 (2): a kept or refused approval record is worded ---------------------------------

    private fun outbox(entry: String) = """"outbox":{"5042002:${safe.lowercase()}:$hash:${bob.lowercase()}":$entry},"""

    // -- r17-12 -----------------------------------------------------------------------------

    @Test
    fun `a gas estimate the relay did not answer is the relay unavailable, nothing sent`() {
        val spine = source("feature/send/core/UserOpSpine.kt")
        val unreachable = spine.substringAfter("RelayClient.EstimateAnswer.Unreachable ->").substringBefore("draft = userOpWithCalls")
        assertTrue(unreachable, unreachable.contains("Failure.RelayerUnavailable"))
    }

    // -- r17-14 -----------------------------------------------------------------------------

    private val cny = CurrencyView(code = "CNY", rate = 7.1, committed = true)
    private val usdc = SendToken(network = "Arc Testnet", chain_id = 5042002, symbol = "USDC", balance = "0.2", decimals = 6, price_usd = 1.0)

    private fun ctx(money: WalletLive.Money) = SendLive.Context(strings, mapOf(5042002 to "Arc Testnet"), emptyMap(), money, "Main", alice)

    @Test
    fun `the testnet space's Send prices no amount and no fee`() {
        val testnet = WalletLive.Money.of(cny, "en").withoutValue()
        assertNull(testnet.fiat(1.0))
        assertTrue("nothing is withheld: there is no figure to wait for", testnet.settled)

        val pickFallback = (FlowFixtures.build(FlowState.SD1, strings).base as FlowBase.SendPick).model
        val rows = SendLive.pick(pickFallback, SendView(tokens = listOf(usdc)), ctx(testnet)).rows
        assertTrue(rows.isNotEmpty() && rows.all { it.fiat == AssetFiatModel.None })
        val mainnetRows = SendLive.pick(pickFallback, SendView(tokens = listOf(usdc)), ctx(WalletLive.Money.of(cny, "en"))).rows
        assertTrue(mainnetRows.all { it.fiat is AssetFiatModel.Value })

        val formFallback = (FlowFixtures.build(FlowState.SD2N, strings).base as FlowBase.SendForm).model
        val typed = SendView(selected_token = usdc, amount = "0.1", token_amount = "0.1", denom_toggle_shown = true, denom_toggle_enabled = true)
        val amount = SendLive.form(formFallback, typed, app.getvela.wallet.feature.send.core.FeeView(), ctx(testnet)).amount!!
        assertEquals("" to false, amount.fiat to amount.fiatWithheld)
        assertFalse("no typing in a currency nothing here is worth", amount.denomShown)

        val confirmFallback = (FlowFixtures.build(FlowState.SD3K, strings).base as FlowBase.SendConfirm).model
        val confirm = SendLive.confirm(confirmFallback, typed.copy(confirm_amount = "0.1"), ctx(testnet))
        assertEquals("" to false, confirm.subline to confirm.sublineWithheld)

        val parts = SendLive.FeeParts(coin = "0.2 USDC", mark = WalletLive.mark(5042002, "USDC", null), units = 0.2, contract = null)
        assertEquals("0.2 USDC", SendLive.feeLine(parts, 1.0, testnet))
        // The flow's money is the space's (r18-9: by the core's word, `inSpace`).
        val host = source("navigation/VelaNavHost.kt")
        assertTrue(host.substringAfter("val sendMoney = ").substringBefore("\n").contains("inSpace(space)"))
    }

    // -- r17-15 -----------------------------------------------------------------------------

    @Test
    fun `the shown networks settle as soon as the first holdings round is read, not at the next launch`() {
        val first = HeldChains.merge(before = null, held = listOf(5042002L))
        assertTrue(first.write && first.firstRead)
        assertEquals(listOf(5042002L), first.union)
        val again = HeldChains.merge(before = listOf(5042002L), held = listOf(5042002L))
        assertFalse(again.write || again.firstRead)
        val more = HeldChains.merge(before = listOf(1L), held = listOf(5042002L))
        assertTrue(more.write && !more.firstRead)
        // The app reads the network record again then — the core settles it.
        val app = source("VelaWalletApplication.kt")
        assertTrue(app.substringAfter("onHoldingsFirstRead =").substringBefore("\n").contains("startNetworks()"))
    }

    // -- r17-4 (the shell's half) -------------------------------------------------------------

    @Test
    fun `a network Activity could not read is named, never by its raw id`() {
        val feed = app.getvela.wallet.feature.wallet.core.FeedView(unread_chains = listOf(5042002), unread_key = "home.activityUnreadOne", account = alice)
        val mainnetNames = mapOf(1 to "Ethereum")
        // The whole list names it.
        val fromAll = WalletLive.unreadLine(feed, strings, mainnetNames, allNames = mapOf(5042002 to "Arc Testnet"))!!
        assertEquals(strings.t("home.activityUnreadOne", mapOf("network" to "Arc Testnet")), fromAll)
        // Neither list names it: the core's catalog does.
        val fromCatalog = WalletLive.unreadLine(feed, strings, mainnetNames)!!
        assertFalse(fromCatalog, fromCatalog.contains("5042002"))
        assertTrue(source("navigation/VelaNavHost.kt").contains("allChainNames = allNetworks.networks"))
    }

    // -- r17-17 / r17-19: never a catalog key on screen -----------------------------------------

    /** The runtime's own fallback for a key it does not have is the key: recorded here. */
    private class Recording(val inner: VelaStrings) : VelaStrings by inner {
        val missed = mutableListOf<String>()
        override fun t(key: String): String = inner.t(key).also { if (it == key) missed += key }
        override fun t(key: String, vars: Map<String, String>): String = inner.t(key, vars).also { if (it.contains(key)) missed += key }
    }
}
