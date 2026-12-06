package app.getvela.wallet.feature.wallet.core

import app.getvela.wallet.core.diagnostics.VelaLog
import app.getvela.wallet.feature.settings.core.NetView
import kotlinx.coroutines.flow.StateFlow

/**
 * Where a chain's candidate endpoints come from.
 *
 * **From the `network_admin` machine, not from storage.** Spec 040 already
 * built the reader for custom networks, per-network overrides, provider keys
 * and service endpoints; a second reader of those same keys would be a second
 * opinion about which endpoints exist, and the two would disagree the moment
 * somebody edited one (research D4).
 *
 * The core scores what it is given by `RpcSource` tier, so the *order* here is
 * not a preference — it is a statement about provenance, and the machine
 * decides what that is worth.
 *
 * A built-in chain's own endpoint is followed by the core's curated public
 * ones (`publicRpcUrls`), then the core's built-in public list
 * (`builtinRpcUrls`, spec 111 B3) — the `builtin` tier, which replaced the
 * chain index the shells used to fetch. Nothing about a network's endpoints
 * is looked up: every tier is the person's, or ships in the core.
 */
class NetworkEndpointSource(
    /**
     * The network machine's view, read at CALL time.
     *
     * A provider rather than the flow itself, because the pool and the machine
     * that feeds it are built in the same breath: the pool needs this list, and
     * the settings machine that produces the list needs the pool for its
     * currency rate. Resolving late breaks that knot without either side
     * knowing about the other.
     */
    private val networks: () -> NetView,
    /**
     * Wait for the list to exist before answering (spec 043 phase 4,
     * device-found). The pool asks for a chain's seeds ONCE and keeps the
     * answer for the process; the tracker's first poll at `open()` asked
     * before the settings machine had its rows, got "no endpoints", and
     * Gnosis was dead for the session — no balance, no send, no receipt.
     */
    private val ready: suspend () -> Unit = {},
    /**
     * The curated public endpoints for a built-in chain — ONE list, the
     * core's (`network_admin::PUBLIC_RPCS`), which every shell seeds its
     * `public` tier from. This shell had none: each chain had its default and
     * nothing to fall back on, so a default that would not answer (several
     * time out from some networks) left the chain dark. Empty for a chain the
     * list does not know.
     */
    private val publicRpcs: (chainId: Int) -> List<String> = { chainId ->
        uniffi.vela_core_uniffi.publicRpcUrls(chainId.toUInt())
    },
    /**
     * The core's built-in public RPCs of a network (`chain_rpcs`, spec 111
     * B3): the pool's `builtin` tier, below the curated `public` one. Empty
     * for a network Vela does not ship.
     */
    private val builtinRpcs: (chainId: Int) -> List<String> = { chainId ->
        uniffi.vela_core_uniffi.builtinRpcUrls(chainId.toUInt())
    },
) : RpcEndpointSource {

    override suspend fun forChain(chainId: Int): RpcSeeds {
        ready()
        val row = networks().networks.firstOrNull { it.chain_id.toInt() == chainId }
        if (row == null) {
            VelaLog.event("rpc.seeds", "chain $chainId", "rows" to networks().networks.size, "answer" to "no row")
            return RpcSeeds()
        }

        val own = row.rpc_url.takeIf { it.isNotBlank() }
        // After the chain's own endpoint, the core's public tier — the same
        // place every shell collects it. One already listed is not listed twice.
        val public = publicRpcs(chainId).filter { it.trimEnd('/') != own?.trimEnd('/') }
        val seen = (listOfNotNull(own) + public).map { it.trimEnd('/') }.toSet()
        val builtin = builtinRpcs(chainId).filter { it.trimEnd('/') !in seen }.distinctBy { it.trimEnd('/') }
        VelaLog.event(
            "rpc.seeds", "chain $chainId",
            "rpc" to own?.let { runCatching { java.net.URI(it).host }.getOrNull() },
            "public" to public.size,
            "builtin" to builtin.size,
            "bundler" to row.bundler_url.takeIf { it.isNotBlank() },
        )
        return RpcSeeds(
            rpc = listOfNotNull(
                own?.let { url ->
                    // A custom network's URL is one the person typed, which is
                    // the highest tier the core knows — and so is a built-in's
                    // RPC the person set themselves (`own_rpc`), the endpoint
                    // "Only use my node" keeps. Otherwise it is the default we ship.
                    RpcEndpointSeed(
                        url = url,
                        source = if (row.is_custom || row.own_rpc) RpcSource.User else RpcSource.Default,
                    )
                },
            ) + public.map { RpcEndpointSeed(url = it, source = RpcSource.Public) } +
                builtin.map { RpcEndpointSeed(url = it, source = RpcSource.Builtin) },
            bundler = listOfNotNull(
                row.bundler_url.takeIf { it.isNotBlank() }
                    ?.let { RpcEndpointSeed(url = it, source = RpcSource.Builtin) },
            ),
            ownOnly = row.only_mine,
        )
    }
}
