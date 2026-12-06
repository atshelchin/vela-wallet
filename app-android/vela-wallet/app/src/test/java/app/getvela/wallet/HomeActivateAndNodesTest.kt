package app.getvela.wallet

import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.onboarding.core.SessionUnrecoverable
import app.getvela.wallet.feature.settings.SettingsFixtures
import app.getvela.wallet.feature.settings.SettingsLive
import app.getvela.wallet.feature.settings.SettingsScreenState
import app.getvela.wallet.feature.settings.SettingsTone
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.core.BalanceSwitcherView
import app.getvela.wallet.feature.wallet.core.BalanceToken
import app.getvela.wallet.feature.wallet.core.BalanceView
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Spec 111: the home's "Activate on Ethereum" card (the core's
 * `activate_card`, in words), the account rows' note for a wallet only this
 * device can open, the erase sheet naming what it would lose
 * (`withEraseUnsynced` over `SessionView.unrecoverable`) — and the balance
 * breakdown saying a network is read through public nodes (owner decision
 * 2026-10-28, `fallback_chain_ids`).
 */
class HomeActivateAndNodesTest {

    private fun runtime(tag: String): VelaStrings {
        val root = System.getProperty("vela.repo.root") ?: error("vela.repo.root not set")
        return I18nRuntime { t -> File(root, "assets/i18n/$t.json").readBytes() }.apply { initialize(tag) }
    }

    private val strings by lazy { runtime("en") }

    private val unrecoverable = listOf(SessionUnrecoverable(name = "Daily", address = ME))

    // -- the home's card -------------------------------------------------------------

    @Test
    fun noCardWhenActiveOrWhenItIsNotKnown() {
        assertNull(WalletLive.activateCard("active", ME, "1000", "5000", strings))
        assertNull("the card never claims 'not active' on a guess", WalletLive.activateCard("unknown", ME, "1000", "5000", strings))
        assertNull("nothing read yet", WalletLive.activateCard(null, ME, "1000", "5000", strings))
        assertNull("no wallet", WalletLive.activateCard("not_active", "", "1000", "5000", strings))
    }

    @Test
    fun whileTheFeeIsBeingWorkedOutActivateWaits() {
        val card = WalletLive.activateCard("not_active", ME, null, "5000", strings)!!
        assertEquals(strings.t(I18nKeys.Activation.CARD_FEE_PENDING), card.fee)
        assertNull(card.shortfall)
        assertFalse(card.enabled)
        assertEquals(ME, card.address)
        assertEquals(strings.t(I18nKeys.Activation.CARD_TITLE), card.title)
        assertEquals(strings.t(I18nKeys.Activation.CARD_ACTION), card.action)
    }

    @Test
    fun aBalanceShortOfTheFeeSaysHowMuchMoreAndActivateWaits() {
        // fee 0.0004213 ETH, balance 0.0001 ETH → 0.0003213 more.
        val card = WalletLive.activateCard("not_active", ME, "421300000000000", "100000000000000", strings)!!
        assertEquals(strings.t(I18nKeys.Activation.CARD_FEE, mapOf("amount" to "0.0004213")), card.fee)
        assertEquals(strings.t(I18nKeys.Activation.CARD_NEED_ETH, mapOf("amount" to "0.0003213")), card.shortfall)
        assertFalse(card.enabled)
    }

    @Test
    fun aBalanceThatCoversTheFeeEnablesActivate() {
        val card = WalletLive.activateCard("not_active", ME, "421300000000000", "421300000000000", strings)!!
        assertTrue(card.enabled)
        assertNull(card.shortfall)
    }

    @Test
    fun aFeeIsNeverUnderstated() {
        // 0.00042131 ETH rounds UP to four significant digits.
        assertEquals("0.0004214", WalletLive.ethUp("421310000000000"))
        assertEquals("1", WalletLive.ethUp("1000000000000000000"))
        assertEquals("not a number stays itself", "x", WalletLive.ethUp("x"))
    }

    @Test
    fun theCardIsInChineseInChinese() {
        val zh = runtime("zh")
        val card = WalletLive.activateCard("not_active", ME, null, null, zh)!!
        assertEquals(zh.t(I18nKeys.Activation.CARD_TITLE), card.title)
        assertTrue(zh.t(I18nKeys.Activation.CARD_TITLE) != strings.t(I18nKeys.Activation.CARD_TITLE))
    }

    // -- the account rows --------------------------------------------------------------

    @Test
    fun anUnrecoverableAccountRowSaysSoAndTheOthersDoNot() {
        val sheet = WalletLive.accountSwitcher(
            listOf("Daily" to ME, "Savings" to OTHER),
            activeIndex = 0,
            switcher = BalanceSwitcherView(),
            currency = CurrencyView("USD", 1.0, true),
            strings = strings,
            unrecoverable = unrecoverable,
        )
        assertEquals(strings.t(I18nKeys.Activation.CARD_TITLE), sheet.rows[0].note)
        assertNull(sheet.rows[1].note)
    }

    // -- the erase sheet ---------------------------------------------------------------

    @Test
    fun theEraseSheetNamesTheUnrecoverableWalletsAndWaitsForTheTick() {
        val base = SettingsFixtures.buildState(SettingsScreenState.ST1, strings)
        assertEquals("nothing to lose: the sheet as it was", base, SettingsLive.withEraseUnsynced(base, emptyList(), strings))
        val owed = listOf(SessionUnrecoverable(name = "Daily", address = ME), SessionUnrecoverable(name = " ", address = OTHER))
        val sheet = SettingsLive.withEraseUnsynced(base, owed, strings).eraseSheet
        assertTrue(sheet.warning!!.contains("Daily"))
        assertTrue("an unnamed wallet by its short address", sheet.warning!!.contains("0x222222…222222"))
        assertEquals(strings.t(I18nKeys.SettingsUi.ERASE_UNSYNCED_ACK), sheet.ack)
        assertEquals(base.eraseSheet.title, sheet.title)
    }

    // -- the breakdown's public nodes ----------------------------------------------------

    @Test
    fun aNetworkReadThroughPublicNodesSaysSo() {
        val base = SettingsFixtures.buildState(SettingsScreenState.ST1, strings).balanceDetail
        val view = BalanceView(
            address = ME,
            tokens = listOf(
                BalanceToken(chain_id = 1, symbol = "ETH", name = "Ether", balance = "1", decimals = 18, price_usd = 2000.0),
                BalanceToken(chain_id = 100, symbol = "XDAI", name = "xDAI", balance = "3", decimals = 18, price_usd = 1.0),
            ),
            fallback_chain_ids = listOf(100, 8453),
        )
        val names = mapOf(1 to "Ethereum", 100 to "Gnosis", 8453 to "Base")
        val detail = SettingsLive.balanceDetail(base, view, CurrencyView("USD", 1.0, true), names, strings)
        val gnosis = detail.done.single { it.id == "100" }
        assertEquals(strings.t(I18nKeys.SettingsUi.BALANCE_DETAIL_PUBLIC_NODES), gnosis.status)
        assertEquals(SettingsTone.Warn, gnosis.tone)
        assertNull(detail.done.single { it.id == "1" }.status)
        // A fallback network with nothing priced is still listed, at its real zero.
        val base8453 = detail.done.single { it.id == "8453" }
        assertEquals(strings.t(I18nKeys.SettingsUi.BALANCE_DETAIL_PUBLIC_NODES), base8453.status)
    }

    companion object {
        const val ME = "0x1111111111111111111111111111111111111111"
        const val OTHER = "0x2222222222222222222222222222222222222222"
    }
}
