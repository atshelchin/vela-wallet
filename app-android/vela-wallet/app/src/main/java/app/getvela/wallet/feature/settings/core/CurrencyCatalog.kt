package app.getvela.wallet.feature.settings.core

import java.util.Currency
import java.util.Locale
import org.json.JSONObject
import uniffi.vela_core_uniffi.priceFeedsJson

/**
 * The currencies this wallet offers: their codes and their names.
 *
 * **Which codes is the core's** (spec 111 B5): USD and exactly the currencies
 * there is a Chainlink fiat / USD feed for on Ethereum — `price_feeds_json`'s
 * `display_currencies`, in its order. A rate comes only from that feed, so a
 * currency outside the list is one the wallet could never price; it is not
 * offered (the picker used to list HKD and VND, which nothing prices now).
 *
 * **Not their symbols.** What a currency's figure is written with is the
 * core's rule (`fiatSymbol(code, language)`), and Settings' row and picker
 * ask it like every figure does.
 */
object CurrencyCatalog {

    data class Entry(val code: String, val caption: String)

    /**
     * The core's display currencies, each captioned by the platform's English
     * name for it — not localised, a debt recorded in this feature's results
     * (choosing i18n keys for currency names is a content decision).
     */
    val entries: List<Entry> by lazy {
        val codes = runCatching {
            val array = JSONObject(priceFeedsJson()).getJSONArray("display_currencies")
            (0 until array.length()).map { array.getString(it) }
        }.getOrDefault(emptyList()).ifEmpty { listOf("USD") }
        codes.map { code -> Entry(code, caption(code)) }
    }

    private fun caption(code: String): String =
        runCatching { Currency.getInstance(code).getDisplayName(Locale.ENGLISH) }.getOrNull()?.takeIf { it.isNotBlank() } ?: code
}
