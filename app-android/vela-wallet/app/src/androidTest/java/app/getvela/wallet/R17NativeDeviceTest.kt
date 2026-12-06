package app.getvela.wallet

import android.graphics.Bitmap
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.i18n.LocalVelaStrings
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.test.StandardTestDispatcher
import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue

/**
 * Round 17's Android findings on a device, over the REAL sheets and machines
 * in the simulated world [MultisigWorld]:
 *
 * - r17-12: an execution the relay never took is said by its kind ("The
 *   network didn't take it…"), never "Something went wrong";
 * - r17-16: that one press's failure is not drawn beside Execute once a later
 *   Approve went through; an approval the service did not take is worded.
 *
 * Each case leaves a screenshot in the app's external files (`r17/`).
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
class R17NativeDeviceTest {

    // Compose 1.11 runs a StandardTestDispatcher effect context as is: the
    // opt-in flag (`ComposeUiTestFlags.isStandardTestDispatcherSupportEnabled`)
    // is gone from the library.
    @get:Rule
    val compose = createComposeRule(effectContext = StandardTestDispatcher())

    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val scopes = mutableListOf<CoroutineScope>()

    @After
    fun stop() {
        scopes.forEach { it.cancel() }
    }

    private val strings: I18nRuntime = instrumentation.targetContext.let { context ->
        I18nRuntime { tag -> context.assets.open("i18n/$tag.json").use { it.readBytes() } }.apply {
            initialize("en")
        }
    }

    private fun shown(text: String) = compose.onAllNodesWithText(text, substring = true, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()

    private fun shot(name: String) {
        val dir = File(instrumentation.targetContext.getExternalFilesDir(null), "r17").apply { mkdirs() }
        compose.waitForIdle()
        val bitmap = instrumentation.uiAutomation.takeScreenshot() ?: return
        File(dir, "$name.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    // -- r17-14 -----------------------------------------------------------------------------

    @Test
    fun theTestnetSpacesSendPricesNoAmountAndNoFee() {
        val usdc = app.getvela.wallet.feature.send.core.SendToken(network = "Arc Testnet", chain_id = 5042002, symbol = "USDC", balance = "0.2", decimals = 6, price_usd = 1.0)
        val cny = app.getvela.wallet.feature.settings.core.CurrencyView(code = "CNY", rate = 7.1, committed = true)
        val chains = mapOf(5042002 to "Arc Testnet")
        fun ctx(money: app.getvela.wallet.feature.wallet.WalletLive.Money) =
            app.getvela.wallet.feature.send.SendLive.Context(strings, chains, emptyMap(), money, "Main", "0xD400866e00B055B20752a826CD5C89b811de130b")
        val pickFallback = (app.getvela.wallet.feature.flows.FlowFixtures.build(app.getvela.wallet.feature.flows.FlowState.SD1, strings).base as app.getvela.wallet.feature.flows.FlowBase.SendPick).model
        val formFallback = (app.getvela.wallet.feature.flows.FlowFixtures.build(app.getvela.wallet.feature.flows.FlowState.SD2N, strings).base as app.getvela.wallet.feature.flows.FlowBase.SendForm).model
        val typed = app.getvela.wallet.feature.send.core.SendView(
            tokens = listOf(usdc), selected_token = usdc, amount = "0.1", token_amount = "0.1", denom_toggle_shown = true, denom_toggle_enabled = true,
        )
        var money by androidx.compose.runtime.mutableStateOf(app.getvela.wallet.feature.wallet.WalletLive.Money.of(cny, "en"))
        compose.setContent {
            CompositionLocalProvider(LocalVelaStrings provides strings) {
                VelaTheme(darkTheme = false) {
                    androidx.compose.foundation.layout.Column {
                        app.getvela.wallet.feature.flows.SendPickBody(app.getvela.wallet.feature.send.SendLive.pick(pickFallback, typed, ctx(money)))
                        app.getvela.wallet.feature.flows.SendFormBody(
                            app.getvela.wallet.feature.send.SendLive.form(formFallback, typed, app.getvela.wallet.feature.send.core.FeeView(), ctx(money)),
                        )
                    }
                }
            }
        }
        compose.waitForIdle()
        assertTrue("mainnet: the worth is drawn", shown("CN¥"))
        shot("d-r17-14-send-mainnet-priced-before")
        money = money.withoutValue()
        compose.waitForIdle()
        assertFalse("testnet: no worth anywhere", shown("CN¥"))
        shot("d-r17-14-send-testnet-no-worth-after")
    }

    private companion object {
        val NETWORKS = listOf(100, 8453)
    }
}
