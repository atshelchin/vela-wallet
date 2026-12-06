package app.getvela.wallet.feature.wallet.core

import app.getvela.wallet.core.data.KeyValueStore
import app.getvela.wallet.core.diagnostics.VelaLog
import app.getvela.wallet.feature.settings.core.NetNetworkRow
import app.getvela.wallet.feature.settings.core.NetView
import java.math.BigDecimal
import java.math.BigInteger
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import uniffi.vela_core_uniffi.BalanceReadSlot
import uniffi.vela_core_uniffi.balanceReadPlan
import uniffi.vela_core_uniffi.balanceChainReadDeadlineMs

/**
 * The only place the `balance_dashboard` core touches the outside world.
 *
 * Every judgement about money stays in `balance_dashboard.rs`: what the total
 * means, when a figure is stale, what "partial" is, which notice to show,
 * whether a holding can be counted at all. This class reads chains and reports
 * what it read.
 *
 * **One request per chain.** The native balance and every token balance the
 * core's read plan names ride in a single `aggregate3`. Twelve chains cost
 * twelve requests, not a hundred and twenty, and the home screen is as slow as
 * the slowest chain rather than the sum of them.
 *
 * **Where the prices come from.** Chainlink's feeds on Ethereum mainnet, and
 * only those (spec 111 B5): the read plan names the feed that prices each
 * slot (`price_feed`), [ChainlinkPrices] reads the core's feed table once per
 * round, and the core judges every round. A slot with no feed — a token the
 * person added, a coin with no live feed — is shown unpriced, never guessed.
 */
