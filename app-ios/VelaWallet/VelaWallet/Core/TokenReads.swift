//
//  TokenReads.swift
//  VelaWallet
//
//  Reading one address's holdings across every chain.
//
//  Ported from `app-web/vela-wallet/src/lib/services/wallet-api.ts` and
//  `token-reads.ts`. This is the service layer `FetchTokens { address, force,
//  pull }` delegates to: the operation **names no chain and no URL**, because
//  the core rules on what comes back rather than on how it was fetched.
//
//  ## Every read goes through the pool
//
//  FR-002. Not `CoreHTTP` directly — a ban is a fact about the network, and a
//  second caller with its own endpoint list is how the Expo client got a ban
//  map that disagreed with itself.
//
//  ## The balance is a HUMAN DECIMAL STRING
//
//  `balance_dashboard.rs:298`: "human decimal string (never a JSON number)".
//  Desktop's 031 wrote raw units and the defect hid for as long as prices were
//  `None` — the first real price would have multiplied a total by 10^18. The
//  conversion is `scaled(_:decimals:)` below and it is the only place it
//  happens.
//
//  ## Tempo is excluded from native balances, and not by a threshold
//
//  Tempo (4217) has no native coin — gas is a TIP-20 stablecoin — and its RPC
//  answers the same ~4.24e75 constant for **every** address. The guard is the
//  chain's declared gas model (the core's plan has no native slot for it),
//  never an invented "that number looks too big" rule: a threshold would also
//  reject a genuine whale.
//
//  ## Prices are Chainlink's, on Ethereum mainnet, and nothing else
//
//  Spec 111 B5. Each slot of the core's plan names the feed that prices it
//  (`price_feed`: the chain's coin by its symbol, a built-in stablecoin as
//  the token it is); the price is that feed's from the one mainnet batch
//  (`Prices`). A slot with no feed — a token somebody added, a coin Chainlink
//  does not price on Ethereum — is "couldn't be priced", never a guess.
//

import Foundation
import os
import VelaCore

enum TokenReads {

    /// One chain's answer. `failed` and `rateLimited` are carried separately
    /// because the core renders them differently: a failed chain is offered a
    /// fix, a throttled one is not (invariant ④).
    ///
    /// Nonisolated and `Sendable` (spec 092): a chain's answer crosses from the
    /// read to the round off the main actor. `@unchecked` for `tokens`, whose
    /// values are the decoded JSON scalars of one read — never shared, never
    /// mutated after it is built.
    nonisolated struct ChainResult: @unchecked Sendable {
        let chainId: Int
        let tokens: [[String: Any]]
        let failed: Bool
        let rateLimited: Bool
        /// Failed INSIDE the app: the read never left it — a pool that cannot
        /// send, a request this build could not write (PR 2 note 11). Always
        /// with `failed`. The core never says "can't reach" for it.
        var internalFault = false
    }

    /// One chain's read, given up on at the core's per-chain deadline
    /// (`balanceChainReadDeadlineMs`, spec 092). A connection held open — a
    /// real mode behind a blocking network — answers nothing, and before this
    /// the round waited on it for as long as the pool kept sweeping, so Home
    /// never settled. Past the deadline the chain is failed for this round
    /// (it joins the unreachable list like any other) and its late answer, if
    /// one ever comes, is dropped; the other chains' answers land regardless.
    nonisolated static func bounded(
        chainId: Int,
        deadlineMs: UInt32 = balanceChainReadDeadlineMs(),
        _ read: @escaping @Sendable () async -> ChainResult
    ) async -> ChainResult {
        // The deadline must not wait on the main actor (spec 092, CI #386):
        // the target is main-actor by default, and at launch — or on a loaded
        // runner — the main actor can be busy for many seconds. So the race is
        // run by two detached tasks, and the one-shot answer is guarded by a
        // lock rather than by actor isolation. No task group: a group would
        // wait for a read that never ends.
        let race = Race()
        return await withCheckedContinuation { continuation in
            race.start(
                work: Task.detached {
                    let result = await read()
                    race.finish(result, continuation)
                },
                timer: Task.detached {
                    try? await Task.sleep(nanoseconds: UInt64(deadlineMs) * 1_000_000)
                    guard !Task.isCancelled else { return }
                    race.finish(
                        ChainResult(chainId: chainId, tokens: [], failed: true, rateLimited: false),
                        continuation
                    )
                }
            )
        }
    }

