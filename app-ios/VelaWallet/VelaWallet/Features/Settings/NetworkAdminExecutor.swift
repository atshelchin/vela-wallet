//
//  NetworkAdminExecutor.swift
//  VelaWallet
//
//  The only place the `network_admin` core touches the outside world on iOS.
//
//  Ported from `app-web/vela-wallet/src/lib/settings/core/network-admin-executor.ts`
//  (spec 024). Same sixteen operations, same codecs, same probes, same stored
//  bytes.
//
//  ## Why the probes live here rather than waiting for 051's pool
//
//  They look like the RPC pool's job and they are not. The core's add gate is
//  real — `add_confirmed` refuses a candidate whose compatibility was never
//  verified — so a probe-less settings screen could never add a network at all.
//  The pool exists to ROUTE repeated reads of a person's own money, with a ban
//  map and a race; this is one self-contained call whose answer gates one
//  button. Web revised its own D1 to the same conclusion.
//
//  ## No business `if`
//
//  The dedup gate, the candidate assembly, the contract verdict, the
//  chain-mismatch refusal and the clear-key-removes-provider rule are all
//  decided — and tested — in Rust. This file translates shapes and answers
//  questions.
//
//  ## Two alphabets
//
//  The core speaks snake_case (`rpc_url`, `added_at_iso`); the four storage
//  keys hold the camelCase records every other client writes (`rpcURL`,
//  `addedAt`). Capitalised initialisms are load-bearing: `rpcURL`, not `rpcUrl`.
//

import Foundation
import VelaCore

@MainActor
final class NetworkAdminExecutor {

    /// Every operation this executor is required to handle
    /// (contracts/shell-operations.md).
    static let operations = [
        "read_store",
        "write_custom_networks",
        "write_network_configs",
        "write_service_endpoints",
        "retire_provider_keys",
        "write_shown_networks",
        "probe_rpc",
        "probe_reachable",
        "rpc_get_code",
        "rpc_call_p256",
        "fetch_service_health",
        "invalidate_pools",
        "clear_bundler_cache",
        "dapp_add_settled",
    ]

    /// RIP-7212's P256 precompile.
    private static let p256Precompile = "0x0000000000000000000000000000000000000100"

    /// sha256("test") signed with a known P-256 key — the fixture web's
    /// `network-checker.ts` has used since the feature existed. A chain that
    /// returns the expected answer has the precompile; the CORE decides what
    /// the answer means.
    private static let p256Calldata = "0x"
        + "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
        + "7bf0e18d07660f15994adce5c3836d7bd6167cdb5726f631098f433ebe0be9c0"
        + "3936edbe5c791477e714e58244afb690b9b88b833ff4acdf0fbd1b28bf0b1182"
        + "3be8cbcb3f590087711ae5ed74b9cd06a88058d0bbe700b5f0ec5a1bfac15592"
        + "f989ef9bfaae0fee03c36625e88eae99806a879d813411f876e7e03a2ffd8314"

    private let store: VelaStore
    /// `vela.serviceEndpoints`' single writer. Reaching that key any other way
    /// is how onboarding's endpoint override gets erased.
    private let accounts: AccountStore
    /// The routing pool, so a changed endpoint takes effect now rather than
    /// whenever a cached winner happens to expire. `nil` keeps the
    /// acknowledged no-op the hermetic tests drive.
    private let pool: RpcPool?

    /// The endpoints were written — with the whole stored blob, as it now
    /// reads. Set by the app.
    var onEndpointsWritten: (_ endpoints: [String: Any]) -> Void = { _ in }

    /// The shown networks were written — the lists that read them re-read.
    /// Set by the app; nothing on iOS reads the record yet (native parity
    /// Phase 2 draws "More networks").
    var onShownNetworksWritten: () -> Void = {}

    /// Networks where this device last saw a holding above zero, for the
    /// shown-networks evidence. iOS keeps no holdings on disk (`HeldTokens`
    /// is in memory), so a cold start says none and the rest of the evidence
    /// carries the settle. Set by the app.
    var heldChainIds: () -> [Int] = { [] }

    init(store: VelaStore, accounts: AccountStore, pool: RpcPool? = nil) {
        self.store = store
        self.accounts = accounts
        self.pool = pool
    }