class BalanceExecutor(
    private val pool: RpcPool,
    private val networks: StateFlow<NetView>,
    private val store: KeyValueStore,
    /**
     * Chainlink's mainnet feeds, by feed asset → USD ([ChainlinkPrices.coinPrices]):
     * only fresh rounds. None by default — every holding unpriced.
     */
    private val prices: suspend () -> Map<String, Double> = { emptyMap() },
    private val now: () -> Double = { System.currentTimeMillis().toDouble() },
    /**
     * How long one chain's read may take before the round gives up on it —
     * the core's `CHAIN_READ_DEADLINE_MS` (spec 092), never a number of this
     * file's own. A test passes a short one.
     */
    private val chainDeadlineMs: Long = balanceChainReadDeadlineMs().toLong(),
    /**
     * The testnet space is in front (spec 105). The saved totals are the
     * mainnet space's: a testnet's coins have no value to remember, and must
     * never stand in for a real total — nor a real one for theirs.
     */
    private val testnet: () -> Boolean = { false },
) {

    /**
     * Where a chain's holdings go the moment they land, rather than when the
     * slowest chain finishes. The core folds them in; the screen fills in.
     *
     * Settable rather than a constructor argument because the cycle is real:
     * this executor emits events that the machine consumes, and the machine
     * cannot exist until its executor does. Assigned once, by the controller,
     * immediately after both halves are built.
     */
    var stream: (BalanceEvent) -> Unit = {}

    suspend fun perform(operation: BalanceOperation): BalanceShellResult = when (operation) {

        is BalanceOperation.FetchTokens -> fetchTokens(operation)

        // The switcher's rows: no streaming, no force. Same read, quieter.
        is BalanceOperation.FetchAccountAssets -> BalanceShellResult.AccountAssetsFetched(
            address = operation.address,
            tokens = runCatching { holdings(operation.address).tokens }.getOrNull(),
        )

        is BalanceOperation.ReadBalanceCache -> BalanceShellResult.CachedTotalLoaded(
            address = operation.address,
            usd = if (testnet()) null else readCache()[operation.address.lowercase()],
        )

        is BalanceOperation.ReadBalanceCacheMany -> {
            val cache = if (testnet()) emptyMap() else readCache()
            BalanceShellResult.CachedBalancesLoaded(
                balances = operation.addresses.mapNotNull { address ->
                    cache[address.lowercase()]?.let { BalanceCacheEntry(address, it) }
                },
            )
        }

        is BalanceOperation.WriteBalanceCache -> {
            if (!testnet()) writeCache(operation.address, operation.usd)
            BalanceShellResult.BalanceCacheWritten
        }

        is BalanceOperation.StartRetryTimer -> {
            delay(operation.ms.toLong())
            BalanceShellResult.RetryElapsed(timer_id = operation.timer_id)
        }

        is BalanceOperation.WritePrivacy -> {
            store.write(KeyValueStore.Keys.BALANCE_HIDDEN, operation.hidden.toString())
            BalanceShellResult.PrivacyWritten
        }
    }

    /** What to answer when the shell itself threw. Exhaustive by construction. */
    fun neutralAnswer(operation: BalanceOperation): BalanceShellResult = when (operation) {
        // NOT "settled with nothing": the core keeps the last-known tokens and
        // total on an error, so a person watching the screen loses a skeleton
        // rather than their balances.
        //
        // It threw inside this shell (PR 2 note 11): the fetch never got as far
        // as a chain to blame — Vela's own fault, never "can't reach".
        is BalanceOperation.FetchTokens ->
            BalanceShellResult.FetchErrored(operation.address, operation.pull, internal = true)
        is BalanceOperation.FetchAccountAssets ->
            BalanceShellResult.AccountAssetsFetched(operation.address, null)
        is BalanceOperation.ReadBalanceCache ->
            BalanceShellResult.CachedTotalLoaded(operation.address, null)
        is BalanceOperation.ReadBalanceCacheMany ->
            BalanceShellResult.CachedBalancesLoaded(emptyList())
        is BalanceOperation.WriteBalanceCache -> BalanceShellResult.BalanceCacheWritten
        is BalanceOperation.StartRetryTimer ->
            BalanceShellResult.RetryElapsed(operation.timer_id)
        is BalanceOperation.WritePrivacy -> BalanceShellResult.PrivacyWritten
    }

    /** The privacy choice this device remembers, for the machine's hydrate event. */
    suspend fun storedPrivacy(): Boolean =
        store.read(KeyValueStore.Keys.BALANCE_HIDDEN)?.toBooleanStrictOrNull() ?: false

    // -- reading chains ------------------------------------------------------

    private suspend fun fetchTokens(
        operation: BalanceOperation.FetchTokens,
    ): BalanceShellResult {
        val holdings = holdings(operation.address, streamGeneration = operation.generation)
        // Every other machine in this app logs what it did; this one did not,
        // and the first device run could not tell a genuinely empty wallet from
        // twelve failed reads — both render as a total of zero from outside.
        VelaLog.event(
            "balance.fetch",
            "settled",
            "chains" to networks.value.networks.size,
            "held" to holdings.tokens.size,
            "failed" to holdings.failed.size,
            "internal" to holdings.internal.size,
            "rateLimited" to pool.view.value.rate_limited_chains.size,
        )
        return BalanceShellResult.FetchSettled(
            address = operation.address,
            pull = operation.pull,
            tokens = holdings.tokens,
            failed_chain_ids = holdings.failed,
            // The pool's own verdict, not a guess: a busy chain and a broken
            // one look identical from here without it.
            rate_limited_chain_ids = pool.view.value.rate_limited_chains,
            read_chain_ids = holdings.read,
            internal_chain_ids = holdings.internal,
            // The token list is built in (spec 111 B4): never "could not load".
            registry_chain_ids = emptyList(),
            // The pool's verdicts again (the web's `getOwnNodeUnreachedChains`
            // / `getFallbackChains`): a failed chain whose own node is the one
            // that did not answer — its standing, by the core's one rule
            // (`rpc_node_standing`) — and the chains read through a fallback.
            own_node_chain_ids = pool.view.value.let { view ->
                holdings.failed.filter { view.standing(it) == NodeStanding.OwnNodeUnreached }
            },
            fallback_chain_ids = pool.view.value.fallback_chains,
            now_ms = now(),
        )
    }

    private class Holdings(
        val tokens: List<BalanceToken>,
        val failed: List<Int>,
        /** Every chain asked (spec 092): answered empty is not "not read yet". */
        val read: List<Int> = emptyList(),
        /** The failed chains whose read never left the app (PR 2 note 11) — a subset of [failed]. */
        val internal: List<Int> = emptyList(),
    )

    /**
     * One chain's answer.
     *
     * `answered` is deliberately separate from whether a token came out: a
     * chain holding nothing answers perfectly well and produces no token. The
     * first version of this file conflated the two, so an empty chain was
     * reported as a FAILED chain — which puts a "this network is down" banner
     * in front of somebody whose only crime is having no funds there. Caught by
     * `aChainThatDidNotAnswerIsReportedAsFailedNotAsZero`.
     */
    private class ChainAnswer(
        val chainId: Int,
        val answered: Boolean,
        val tokens: List<BalanceToken>,
        /**
         * The read threw inside this shell before anything was sent (PR 2
         * note 11): not answered, and not the network's doing either.
         */
        val internal: Boolean = false,
    )

    private class Slot(
        val symbol: String,
        val name: String,
        val contract: String?,
        val knownDecimals: Int?,
        val balanceIndex: Int,
        val decimalsIndex: Int?,
        /** The Chainlink feed that prices it (the read plan's `price_feed`); `null`: unpriced. */
        val priceFeed: String? = null,
    )

    /** A slot's decimals: saved, or read in the batch; `null` when the read failed. */
    private fun decimalsOf(slot: Slot, results: List<Abi.CallResult>): Int? =
        slot.knownDecimals
            ?: slot.decimalsIndex
                ?.let { results.getOrNull(it) }
                ?.takeIf { it.success }
                ?.let { Abi.decodeUint8(it.data) }

    /**
     * The core's read plan for one chain. A plan the core refuses (it never
     * should: the inputs are the registry's and the person's own) falls back
     * to the native coin alone and says so — never a guessed list.
     */
    private fun readPlan(
        chainId: Int,
        customs: List<CustomToken>,
    ): List<BalanceReadSlot> {
        val customJson = JSONArray().apply {
            customs.forEach {
                put(JSONObject().put("contract", it.contract).put("symbol", it.symbol).put("name", it.name).put("decimals", it.decimals.coerceIn(0, 255)))
            }
        }.toString()
        return runCatching { balanceReadPlan(chainId.toUInt(), customJson) }
            .onFailure { VelaLog.failure("balance.plan", "the core refused the read plan", it) }
            .getOrElse { listOf(BalanceReadSlot(kind = "native", contract = null, symbol = "", name = "", knownDecimals = null, priceFeed = null)) }
    }

    /**
     * Every chain at once.
     *
     * Chains are independent and slow; asking them one at a time would make the
     * home screen as slow as the sum of every endpoint rather than the slowest
     * one. The pool serialises nothing — it routes each call on its own.
     *
     * The mainnet Chainlink batch is read once up front, not per chain: it is
     * the same feeds whoever is asking.
     */
    private suspend fun holdings(
        address: String,
        /** Streams each chain as it lands, labelled with THIS fetch's generation (D3); null: no stream. */
        streamGeneration: Long? = null,
    ): Holdings = coroutineScope {
        // Every network, Tempo included (PR 2 polish): a chain with no native
        // coin — its gas is a TIP-20 stablecoin, and its RPC answers the SAME
        // constant for every address to `eth_getBalance` while calling it
        // `USD`, ~4×10^57 dollars if a peg priced it — is read by the core's
        // plan, which has NO native slot for it (`balanceReadPlan`), so its
        // stablecoins are counted and that constant is never asked for (nor by
        // the native-only fallback, [readChain]). It used to be skipped whole,
        // and its holdings never reached the home.
        val rows = networks.value.networks

        val feedUsd = runCatching { prices() }.getOrDefault(emptyMap())

        val results = rows.map { row ->
            async {
                // Spec 092: a chain whose connection is held open answers
                // nothing, and the round used to wait on it for as long as the
                // pool kept sweeping — Home never settled. Past the core's
                // deadline it is a chain that did not answer this round (it
                // joins the unreachable list), and the others land regardless.
                val answer = withTimeoutOrNull(chainDeadlineMs) {
                    // A read that threw HERE never reached the chain (PR 2
                    // note 11): the chain is not "unreachable" — Vela failed
                    // before it asked. Said as that, never "Can't reach …".
                    try {
                        readChain(address, row.chain_id.toInt(), row, feedUsd)
                    } catch (cancelled: kotlinx.coroutines.CancellationException) {
                        throw cancelled
                    } catch (fault: Throwable) {
                        VelaLog.failure("balance.read", "the read failed inside the app", fault)
                        ChainAnswer(row.chain_id.toInt(), answered = false, tokens = emptyList(), internal = true)
                    }
                } ?: ChainAnswer(row.chain_id.toInt(), answered = false, tokens = emptyList())
                if (streamGeneration != null && answer.tokens.isNotEmpty()) {
                    stream(BalanceEvent.ChainAssetsArrived(address, streamGeneration, answer.tokens))
                }
                answer
            }
        }.awaitAll()

        Holdings(
            tokens = results.flatMap { it.tokens },
            failed = results.filterNot { it.answered }.map { it.chainId },
            read = results.map { it.chainId },
            internal = results.filter { it.internal }.map { it.chainId },
        )
    }

    /**
     * One chain, one round trip.
     *
     * The batch carries the native balance and each token's balance (and its
     * `decimals()` where the plan does not know them). Positions are recorded
     * as the calls are appended, because a result is matched to its call by
     * index and nothing else.
     */
    private suspend fun readChain(
        address: String,
        chainId: Int,
        row: NetNetworkRow,
        feedUsd: Map<String, Double>,
    ): ChainAnswer {
        val nativeSymbol = row.native_symbol
        val nativeName = row.display_name

        val calls = ArrayList<Abi.Call>()
        val slots = ArrayList<Slot>()

        // Which balances this read covers is the core's (`balanceReadPlan`,
        // spec 082 RE9, spec 111 B4): the native coin, the chain's built-in
        // stablecoins, then the person's own tokens — each contract once, the
        // person's metadata lent to a built-in entry — each with the feed
        // that prices it. This file only turns each slot into its calls. A
        // chain with no native coin of its own (Tempo) gets no native slot.
        val plan = readPlan(chainId, customTokens(chainId))
        val readsNative = plan.any { it.kind == "native" }
        plan.forEach { slot ->
            val contract = slot.contract
            when (slot.kind) {
                "native" -> {
                    slots.add(Slot(nativeSymbol, nativeName, null, NATIVE_DECIMALS, balanceIndex = calls.size, decimalsIndex = null, priceFeed = slot.priceFeed))
                    calls.add(Abi.Call(Abi.MULTICALL3, Abi.encodeGetEthBalance(address)))
                }
                "stable", "custom" -> {
                    if (contract.isNullOrBlank()) return@forEach
                    val known = slot.knownDecimals?.toInt()
                    val balanceIndex = calls.size
                    calls.add(Abi.Call(contract, Abi.encodeBalanceOf(address)))
                    // Known decimals (the registry's, or the person saved them) cost no read.
                    val decimalsIndex = if (known == null) calls.size.also { calls.add(Abi.Call(contract, Abi.encodeDecimals())) } else null
                    slots.add(
                        Slot(
                            symbol = slot.symbol,
                            name = slot.name,
                            contract = contract,
                            knownDecimals = known,
                            balanceIndex = balanceIndex,
                            decimalsIndex = decimalsIndex,
                            priceFeed = slot.priceFeed,
                        ),
                    )
                }
                else -> VelaLog.event("balance.plan", "a slot this app cannot read", "kind" to slot.kind, "chain" to chainId)
            }
        }

        // The batch failed: the native coin the plain way — only where the plan
        // reads one. A chain with none is not asked `eth_getBalance` (its
        // answer is a constant, not a balance): it did not answer this round.
        val results = batch(chainId, calls)
            ?: return if (readsNative) {
                val nativeFeed = slots.firstOrNull { it.contract == null }?.priceFeed
                nativeOnlyFallback(address, chainId, nativeSymbol, nativeName, NATIVE_DECIMALS, nativeFeed?.let { feedUsd[it] })
            } else {
                ChainAnswer(chainId, answered = false, tokens = emptyList())
            }

        val tokens = slots.mapNotNull { slot ->
            val balanceResult = results.getOrNull(slot.balanceIndex)?.takeIf { it.success }
                ?: return@mapNotNull null
            val raw = Abi.decodeUint256(balanceResult.data)
            if (raw.signum() == 0) return@mapNotNull null

            val decimals = decimalsOf(slot, results) ?: DEFAULT_DECIMALS

            BalanceToken(
                chain_id = chainId,
                symbol = slot.symbol,
                name = slot.name,
                balance = humanDecimal(raw, decimals),
                decimals = decimals,
                token_address = slot.contract,
                // The slot's own feed, judged fresh by the core — or nothing:
                // an unpriced holding is shown and not counted, never pegged
                // or quoted (spec 111 B5).
                price_usd = slot.priceFeed?.let { feedUsd[it] },
                spam = false,
            )
        }

        return ChainAnswer(chainId, answered = true, tokens = tokens)
    }

    /** One custom token as this device recorded it. */
    private class CustomToken(
        val contract: String,
        val symbol: String,
        val name: String,
        val decimals: Int,
    )

    /**
     * The ERC-20s this person added or accepted, for one chain.
     *
     * The SAME key `token_trust` writes through, so a token admitted by a
     * confirmed receipt appears in the balances rather than waiting for
     * somebody to add it again by hand.
     */
    private suspend fun customTokens(chainId: Int): List<CustomToken> {
        val raw = store.read(KeyValueStore.Keys.CUSTOM_TOKENS) ?: return emptyList()
        val array = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()
        return (0 until array.length()).mapNotNull { index ->
            val row = array.optJSONObject(index) ?: return@mapNotNull null
            if (row.optInt("chainId") != chainId) return@mapNotNull null
            val contract = row.optString("contractAddress").ifBlank { return@mapNotNull null }
            CustomToken(
                contract = contract,
                symbol = row.optString("symbol").ifBlank { return@mapNotNull null },
                name = row.optString("name").ifBlank { row.optString("symbol") },
                decimals = row.optInt("decimals", DEFAULT_DECIMALS),
            )
        }
    }

    /** The batch itself. `null` means this chain did not answer at all. */
    private suspend fun batch(chainId: Int, calls: List<Abi.Call>): List<Abi.CallResult>? {
        if (calls.isEmpty()) return emptyList()
        val request = JSONObject()
            .put("to", Abi.MULTICALL3)
            .put("data", Abi.encodeAggregate3(calls))
        val answer = pool.call(chainId, "eth_call", listOf(request, "latest"))
        if (answer !is RpcResult.Body) return null
        val hex = answer.json.optString("result").takeIf { it.startsWith("0x") } ?: return null
        return Abi.decodeAggregate3(hex).takeIf { it.isNotEmpty() }
    }

    /**
     * When the batch fails, ask for the native balance the plain way.
     *
     * Multicall3 is deployed at the same address on every chain this wallet
     * ships with, but "every chain" includes ones a person added themselves,
     * and a chain without it would otherwise lose a balance that a single
     * `eth_getBalance` can still read. Losing a real holding because a
     * convenience contract is missing is a worse failure than making one extra
     * request.
     */
    private suspend fun nativeOnlyFallback(
        address: String,
        chainId: Int,
        symbol: String,
        name: String,
        decimals: Int,
        /** The native coin's fresh feed price, read apart from this chain; `null`: unpriced. */
        priceUsd: Double?,
    ): ChainAnswer {
        val answer = pool.call(chainId, "eth_getBalance", listOf(address, "latest"))
        if (answer !is RpcResult.Body) return ChainAnswer(chainId, answered = false, emptyList())

        val hex = answer.json.optString("result").takeIf { it.startsWith("0x") }
            ?: return ChainAnswer(chainId, answered = true, emptyList())
        val raw = runCatching { BigInteger(hex.removePrefix("0x").ifEmpty { "0" }, 16) }.getOrNull()
            ?: return ChainAnswer(chainId, answered = true, emptyList())
        if (raw.signum() == 0) return ChainAnswer(chainId, answered = true, emptyList())

        return ChainAnswer(
            chainId,
            answered = true,
            tokens = listOf(
                BalanceToken(
                    chain_id = chainId,
                    symbol = symbol,
                    name = name,
                    balance = humanDecimal(raw, decimals),
                    decimals = decimals,
                    token_address = null,
                    // The feed is read on Ethereum, not on this chain, so a
                    // failed batch here does not cost the price.
                    price_usd = priceUsd,
                    spam = false,
                ),
            ),
        )
    }

    /**
     * A balance as the core wants it: a **human decimal string**.
     *
     * Not raw units. The core parses this straight into a float and multiplies
     * it by a price, so `"1500000000000000000"` where `"1.5"` belongs is a
     * total 10^18 times too large — and that was invisible until this phase
     * gave prices a source.
     */
    private fun humanDecimal(raw: BigInteger, decimals: Int): String =
        BigDecimal(raw).movePointLeft(decimals).stripTrailingZeros().toPlainString()

    // -- the caches ----------------------------------------------------------

    /** `vela.balanceCache`: `address → {usd, at}`, the Expo bytes. */
    private suspend fun readCache(): Map<String, Double> {
        val raw = store.read(KeyValueStore.Keys.BALANCE_CACHE) ?: return emptyMap()
        val record = runCatching { JSONObject(raw) }.getOrNull() ?: return emptyMap()
        return record.keys().asSequence().mapNotNull { address ->
            val entry = record.optJSONObject(address) ?: return@mapNotNull null
            val usd = entry.optDouble("usd", Double.NaN)
            if (usd.isNaN()) null else address.lowercase() to usd
        }.toMap()
    }

    private suspend fun writeCache(address: String, usd: Double) {
        val raw = store.read(KeyValueStore.Keys.BALANCE_CACHE)
        val record = raw?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()
        record.put(
            address.lowercase(),
            JSONObject().put("usd", usd).put("at", now().toLong()),
        )
        store.write(KeyValueStore.Keys.BALANCE_CACHE, record.toString())
    }

    private companion object {
        /**
         * What a chain's native coin is denominated in. Every EVM chain this
         * wallet ships with uses 18 (and a network a person or a page adds is
         * recorded with 18, `network_admin`); the one that has no native coin
         * at all gets no native slot from the core's plan.
         */
        const val NATIVE_DECIMALS = 18

        /** What an ERC-20 is assumed to use when its own `decimals()` failed. */
        const val DEFAULT_DECIMALS = 18
    }
}
