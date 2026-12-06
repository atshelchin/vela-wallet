package app.getvela.wallet.feature.wallet.core

/**
 * r9-4: what a scanned (or pasted, or shared) text is FOR, read before
 * anything treats it as a recipient. Every scanner — Send's own and a
 * recipient row's, the Quick Settings tile and the launcher's Scan (both open
 * Send's), the home's Scan — asks here first:
 *
 * - a payment request (`https://…/pay?…`, `velawallet://pay?…`): the core's
 *   `payment_request`, as an App Link is;
 * - anything else (an address, `ethereum:…`): Send's own reading
 *   (`scan_resolved`), which accepts or refuses it.
 */
object ScannedLink {
    sealed interface Route {
        /** A payment request, for the wallet route's `/pay` handling. */
        data class Pay(val link: String) : Route

        /** Not a link of ours: Send reads it. */
        data class Send(val text: String) : Route
    }

    fun route(raw: String): Route {
        val text = raw.trim()
        return if (PayLink.parse(text) is PayLink.Pay) Route.Pay(text) else Route.Send(text)
    }
}
