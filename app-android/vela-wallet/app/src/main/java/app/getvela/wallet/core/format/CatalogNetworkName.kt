package app.getvela.wallet.core.format

import org.json.JSONObject
import uniffi.vela_core_uniffi.multisigLinkCall

/**
 * The core's catalog name for a network (`networks.name`), for the places that
 * name a chain this device's network list does not hold — a feed line, the
 * signing sheet's network row.
 */
object CatalogNetworkName {
    /** The catalog's name for [chainId]; `null` when it does not know it, or cannot be asked. */
    fun of(chainId: Int): String? =
        runCatching {
            val answer = multisigLinkCall("networks.name", JSONObject().put("chainId", chainId).toString())
            (JSONObject("{\"v\":$answer}").opt("v") as? String)?.takeIf { it.isNotBlank() }
        }.getOrNull()
}
