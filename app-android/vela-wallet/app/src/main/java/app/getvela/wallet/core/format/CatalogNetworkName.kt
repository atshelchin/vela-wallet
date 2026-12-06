package app.getvela.wallet.core.format

import uniffi.vela_core_uniffi.builtinNetworkDisplayName

/**
 * The core's built-in name for a network (`builtin_network_display_name`),
 * for the places that name a chain this device's network list does not hold —
 * a feed line, the signing sheet's network row.
 */
object CatalogNetworkName {
    /** The built-in name for [chainId]; `null` when Vela does not ship that network. */
    fun of(chainId: Int): String? =
        if (chainId <= 0) null else builtinNetworkDisplayName(chainId.toUInt())?.takeIf { it.isNotBlank() }
}
