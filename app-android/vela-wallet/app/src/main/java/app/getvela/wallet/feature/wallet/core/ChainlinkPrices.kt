package app.getvela.wallet.feature.wallet.core

import app.getvela.wallet.core.diagnostics.VelaLog
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONObject
import uniffi.vela_core_uniffi.displayRateFromRoundData
import uniffi.vela_core_uniffi.priceFeedsJson
import uniffi.vela_core_uniffi.priceFromRoundData

/**
 * Every price this app shows and every display currency's rate: Chainlink's
 * `AggregatorV3` feeds on Ethereum mainnet, and nothing else (spec 111 B5).
 *
 * The feeds are the CORE's table (`price_feeds_json`): which asset, which
 * proxy, its decimals and heartbeat. This class reads every feed's
 * `latestRoundData()` in one Multicall3 batch on chain 1 through the RPC pool
 * and hands each raw answer back to the core, which says what it is worth —
 * `price_from_round_data` for a coin or stablecoin, `display_rate_from_round_data`
 * for a currency. A round that is too old, zero, negative or stamped in the
 * future is `null`: "price unavailable", never a number.
 *
 * **What is kept is the raw round, not a price.** A failed read leaves the
 * last rounds in place, and every answer is judged again against the clock of
 * the moment it is asked — so a round that was fresh a minute ago is still a
 * price, and one that has outlived its heartbeat stops being one by itself.
 * Nothing here ever turns a failed read into a figure.
 */
class ChainlinkPrices(
    private val pool: RpcPool,
    /** Epoch seconds, for the core's age rule. */
    private val nowS: () -> Long = { System.currentTimeMillis() / 1000 },
    /** Monotonic-enough milliseconds, for this class's own refresh cadence. */
    private val clockMs: () -> Long = System::currentTimeMillis,
) {

    private class Feed(
        val asset: String,
        val address: String,
        val decimals: Int,
        val heartbeatS: Long,
        val kind: String,
    )

    private val lock = Mutex()

    /** `asset → latestRoundData()` raw answer, from the last batch that answered. */
    @Volatile
    private var rounds: Map<String, String> = emptyMap()

    /** When the last read was tried, and whether it answered. */
    private var triedAtMs: Long? = null
    private var lastAnswered = false

    /**
     * The USD price of every coin and stablecoin feed that has a fresh round,
     * by the table's `asset` (a [uniffi.vela_core_uniffi.BalanceReadSlot.priceFeed]).
     * A feed missing from the map is "price unavailable".
     */
    suspend fun coinPrices(): Map<String, Double> {
        val raw = rounds()
        val now = nowS().toULong()
        val out = HashMap<String, Double>()
        FEEDS.filter { it.kind != KIND_FIAT }.forEach { feed ->
            val hex = raw[feed.asset] ?: return@forEach
            val price = runCatching {
                priceFromRoundData(hex, feed.decimals.toUByte(), now, feed.heartbeatS.toUInt())
            }.getOrNull()
            if (price != null && price.isFinite() && price > 0.0) out[feed.asset] = price
        }
        return out
    }

    /**
     * What US$1 is in [code], from that currency's own feed; USD is 1. `null`:
     * no feed for it, or no fresh round — and `null` is not 1 (the core keeps
     * the USD figure rather than convert without a rate).
     */
    suspend fun displayRate(code: String): Double? {
        val upper = code.trim().uppercase()
        if (upper == "USD") return 1.0
        val hex = rounds()[upper] ?: return null
        return runCatching { displayRateFromRoundData(upper, hex, nowS().toULong()) }
            .getOrNull()
            ?.takeIf { it.isFinite() && it > 0.0 }
    }

    /** The rounds to judge: re-read when the last read is old enough, else as they are. */
    private suspend fun rounds(): Map<String, String> = lock.withLock {
        val tried = triedAtMs
        val wait = if (lastAnswered) REFRESH_MS else RETRY_MS
        if (tried != null && clockMs() - tried < wait) return rounds
        triedAtMs = clockMs()
        val read = read()
        lastAnswered = read != null
        if (read != null) rounds = read
        rounds
    }

    /** One batch of every feed on chain 1; `null` when the chain did not answer. */
    private suspend fun read(): Map<String, String>? {
        if (FEEDS.isEmpty()) return emptyMap()
        val calls = FEEDS.map { feed -> Abi.Call(feed.address, Abi.encodeLatestRound()) }
        val request = JSONObject()
            .put("to", Abi.MULTICALL3)
            .put("data", Abi.encodeAggregate3(calls))
        val answer = pool.call(FEED_CHAIN_ID, "eth_call", listOf(request, "latest"))
        val hex = (answer as? RpcResult.Body)?.json?.optString("result")?.takeIf { it.startsWith("0x") }
            ?: return null
        val results = Abi.decodeAggregate3(hex).takeIf { it.isNotEmpty() } ?: return null
        val out = HashMap<String, String>()
        FEEDS.forEachIndexed { index, feed ->
            val result = results.getOrNull(index)?.takeIf { it.success } ?: return@forEachIndexed
            out[feed.asset] = result.data
        }
        VelaLog.event("prices.chainlink", "read", "feeds" to "${out.size}/${FEEDS.size}")
        return out
    }

    private companion object {
        /** A fresh batch at most once a minute; a feed's own heartbeat is an hour or a day. */
        const val REFRESH_MS = 60_000L

        /** After a read that did not answer, the next try waits this long. */
        const val RETRY_MS = 15_000L

        const val KIND_FIAT = "fiat"

        /** The core's table, read once: it is compiled into the core. */
        val TABLE: JSONObject by lazy { runCatching { JSONObject(priceFeedsJson()) }.getOrDefault(JSONObject()) }

        /** The chain every feed is read on — the table's (Ethereum mainnet). */
        val FEED_CHAIN_ID: Int by lazy { TABLE.optInt("chain_id", 1) }

        val FEEDS: List<Feed> by lazy {
            val array = TABLE.optJSONArray("feeds") ?: return@lazy emptyList()
            (0 until array.length()).mapNotNull { index ->
                val row = array.optJSONObject(index) ?: return@mapNotNull null
                Feed(
                    asset = row.optString("asset").ifBlank { return@mapNotNull null },
                    address = row.optString("address").ifBlank { return@mapNotNull null },
                    decimals = row.optInt("decimals", -1).takeIf { it in 0..255 } ?: return@mapNotNull null,
                    heartbeatS = row.optLong("heartbeat_s", -1).takeIf { it > 0 } ?: return@mapNotNull null,
                    kind = row.optString("kind"),
                )
            }
        }
    }
}