    /// One answer for `bounded`, whichever side gets there first: the read's
    /// own (the timer is cancelled) or the deadline's (the read is cancelled,
    /// and its late answer, if one ever comes, is dropped).
    private nonisolated final class Race: Sendable {
        private struct State {
            var done = false
            var work: Task<Void, Never>?
            var timer: Task<Void, Never>?
        }
        private let state = OSAllocatedUnfairLock(initialState: State())

        func start(work: Task<Void, Never>, timer: Task<Void, Never>) {
            let finished = state.withLock { state -> Bool in
                state.work = work
                state.timer = timer
                return state.done
            }
            // A side that won before the handles were stored: stop the other.
            if finished {
                work.cancel()
                timer.cancel()
            }
        }

        func finish(_ result: ChainResult, _ continuation: CheckedContinuation<ChainResult, Never>) {
            let tasks = state.withLock { state -> (Task<Void, Never>?, Task<Void, Never>?)? in
                guard !state.done else { return nil }
                state.done = true
                return (state.work, state.timer)
            }
            guard let (work, timer) = tasks else { return }
            continuation.resume(returning: result)
            // Whichever lost: the read stops being waited on, the timer stops
            // sleeping. Cancelling the side that is finishing is a no-op.
            work?.cancel()
            timer?.cancel()
        }
    }

    /// Which balances one chain's read covers — the core's plan
    /// (`balanceReadPlan`, spec 082 RE9, 111 B4): the native coin unless the
    /// chain has none, the core's built-in stablecoins (decimals known), then
    /// the person's own tokens — each contract once, the person's metadata
    /// lent to a built-in entry. Each slot names the feed that prices it.
    static func plan(chainId: Int, custom: [CustomTokenRef]) -> [BalanceReadSlot] {
        let customJson = jsonText(custom.map {
            ["contract": $0.address, "symbol": $0.symbol, "name": $0.name, "decimals": $0.decimals] as [String: Any]
        })
        guard let plan = try? balanceReadPlan(
            chainId: UInt32(clamping: chainId), customJson: customJson
        ) else {
            // Refused input — the native coin alone, never an invented list.
            return ChainCatalog.meta(chainId)?.gasModel == .tempo ? [] : [
                BalanceReadSlot(kind: "native", contract: nil, symbol: "", name: "",
                                knownDecimals: nil, priceFeed: priceFeedAsset(chainId: UInt32(clamping: chainId), tokenAddress: nil)),
            ]
        }
        return plan
    }