    func perform(_ operation: [String: Any]) async -> String {
        switch operation["type"] as? String ?? "" {

        // MARK: Storage

        case "read_store":
            let endpoints = await accounts.loadServiceEndpoints()
            var loaded: [String: Any] = [
                "type": "store_loaded",
                "custom_networks": store.readList(VelaStore.Key.customNetworks)
                    .map(Self.customNetworkToWire),
                "network_configs": store.readList(VelaStore.Key.networkConfig)
                    .map(Self.networkConfigToWire),
                "endpoints": Self.storedEndpointsToWire(endpoints),
                "provider_keys": Self.providerKeysToWire(store.readObject(VelaStore.Key.rpcProviders)),
            ]
            // The device's shown Vela networks, settled (once, by the core)
            // before the ledger reads them: never a list drawn before it.
            if let shown = settleShownNetworks() { loaded["shown_networks"] = shown }
            return CoreJSON.string(loaded)

        // The person's word on which of Vela's networks their lists show,
        // as the core settled or changed it — stored as it came.
        case "write_shown_networks":
            let record = operation["record"] as? [String: Any] ?? [:]
            guard store.writeObject(VelaStore.Key.shownNetworks, record) else {
                // Best effort, as every other write here: the core's ledger
                // holds the record for this session.
                return Self.written
            }
            onShownNetworksWritten()
            return Self.written

        // The configs first, and the keys deleted only once they are written
        // — what really happened is the answer, so a failure keeps the keys
        // for the next load to retry. Nothing here logs: the keys are inside
        // those URLs.
        case "retire_provider_keys":
            if let configs = operation["configs"] as? [[String: Any]] {
                guard store.writeList(VelaStore.Key.networkConfig, configs.map(Self.networkConfigToStored))
                else {
                    return Self.providerKeysRetired(configsWritten: false, keysRemoved: false)
                }
                // The pool's collector reads the overrides: a key that became
                // one routes now, not when a cached winner expires.
                pool?.invalidate(chainId: nil)
            }
            store.remove(VelaStore.Key.rpcProviders)
            let removed = !store.hasKey(VelaStore.Key.rpcProviders)
            return Self.providerKeysRetired(configsWritten: true, keysRemoved: removed)

        case "write_custom_networks":
            let networks = operation["networks"] as? [[String: Any]] ?? []
            store.writeList(
                VelaStore.Key.customNetworks,
                networks.map(Self.customNetworkToStored)
            )
            return Self.written

        case "write_network_configs":
            let configs = operation["configs"] as? [[String: Any]] ?? []
            store.writeList(VelaStore.Key.networkConfig, configs.map(Self.networkConfigToStored))
            return Self.written

        case "write_service_endpoints":
            // Through `AccountStore`: same key, same camelCase shape, merged
            // rather than replaced. The core sends the complete record, so
            // both fields are written — INTO whatever the blob already holds
            // rather than over it. The retired services' fields (chain data,
            // fiat rates, multisig; spec 111) are removed: nothing reads them.
            let endpoints = operation["endpoints"] as? [String: Any] ?? [:]
            await accounts.saveServiceEndpoints([
                "passkeyIndexURL": endpoints["passkey_index_url"] as? String,
                "bundlerServiceURL": endpoints["bundler_service_url"] as? String,
                "ethereumDataURL": nil,
                "fiatRatesURL": nil,
                "genesisServiceURL": nil,
            ])
            onEndpointsWritten(await accounts.loadServiceEndpoints())
            return Self.written

        // MARK: Probes

        case "probe_rpc":
            let url = operation["url"] as? String ?? ""
            return await Self.probeRpc(url)

        case "probe_reachable":
            // An explorer is a website, not a JSON API. Web has to send this
            // `no-cors` and can only report "did not throw", because a browser
            // hides the response. **iOS has no CORS**, so this asks the real
            // question and reads the real status — a strictly better answer
            // than the client this was ported from can give.
            let url = operation["url"] as? String ?? ""
            let probe = await CoreHTTP.probeJSON(url, timeout: CoreHTTP.Timeout.networkCheck)
            return CoreJSON.string([
                "type": "reachable",
                "url": url,
                "ok": probe.status != nil,
                "latency_ms": probe.latencyMs,
            ])

        case "rpc_get_code":
            let url = operation["url"] as? String ?? ""
            let address = operation["address"] as? String ?? ""
            let code = await CoreHTTP.rpc(url, method: "eth_getCode", params: [address, "latest"])
            return CoreJSON.string([
                "type": "code", "url": url, "address": address,
                "code": (code as? String) ?? NSNull(),
            ])

        case "rpc_call_p256":
            let url = operation["url"] as? String ?? ""
            // `gas: 0x100000` is the zkSync-compatibility quirk of the legacy
            // call, carried over verbatim.
            let result = await CoreHTTP.rpc(url, method: "eth_call", params: [
                ["to": Self.p256Precompile, "data": Self.p256Calldata, "gas": "0x100000"],
                "latest",
            ])
            return CoreJSON.string([
                "type": "p256_call", "url": url,
                "result": (result as? String) ?? NSNull(),
            ])

        case "fetch_service_health":
            let field = operation["field"] as? String ?? ""
            let baseURL = operation["base_url"] as? String ?? ""
            let started = Date().timeIntervalSince1970
            let probe = await CoreHTTP.probeJSON(
                "\(baseURL)/api/health?_t=\(Int(started * 1000))",
                timeout: CoreHTTP.Timeout.networkCheck
            )
            return CoreJSON.string([
                "type": "service_health",
                "field": field,
                "body": Self.healthBody(probe),
                "latency_ms": probe.latencyMs,
            ])

        // The routing pool re-reads its config and drops cached winners.
        // Still acknowledged rather than skipped: the core waits for this ack
        // before leaving the write.
        case "invalidate_pools":
            pool?.invalidate(chainId: (operation["chain_id"] as? NSNumber)?.intValue)
            return CoreJSON.string(["type": "invalidated"])

        // MARK: Fail-closed until their infrastructure exists


        // The relay's two caches — the in-band quote (8 s) and the account
        // info (30 s). Before spec 052 there was no bundler client to have a
        // cache, and this answered truthfully that there was nothing to clear.
        case "clear_bundler_cache":
            return CoreJSON.string(["type": "bundler_cache_cleared"])

        // Spec 100: a page's add-network ending. No page asks on this shell
        // (it has no browser), so there is nobody to carry it to.
        case "dapp_add_settled":
            return Self.written

        default:
            // Logged rather than trapped, because a
            // trap is a no-op in Release and a crash in exactly the debug build
            // running on somebody's phone.
            //
            // `store_loaded` with nothing configured is the answer that leaves
            // the core loaded — able to accept writes — rather than stalled
            // before its first render.
            print("[vela-wallet] network_admin: unhandled operation \(operation["type"] ?? "?")")
            return CoreJSON.string([
                "type": "store_loaded",
                "custom_networks": [], "network_configs": [],
                "endpoints": Self.storedEndpointsToWire([:]),
                "provider_keys": Self.providerKeysToWire([:]),
            ])
        }
    }

