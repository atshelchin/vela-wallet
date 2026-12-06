package app.getvela.wallet

import app.getvela.wallet.core.diagnostics.crashBody
import app.getvela.wallet.core.format.Formats
import app.getvela.wallet.core.format.NumberFormatKey
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.WalletLive
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * Round 8's Android shell fixes (r8-1 shell side, r8-3, r8-8, r8-14, r8-18,
 * r8-19), read through the same builders the screens draw from — the core's
 * verdicts in, what the sheet says and offers out.
 */
class R8ShellFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")

    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    // -- r8-3: every formatter total -------------------------------------------------

    @Test
    fun a_figure_that_is_not_a_number_is_said_as_unknown_never_a_crash() {
        val f = Formats(NumberFormatKey.CommaDot)
        assertEquals(Formats.UNKNOWN, f.fixed2(Double.NaN))
        assertEquals(Formats.UNKNOWN, f.fixed2(Double.POSITIVE_INFINITY))
        assertEquals(Formats.UNKNOWN, f.fixed2(Double.NEGATIVE_INFINITY))
        assertEquals("12.34", f.fixed2(12.34))
        val money = WalletLive.Money.of(CurrencyView(code = "USD", committed = true))
        assertEquals("no currency sign dressing up an unknown", Formats.UNKNOWN, money.fiat(Double.NaN))
        assertEquals(Formats.UNKNOWN, money.fiat(Double.POSITIVE_INFINITY))
        assertNull("the hero draws no figure for a total that is not a number", money.parts(Double.NaN))
        assertEquals("$1.50", money.fiat(1.5))
    }

    @Test
    fun the_crash_sheet_says_calm_words_never_a_stack_trace() {
        val body = crashBody(strings)
        assertEquals(strings.t(I18nKeys.Flows.FEE_REASON_INTERNAL), body)
        assertFalse(body.contains("Exception"))
        assertFalse(body.contains("at app."))
    }
}
