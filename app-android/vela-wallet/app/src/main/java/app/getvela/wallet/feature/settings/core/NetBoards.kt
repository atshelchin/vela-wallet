package app.getvela.wallet.feature.settings.core

import app.getvela.wallet.core.crux.CoreScript
import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.crux.asBridge
import uniffi.vela_core_uniffi.NetworkAdminCore

/**
 * The add-network wizard's stops and verdicts, each a view the REAL `network_admin`
 * machine wrote — a chain picked, or described as a person types it (spec 111
 * B3: nothing is looked up), its probes answered as the case says — for the
 * Settings gallery's boards, never a live surface. So a board shows what the
 * core says when the wizard stops (its sentence, `error_key`; the check it
 * kept, `compat`; whether a network is named), not a drawing of it.
 */
object NetBoards {
    enum class Stop {
        /** A chain picked from the search that is already in the list. */
        AlreadyAdded,

        /** A chain added by id that Vela does not ship and nobody described: nothing to look it up in. */
        NotFound,

        /** A chain described with no RPC: one must be typed. */
        NoRpcEndpoint,

        // -- the wizard's own path: a chain described, checked, and left on its
        //    verdict for the person to act on (never saved here) --

        /** Described and checked: the verifier and every contract are there — it can be added. */
        WizardCompatible,

        /** Described; its probes did not answer: "unable to verify" — a verdict nobody reached. */
        WizardUnverified,

        /** Described and refused: no P-256 verifier. */
        WizardNoP256,

        /** Described and refused: the verifier is there, Vela's contracts are not. */
        WizardMissingContracts,
    }

    /** The boards' refused chain, as the ST10C/ST10D drawings name it. */
    const val CHAIN_ID = 48_900L
    private const val CHAIN_NAME = "Zircuit"
    private const val RPC = "https://rpc.zircuit.example"

    /** The whole view, as the core writes it, for [stop]. */
    fun view(stop: Stop): NetView {
        val script = CoreScript(NetworkAdminCore().asBridge()) { operation ->
            val result: NetShellResult? = when (operation.optString("type")) {
                "read_store" -> NetShellResult.StoreLoaded()
                "probe_rpc" -> NetShellResult.Probed(
                    operation.optString("url"),
                    reported_chain_id = CHAIN_ID.takeIf { stop != Stop.WizardUnverified },
                    latency_ms = 20,
                )
                // The verifier is there and the contracts are not — or
                // neither is; the core tells the two apart. One board has
                // them all.
                "rpc_get_code" -> NetShellResult.Code(
                    operation.optString("url"),
                    operation.optString("address"),
                    if (stop == Stop.WizardCompatible) "0x6080" else "0x",
                )
                "rpc_call_p256" -> NetShellResult.P256Call(
                    operation.optString("url"),
                    if (stop == Stop.WizardNoP256) "0x" else "0x" + "0".repeat(63) + "1",
                )
                // Anything else (the built-in networks' health probes, the
                // endpoints') stays out: the board is the wizard.
                else -> null
            }
            result?.let { Wire.json.encodeToString(NetShellResult.serializer(), it) }
        }
        fun send(event: NetEvent) = script.dispatch(Wire.json.encodeToString(NetEvent.serializer(), event))
        send(NetEvent.Started)
        when (stop) {
            Stop.AlreadyAdded -> {
                send(NetEvent.SearchInput("Ethereum"))
                send(NetEvent.ChainSelected(chain_id = 1, keep_custom_rpc = false))
            }
            Stop.NotFound -> send(NetEvent.AddByChainIdRequested(CHAIN_ID))
            Stop.NoRpcEndpoint, Stop.WizardCompatible, Stop.WizardUnverified, Stop.WizardNoP256, Stop.WizardMissingContracts ->
                send(
                    NetEvent.ChainDescribed(
                        chain_id = CHAIN_ID,
                        name = CHAIN_NAME,
                        native_symbol = "ETH",
                        rpc_url = if (stop == Stop.NoRpcEndpoint) "" else RPC,
                        explorer_url = "",
                    ),
                )
        }
        return read(script)
    }

    // -- the network ledger: shown networks, own nodes, the endpoints --------

    /** The ledger boards' own-node networks: Gnosis with "Only use my node" on, Arbitrum with it off. */
    const val OWN_ONLY_CHAIN = 100L
    const val OWN_CHAIN = 42_161L
    private const val OWN_ONLY_RPC = "https://gnosis.mynode.example"
    private const val OWN_RPC = "https://arbitrum.mynode.example"