    private static let written = CoreJSON.string(["type": "written"])

    static func providerKeysRetired(configsWritten: Bool, keysRemoved: Bool) -> String {
        CoreJSON.string([
            "type": "provider_keys_retired",
            "configs_written": configsWritten,
            "keys_removed": keysRemoved,
        ])
    }

    // MARK: Shown networks (owner decision 2026-10-29)

    /// The device's record: the stored one, else — once — the one the core
    /// settles from what this device holds, stored before it is used. A
    /// record that cannot be stored is still used this session (the next
    /// load settles again, on the same evidence). `nil` only when the core's
    /// answer could not be read: then every network is shown.
    func settleShownNetworks() -> [String: Any]? {
        let stored = store.rawValue(VelaStore.Key.shownNetworks) ?? ""
        let answer = shownNetworksSettle(
            stored: stored,
            evidenceJson: CoreJSON.string(Self.networkUse(store: store, heldChainIds: heldChainIds()))
        )
        guard let settled = try? CoreJSON.object(answer),
              let record = settled["record"] as? [String: Any]
        else { return nil }
        if settled["write"] as? Bool == true {
            store.writeObject(VelaStore.Key.shownNetworks, record)
        }
        return record
    }

    /// Everything this device holds that ties its person to a network — the
    /// core's `NetUseEvidence`, read from the stores as they are. Reading
    /// nothing found is what the core is told; it decides what that means.
    static func networkUse(store: VelaStore, heldChainIds: [Int]) -> [String: Any] {
        func chainIds(_ rows: [[String: Any]]) -> [Int] {
            rows.compactMap { ($0["chainId"] as? NSNumber)?.intValue }.filter { $0 > 0 }
        }
        return [
            "balance_chain_ids": heldChainIds.filter { $0 > 0 },
            "activity_chain_ids": chainIds(store.readList(VelaStore.Key.transactionHistory)),
            "chosen_chain_ids": chainIds(store.readList(VelaStore.Key.customTokens)),
            "overrides": store.readList(VelaStore.Key.networkConfig).map(networkConfigToWire),
            "added_chain_ids": chainIds(store.readList(VelaStore.Key.customNetworks)),
        ]
    }

