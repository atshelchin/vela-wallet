package app.getvela.wallet

import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.flows.FlowBase
import app.getvela.wallet.feature.flows.FlowFixtures
import app.getvela.wallet.feature.flows.FlowState
import app.getvela.wallet.feature.send.SendLive
import app.getvela.wallet.feature.send.core.FeeAssetView
import app.getvela.wallet.feature.send.core.FeeEstimateView
import app.getvela.wallet.feature.send.core.FeeTier
import app.getvela.wallet.feature.send.core.FeeView
import app.getvela.wallet.feature.send.core.SendStage
import app.getvela.wallet.feature.send.core.SendToken
import app.getvela.wallet.feature.send.core.SendView
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.WalletLive
import java.io.File
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Round 9's Android shell fixes (r9-4, r9-5, r9-8, r9-12, r9-13, r9-14,
 * r9-15, r9-16 and the S4s), read through the same builders the screens draw
 * from — the core's readings in (the link door over JNA, the machines'
 * views as JSON), what the app does and says out.
 */
class R9ShellFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")

    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    private val bob = "0x031d7D57c99CAF891e1C250554691Fd12D84772b"
    private val safe = "0x726726d55Aa06DB856d4E6a9e65e8773829BC302"

    // -- r9-15: a multisig's send words, its confirm, the fee coin -----------------------

    private fun ctx(symbols: Map<Int, String> = emptyMap()) = SendLive.Context(
        strings = strings,
        chainNames = mapOf(100 to "Gnosis", 5042002 to "Arc Testnet"),
        explorers = emptyMap(),
        money = WalletLive.Money.of(CurrencyView(code = "USD", committed = true)),
        fromName = "R9 Team",
        fromAddress = safe,
        nativeSymbols = symbols,
    )

    private fun fee(chain: Int) = FeeEstimateView(
        chain_id = chain, total_wei = "82500000000000000", max_fee_per_gas = "1", network_fee_per_gas = "1", relayer_fee_per_gas = "1",
        bundler_gas_price = "1", in_band_gas_basis = "1", total_gas = "1", deployed = true, tier = FeeTier.Fast, quoted = true,
        fee_asset = FeeAssetView.Native, fee_recipient = "0x2222222222222222222222222222222222222222",
    )

    @Test
    fun an_own_send_on_arc_names_arcs_fee_coin() {
        val drawn = (FlowFixtures.build(FlowState.SD3, strings).base as FlowBase.SendConfirm).model
        val usdc = SendToken(network = "chain-5042002", chain_id = 5042002, symbol = "USDC", balance = "1", decimals = 6, price_usd = 1.0)
        val view = SendView(stage = SendStage.Confirm, selected_token = usdc, tokens = listOf(usdc), recipient = bob, amount = "0.2", confirm_amount = "0.2", fee = fee(5042002))
        val page = SendLive.confirm(drawn, view, ctx(symbols = mapOf(5042002 to "USDC")), FeeView(fee = fee(5042002)))
        val feeRow = page.facts.single { it.label == strings.t(I18nKeys.Flows.EST_FEE) }
        assertTrue("Arc pays its fee in USDC: ${feeRow.value}", feeRow.value.contains("USDC"))
        assertFalse(feeRow.value.contains("ETH"))
    }

    // -- r9-8: the poll says a new proposal another member made; asked once ---------------

    private fun presence(needs: Int, first: String?, readAt: Long = 10) =
        """{"followed":"$safe","items":[],"presence":{"${safe.lowercase()}":{"needs_you":$needs,"ready":0,"waiting_payer":0,"first":${first?.let { "{\"chain_id\":100,\"safe_tx_hash\":\"$it\"}" } ?: "null"},"needs_you_keys":[${first?.let { "\"100:${it.lowercase()}\"" } ?: ""}],"ready_keys":[],"read_at":$readAt}}}"""
}
