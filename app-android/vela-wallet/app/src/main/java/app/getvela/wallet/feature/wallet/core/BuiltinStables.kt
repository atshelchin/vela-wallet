package app.getvela.wallet.feature.wallet.core

import uniffi.vela_core_uniffi.balanceReadPlan

/**
 * The stablecoins Vela ships for a chain (spec 111 B4: USDC, USDT / USDT0 and
 * DAI where the issuer deployed them, each checked on chain when the core's
 * table was made) — the contracts of the core's read plan's `stable` slots.
 * Built in: nothing is fetched, so there is no "could not load the list".
 */
object BuiltinStables {
    /** The built-in stablecoin contracts on [chainId], as the core lists them; none for a chain Vela does not ship. */
    fun contracts(chainId: Int): List<String> {
        if (chainId <= 0) return emptyList()
        return runCatching { balanceReadPlan(chainId.toUInt(), "") }
            .getOrDefault(emptyList())
            .filter { it.kind == "stable" }
            .mapNotNull { it.contract?.takeIf { contract -> contract.isNotBlank() } }
    }
}
