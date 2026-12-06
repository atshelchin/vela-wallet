package app.getvela.wallet

import app.getvela.wallet.core.i18n.I18nRuntime
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * Round 11's Android shell fixes, read through the same builders the screens
 * and the background round use — the core's views in (as JSON), what the app
 * says and draws out.
 */
class R11ShellFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")

    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    // -- r11-7: a dead RPC in the testnet space ------------------------------------------------

    /**
     * r11-7: the RPC dead while the app was up — the stamp aged ("Updated 3m")
     * and no line said why (the web: "Can't reach Arc Testnet right now").
     * The testnet space's hero has no figure, and still says the core's
     * unreachable list.
     */
    @Test
    fun the_testnet_hero_says_the_network_it_cannot_reach() {
        val view = app.getvela.wallet.feature.wallet.core.BalanceView(
            address = "0xabc",
            tokens = listOf(app.getvela.wallet.feature.wallet.core.BalanceToken(chain_id = 5042002, symbol = "USDC", name = "USDC", balance = "2", decimals = 18, price_usd = 1.0)),
            cached_total_usd = 2.0,
            last_refreshed_at_ms = 1.0,
            unreachable_networks = listOf(app.getvela.wallet.feature.wallet.core.UnreachableNetwork(5042002, "held", 2.0, "assets.lastSeen")),
            unreachable_key = "assets.unreachableOne",
        )
        val home = app.getvela.wallet.feature.wallet.WalletLive.home(
            app.getvela.wallet.feature.wallet.WalletFixtures.buildMobileState(app.getvela.wallet.feature.wallet.WalletScreenState.H1, strings),
            view, app.getvela.wallet.feature.wallet.core.FeedView(),
            app.getvela.wallet.feature.settings.core.CurrencyView(code = "USD", committed = true), strings, mapOf(5042002 to "Arc Testnet"),
            noValue = strings.t(app.getvela.wallet.core.i18n.I18nKeys.NetworkSpace.NO_VALUE),
        )
        assertEquals(app.getvela.wallet.feature.wallet.BalanceStateKind.NoValue, home.balance.state)
        assertEquals("Can't reach Arc Testnet right now", home.balance.status?.text)
        assertNull("never 'live' in a space with no value", home.balance.liveText)
        // Every network answered: nothing under the words.
        val fine = app.getvela.wallet.feature.wallet.WalletLive.home(
            app.getvela.wallet.feature.wallet.WalletFixtures.buildMobileState(app.getvela.wallet.feature.wallet.WalletScreenState.H1, strings),
            view.copy(unreachable_networks = emptyList(), unreachable_key = null, display_total_usd = 2.0), app.getvela.wallet.feature.wallet.core.FeedView(),
            app.getvela.wallet.feature.settings.core.CurrencyView(code = "USD", committed = true), strings, mapOf(5042002 to "Arc Testnet"),
            noValue = strings.t(app.getvela.wallet.core.i18n.I18nKeys.NetworkSpace.NO_VALUE),
        )
        assertNull(fine.balance.status)
    }
}