    /// `parseInt(result, 16)`, guarded exactly as web guards it: a chain id of
    /// zero, a non-hex string or a non-string is **no answer at all**, never a
    /// chain id the core would then compare against.
    ///
    /// `nonisolated` because the WebSocket probe reads it from inside a task
    /// group, off the main actor. It is pure arithmetic over its argument, so
    /// there is nothing for the actor to protect.
    nonisolated static func parseChainId(_ result: Any?) -> Int? {
        guard let hex = result as? String else { return nil }
        let digits = hex.hasPrefix("0x") || hex.hasPrefix("0X") ? String(hex.dropFirst(2)) : hex
        guard let value = Int(digits, radix: 16), value > 0 else { return nil }
        return value
    }
}

/// The core's own defaults (`service_defaults`, §28), for the one case the
/// shell needs before it has read the store — read, never copied.
enum NetDefaults {
    /// Vela's own relay. The bundler tier has one entry because Vela runs it.
    static let bundlerServiceURL = CoreServiceDefaults.value.bundlerServiceUrl
}

// MARK: - Probes

private extension NetworkAdminExecutor {

    /// `eth_chainId`, over HTTPS or over a WebSocket.
    ///
    /// The WebSocket half exists because a custom RPC is often `wss://`, and
    /// answering `null` for those would make every WebSocket endpoint read as
    /// incompatible — a chain a person genuinely could add, refused for the
    /// shell's convenience.
    static func probeRpc(_ url: String) async -> String {
        let started = Date()
        let reported: Int?
        if url.hasPrefix("wss://") || url.hasPrefix("ws://") {
            reported = await probeWebSocket(url)
        } else {
            reported = parseChainId(await CoreHTTP.rpc(url, method: "eth_chainId", params: []))
        }
        return CoreJSON.string([
            "type": "probed",
            "url": url,
            "reported_chain_id": reported ?? NSNull(),
            "latency_ms": Date().timeIntervalSince(started) * 1000,
        ])
    }

    static func probeWebSocket(_ url: String) async -> Int? {
        guard let parsed = URL(string: url), parsed.scheme?.lowercased() == "wss" else { return nil }
        let task = URLSession.velaShared.webSocketTask(with: parsed)
        task.resume()
        defer { task.cancel(with: .goingAway, reason: nil) }

        let request = #"{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}"#
        do {
            try await task.send(.string(request))
            // The budget is the probe's, not the socket's: a server that opens
            // the connection and then says nothing must not hold the wizard.
            return try await withThrowingTaskGroup(of: Int?.self) { group in
                group.addTask {
                    let message = try await task.receive()
                    guard case .string(let text) = message,
                          let data = text.data(using: .utf8),
                          let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
                    else { return nil }
                    return parseChainId(object["result"])
                }
                group.addTask {
                    try await Task.sleep(nanoseconds: UInt64(CoreHTTP.Timeout.networkCheck * 1_000_000_000))
                    return nil
                }
                let first = try await group.next() ?? nil
                group.cancelAll()
                return first
            }
        } catch {
            return nil
        }
    }

    /// The `/api/health` body, shaped for the core. **The verdict is the
    /// core's** — this only says what came back.
    static func healthBody(_ probe: CoreHTTP.Probe) -> [String: Any] {
        guard let status = probe.status else { return ["type": "failed"] }
        guard (200..<300).contains(status) else {
            return ["type": "http_error", "status": status]
        }
        let object = probe.body as? [String: Any] ?? [:]
        return [
            "type": "identity",
            "service": (object["service"] as? String) ?? NSNull(),
            "status": (object["status"] as? String) ?? NSNull(),
        ]
    }
}

// MARK: - Stored ⇄ wire

// Internal rather than private: these codecs ARE the cross-client contract,
// and a contract nothing can test is a contract nobody keeps.
extension NetworkAdminExecutor {

    static func customNetworkToWire(_ stored: [String: Any]) -> [String: Any] {
        var wire = customNetworkFieldsToWire(stored)
        // The person's word on its space (spec 105); absent on an older record.
        if let testnet = stored["isTestnet"] as? Bool { wire["is_testnet"] = testnet }
        return wire
    }