    /** The opt-in Vela network the board's person showed (Stable); the others stay out of the list. */
    const val SHOWN_OPT_IN = 988L

    /** What the ledger board's device holds, as `read_store` answers it. */
    private fun ledgerStore() = NetShellResult.StoreLoaded(
        network_configs = listOf(
            NetNetworkConfig(OWN_ONLY_CHAIN, OWN_ONLY_RPC, "", "", only_mine = true),
            NetNetworkConfig(OWN_CHAIN, OWN_RPC, "", "", only_mine = false),
        ),
        shown_networks = NetShownNetworks(version = 1, shown = listOf(SHOWN_OPT_IN)),
    )

    /**
     * The network list, a network's detail or the endpoints page as the REAL
     * machine writes them for a device that showed one opt-in Vela network,
     * and runs two networks on nodes of its own. [expand]: the network whose
     * detail is open (its own node does not answer the probe). [endpoints]:
     * the endpoints page opened, every service answering as a board shows
     * them — one that is not the service it claims, one refused for its
     * address.
     */
    fun ledger(expand: Long? = null, endpoints: Boolean = false): NetView {
        val script = CoreScript(NetworkAdminCore().asBridge()) { operation ->
            val result: NetShellResult? = when (operation.optString("type")) {
                "read_store" -> ledgerStore()
                // The person's node does not answer: no chain id came back.
                "probe_rpc" -> NetShellResult.Probed(operation.optString("url"), reported_chain_id = null, latency_ms = 0)
                "probe_reachable" -> NetShellResult.Reachable(operation.optString("url"), ok = true, latency_ms = 90)
                "fetch_service_health" -> {
                    val field = Wire.json.decodeFromString(NetEndpointField.serializer(), "\"${operation.optString("field")}\"")
                    when (field) {
                        // Answers, as something else: not the passkey index it claims to be.
                        NetEndpointField.PasskeyIndex -> NetShellResult.ServiceHealth(field, NetHealthBody.Identity("some-other-service", "ok"), 88)
                        NetEndpointField.BundlerService -> NetShellResult.ServiceHealth(field, NetHealthBody.HttpError(503), 120)
                    }
                }
                "write_network_configs", "write_service_endpoints", "write_shown_networks", "write_custom_networks" -> NetShellResult.Written
                "invalidate_pools" -> NetShellResult.Invalidated
                else -> null
            }
            result?.let { Wire.json.encodeToString(NetShellResult.serializer(), it) }
        }
        fun send(event: NetEvent) = script.dispatch(Wire.json.encodeToString(NetEvent.serializer(), event))
        send(NetEvent.Started)
        expand?.let { send(NetEvent.OverrideExpanded(it)) }
        if (endpoints) {
            send(NetEvent.EndpointsOpened)
            // A plain-http relay is refused: nothing is saved, the field says why.
            send(NetEvent.EndpointEdited(NetEndpointField.BundlerService, "http://relay.example.com"))
            send(NetEvent.EndpointBlurred(NetEndpointField.BundlerService))
        }
        return read(script)
    }

    /**
     * Add network on the same device: [query] typed (a hidden Vela network's
     * name finds it, tagged as Vela's own), and — with [pick] — that network
     * picked: shown again as the Vela network it is, nothing to check.
     */
    fun velaWizard(query: String, pick: Long? = null): NetView {
        val script = CoreScript(NetworkAdminCore().asBridge()) { operation ->
            val result: NetShellResult? = when (operation.optString("type")) {
                "read_store" -> ledgerStore()
                else -> null
            }
            result?.let { Wire.json.encodeToString(NetShellResult.serializer(), it) }
        }
        fun send(event: NetEvent) = script.dispatch(Wire.json.encodeToString(NetEvent.serializer(), event))
        send(NetEvent.Started)
        send(NetEvent.SearchInput(query))
        pick?.let { send(NetEvent.ChainSelected(chain_id = it, keep_custom_rpc = false)) }
        return read(script)
    }

    /**
     * Read the way the live host reads it (`CoreHost.commit`): through
     * `JSONObject`, which writes the core's whole `f64`s ("20.0", a latency)
     * as the integers this mirror declares them.
     */
    private fun read(script: CoreScript): NetView =
        Wire.json.decodeFromString(NetView.serializer(), org.json.JSONObject(script.viewJson()).toString())
}