    private static func jsonText(_ value: [[String: Any]]) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: value),
              let text = String(data: data, encoding: .utf8)
        else { return "[]" }
        return text
    }

    /// Read one address's holdings on one chain, slot by slot as the core's
    /// plan names them, each priced by the feed the plan names.
    ///
    /// Two round trips: `eth_getBalance`, and one `aggregate3` carrying each
    /// token slot's `balanceOf` (and `decimals()` where the plan does not know
    /// them). A chain that fails a BALANCE read is reported failed rather than
    /// contributing a partial figure the core would have to treat as complete.
    ///
    /// `chainlinkPrices` is the Ethereum-mainnet map (`Prices`, by feed
    /// asset), fetched once per refresh and passed in — twelve chains must
    /// not each re-read mainnet.
    static func read(
        address: String,
        chainId: Int,
        tokens: [CustomTokenRef],
        pool: RpcPool,
        chainlinkPrices: [String: Double] = [:]
    ) async -> ChainResult {
        // A read that cannot leave the app is not tried (PR 2 note 11): no
        // address to ask about, or a pool that cannot send this chain's calls
        // — Vela's own fault, said as that, never "can't reach" the network.
        guard RelayClient.isAddress(address), pool.unsendable(chainId: chainId) == nil else {
            return ChainResult(chainId: chainId, tokens: [], failed: true, rateLimited: false, internalFault: true)
        }

        var out: [[String: Any]] = []
        var failed = false
        var rateLimited = false
        var internalFault = false

        let meta = ChainCatalog.meta(chainId)
        let slots = plan(chainId: chainId, custom: tokens)
        let nativeSlot = slots.first { $0.kind == "native" }
        let hasNativeCoin = nativeSlot != nil
        let tokenSlots = slots.filter { $0.kind != "native" && !($0.contract ?? "").isEmpty }

        // 1. The native coin's balance — unless the chain has none.
        var nativeBalance: String?
        if hasNativeCoin {
            switch await pool.call(
                chainId: chainId, method: "eth_getBalance", params: [address, "latest"]
            ) {
            case .ok(let value):
                if let hex = value as? String { nativeBalance = scaled(hex: hex, decimals: ChainCatalog.coinDecimals) }
            case .failed(let throttled):
                failed = true
                rateLimited = throttled
            case .rangeCap:
                // Meaningless for a balance read; treated as a failure rather
                // than silently dropped.
                failed = true
            case .rpcError:
                // The endpoint answered and the answer was "no". The balance is
                // therefore UNKNOWN, and an unknown balance is a failed chain —
                // the alternative is a total that quietly omits a coin somebody
                // owns. Before spec 052 this arrived as `.ok(nil)` and the
                // chain reported success with nothing in it.
                failed = true
            }
        }

        // A balance the chain did not answer is the chain's, whatever else
        // failed beside it.
        let nativeFailed = failed

        // 2. The token slots' balances, in one batch.
        let batch = await batch(address: address, chainId: chainId, slots: tokenSlots, pool: pool)

        if batch.failed && !tokenSlots.isEmpty {
            failed = true
            rateLimited = rateLimited || batch.rateLimited
            internalFault = batch.internalFault
        }

        let nativeSymbol = meta?.nativeSymbol ?? ""
        let nativePrice = nativeSlot?.priceFeed.flatMap { chainlinkPrices[$0] }
        if let nativeBalance {
            out.append([
                "chain_id": chainId,
                "symbol": nativeSymbol,
                "name": meta?.displayName ?? "",
                "balance": nativeBalance,
                "decimals": 18,
                "token_address": NSNull(),
                "price_usd": nativePrice.map { $0 as Any } ?? NSNull(),
                "spam": false,
            ])
        }
        for read in batch.tokens {
            var row = read.row
            // A built-in stablecoin is priced by its own feed (USDC / USD, …);
            // a token somebody added has none, and `nil` is the drawn
            // "couldn't be priced" row — never a guessed $1.
            row["price_usd"] = read.slot.priceFeed.flatMap { chainlinkPrices[$0] }.map { $0 as Any } ?? NSNull()
            out.append(row)
        }

        return ChainResult(
            chainId: chainId, tokens: out, failed: failed, rateLimited: rateLimited,
            internalFault: internalFault && !nativeFailed
        )
    }

    /// What one chain's batch came back with.
    private struct Batch {
        var tokens: [(slot: BalanceReadSlot, row: [String: Any])] = []
        var failed = false
        var rateLimited = false
        /// The batch could not be written, so nothing was sent.
        var internalFault = false
    }

    /// `aggregate3` of one `balanceOf` per slot — plus its `decimals()` where
    /// the plan does not know them.
    ///
    /// `allowFailure` is `true` on every call: a token that reverts — a proxy
    /// mid-upgrade, a contract that is not really an ERC-20 — must not cost the
    /// others their answer. A reverted entry keeps its slot, which is what lets
    /// results be matched to calls by index, recorded as the calls are built.
    private static func batch(
        address: String,
        chainId: Int,
        slots: [BalanceReadSlot],
        pool: RpcPool
    ) async -> Batch {
        var calls: [Multicall3Call] = []
        var positions: [(slot: BalanceReadSlot, balance: Int, decimals: Int?)] = []
        if !slots.isEmpty {
            guard let owner = try? erc20EncodeBalanceOf(ownerHex: address),
                  let decimalsCall = Multicall.selector("decimals()")
            else { return Batch(failed: true, internalFault: true) }
            for slot in slots {
                guard let contract = slot.contract else { continue }
                let balanceIndex = calls.count
                calls.append(Multicall.call(contract, owner))
                var decimalsIndex: Int?
                if slot.knownDecimals == nil {
                    decimalsIndex = calls.count
                    calls.append(Multicall.call(contract, decimalsCall))
                }
                positions.append((slot, balanceIndex, decimalsIndex))
            }
        }
        guard !calls.isEmpty else { return Batch() }

        let outcome = await Multicall.aggregate3(chainId: chainId, calls: calls, pool: pool)
        guard case .ok(let results) = outcome, results.count == calls.count else {
            // The chain answered with nothing this build can read. Failed, not
            // empty: "no tokens" is a claim, and this is not evidence for it.
            var refused = Batch(failed: true)
            if case .failed(let throttled) = outcome { refused.rateLimited = throttled }
            return refused
        }

        var out = Batch()
        for position in positions {
            let balanceResult = results[position.balance]
            guard balanceResult.success else { continue }
            let decimals: Int
            if let known = position.slot.knownDecimals {
                decimals = Int(known)
            } else if let index = position.decimals, results[index].success,
                      let read = scaled(bytes: results[index].returnData, decimals: 0).flatMap(Int.init),
                      (0...36).contains(read) {
                decimals = read
            } else {
                // Decimals nobody could read: no figure rather than a guess.
                continue
            }
            guard let balance = scaled(bytes: balanceResult.returnData, decimals: decimals),
                  let contract = position.slot.contract
            else { continue }
            // A built-in stablecoin held at zero is not a holding; a custom token keeps its row (the person added it).
            if position.slot.kind != "custom", balance == "0" { continue }
            out.tokens.append((position.slot, [
                "chain_id": chainId,
                "symbol": position.slot.symbol,
                "name": position.slot.name.isEmpty ? position.slot.symbol : position.slot.name,
                "balance": balance,
                "decimals": decimals,
                "token_address": contract,
                "price_usd": NSNull(),
                "spam": false,
            ]))
        }
        return out
    }

    // MARK: - Raw units → human decimal

    /// `0xa8867319d2da000`, 18 → `"0.75897"`.
    ///
    /// Done in **decimal string arithmetic**, not `Double`: a `Double` carries
    /// 15–16 significant digits and a token balance routinely needs more, so
    /// converting through one silently rounds somebody's money.
    static func scaled(hex: String, decimals: Int) -> String? {
        let digits = hex.hasPrefix("0x") || hex.hasPrefix("0X")
            ? String(hex.dropFirst(2)) : hex
        guard !digits.isEmpty else { return nil }
        var value = "0"
        for character in digits {
            guard let nibble = character.hexDigitValue else { return nil }
            value = addDecimal(multiplyDecimal(value, by: 16), String(nibble))
        }
        return placeDecimalPoint(value, decimals: decimals)
    }

    static func scaled(bytes: Data, decimals: Int) -> String? {
        guard !bytes.isEmpty else { return nil }
        return scaled(hex: bytes.hexString, decimals: decimals)
    }

    /// The same conversion from a **decimal** raw amount — the shape
    /// `token_trust` publishes a discovered transfer's value in.
    ///
    /// Still string arithmetic, and for the same reason: a receipt of
    /// 1,234,567.891234567890123456 tokens has more significant digits than a
    /// `Double` can hold, and rounding somebody's incoming payment on the way
    /// into the store would make the wallet disagree with the chain forever.
    static func scaled(decimal digits: String, decimals: Int) -> String? {
        let trimmed = digits.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty, trimmed.allSatisfy(\.isNumber) else { return nil }
        return placeDecimalPoint(trimmed, decimals: decimals)
    }

    /// Insert the point and trim, without ever becoming a number.
    static func placeDecimalPoint(_ digits: String, decimals: Int) -> String {
        guard decimals > 0 else { return digits }
        let padded = String(repeating: "0", count: max(0, decimals + 1 - digits.count)) + digits
        let split = padded.index(padded.endIndex, offsetBy: -decimals)
        let whole = String(padded[..<split])
        var fraction = String(padded[split...])
        while fraction.hasSuffix("0") { fraction.removeLast() }
        return fraction.isEmpty ? whole : "\(whole).\(fraction)"
    }

    private static func multiplyDecimal(_ value: String, by factor: Int) -> String {
        var carry = 0
        var out = ""
        for character in value.reversed() {
            let product = (character.wholeNumberValue ?? 0) * factor + carry
            out.append(Character(String(product % 10)))
            carry = product / 10
        }
        while carry > 0 {
            out.append(Character(String(carry % 10)))
            carry /= 10
        }
        let result = String(out.reversed()).drop { $0 == "0" }
        return result.isEmpty ? "0" : String(result)
    }

    static func addDecimal(_ value: String, _ other: String) -> String {
        var carry = 0
        var out = ""
        let a = Array(value.reversed()), b = Array(other.reversed())
        for index in 0..<max(a.count, b.count) {
            let sum = (index < a.count ? a[index].wholeNumberValue ?? 0 : 0)
                + (index < b.count ? b[index].wholeNumberValue ?? 0 : 0) + carry
            out.append(Character(String(sum % 10)))
            carry = sum / 10
        }
        if carry > 0 { out.append(Character(String(carry))) }
        let result = String(out.reversed()).drop { $0 == "0" }
        return result.isEmpty ? "0" : String(result)
    }
}

/// One ERC-20 the wallet knows about, as the balance reader needs it.
struct CustomTokenRef {
    let address: String
    let symbol: String
    let name: String
    let decimals: Int
    let chainId: Int
}

// MARK: - Hex

extension Data {
    /// Lowercase, no `0x`. uniffi maps Rust's `Vec<u8>` to `Data`, so this is
    /// the type every bridge byte string arrives as.
    var hexString: String { map { String(format: "%02x", $0) }.joined() }

    init?(hexString: String) {
        let digits = hexString.hasPrefix("0x") || hexString.hasPrefix("0X")
            ? String(hexString.dropFirst(2)) : hexString
        guard digits.count % 2 == 0 else { return nil }
        var bytes = [UInt8]()
        bytes.reserveCapacity(digits.count / 2)
        var index = digits.startIndex
        while index < digits.endIndex {
            let next = digits.index(index, offsetBy: 2)
            guard let byte = UInt8(digits[index..<next], radix: 16) else { return nil }
            bytes.append(byte)
            index = next
        }
        self = Data(bytes)
    }
}