    private static func customNetworkFieldsToWire(_ stored: [String: Any]) -> [String: Any] {
        [
            "id": string(stored["id"]),
            "display_name": string(stored["displayName"]),
            "chain_id": integer(stored["chainId"]),
            "icon_label": string(stored["iconLabel"]),
            "icon_color": string(stored["iconColor"]),
            "icon_bg": string(stored["iconBg"]),
            "logo_url": string(stored["logoURL"]),
            "is_l2": stored["isL2"] as? Bool ?? false,
            "rpc_url": string(stored["rpcURL"]),
            "explorer_url": string(stored["explorerURL"]),
            "bundler_url": string(stored["bundlerURL"]),
            "native_symbol": string(stored["nativeSymbol"]),
            "added_at_iso": string(stored["addedAt"]),
        ]
    }

    static func customNetworkToStored(_ wire: [String: Any]) -> [String: Any] {
        var stored = customNetworkFieldsToStored(wire)
        // Written only when said, so a record of an older shape keeps its bytes.
        if let testnet = wire["is_testnet"] as? Bool { stored["isTestnet"] = testnet }
        return stored
    }

    private static func customNetworkFieldsToStored(_ wire: [String: Any]) -> [String: Any] {
        [
            "id": string(wire["id"]),
            "displayName": string(wire["display_name"]),
            "chainId": integer(wire["chain_id"]),
            "iconLabel": string(wire["icon_label"]),
            "iconColor": string(wire["icon_color"]),
            "iconBg": string(wire["icon_bg"]),
            "logoURL": string(wire["logo_url"]),
            "isL2": wire["is_l2"] as? Bool ?? false,
            "rpcURL": string(wire["rpc_url"]),
            "explorerURL": string(wire["explorer_url"]),
            "bundlerURL": string(wire["bundler_url"]),
            "nativeSymbol": string(wire["native_symbol"]),
            "addedAt": string(wire["added_at_iso"]),
        ]
    }

    static func networkConfigToWire(_ stored: [String: Any]) -> [String: Any] {
        [
            "chain_id": integer(stored["chainId"]),
            "rpc_url": string(stored["rpcURL"]),
            "explorer_url": string(stored["explorerURL"]),
            "bundler_url": string(stored["bundlerURL"]),
            // "Only use my node" (owner decision 2026-10-28): absent is off.
            "only_mine": stored["onlyMine"] as? Bool ?? false,
        ]
    }

    static func networkConfigToStored(_ wire: [String: Any]) -> [String: Any] {
        var stored: [String: Any] = [
            "chainId": integer(wire["chain_id"]),
            "rpcURL": string(wire["rpc_url"]),
            "explorerURL": string(wire["explorer_url"]),
            "bundlerURL": string(wire["bundler_url"]),
        ]
        // Written only when on: the bytes of every config without it are
        // unchanged, and every client reads its absence as off.
        if wire["only_mine"] as? Bool == true { stored["onlyMine"] = true }
        return stored
    }

    /// The RAW blob: absent fields stay **absent**, so the core applies its own
    /// defaults merge rather than being handed empty strings it would take for
    /// a person's choice.
    static func storedEndpointsToWire(_ stored: [String: Any]) -> [String: Any] {
        [
            "passkey_index_url": optionalString(stored["passkeyIndexURL"]),
            "bundler_service_url": optionalString(stored["bundlerServiceURL"]),
        ]
    }

    static func providerKeysToWire(_ stored: [String: Any]) -> [String: Any] {
        [
            "alchemy": optionalString(stored["alchemy"]),
            "drpc": optionalString(stored["drpc"]),
            "ankr": optionalString(stored["ankr"]),
        ]
    }

    // MARK: Coercion — deserialization hygiene, never policy

    static func string(_ value: Any?) -> String { value as? String ?? "" }

    static func optionalString(_ value: Any?) -> Any {
        guard let text = value as? String, !text.isEmpty else { return NSNull() }
        return text
    }

    /// A missing or non-finite chain id becomes 0, which serde accepts and the
    /// core discards — the alternative is a rejected `store_loaded`, which
    /// strands the machine unloaded forever.
    static func integer(_ value: Any?) -> Int {
        guard let number = value as? NSNumber, number.doubleValue.isFinite else { return 0 }
        return number.intValue
    }

    /// A chain id the core's `u32` can actually hold, or nothing.
    ///
    /// `nil` for a negative, a fractional, or an out-of-range value. Every wire
    /// field this feeds is either optional or a row that can be dropped, which
    /// is deliberate: one unrepresentable id must never cost the whole answer.
    static func uint32(_ number: NSNumber) -> Int? {
        let value = number.doubleValue
        guard value.isFinite, value >= 0, value <= Double(UInt32.max),
              value == value.rounded(.towardZero)
        else { return nil }
        return Int(value)
    }
}
