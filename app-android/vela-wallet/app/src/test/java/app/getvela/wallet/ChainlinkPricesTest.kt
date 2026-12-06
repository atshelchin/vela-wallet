package app.getvela.wallet

import app.getvela.wallet.core.data.RetiredStorage
import app.getvela.wallet.feature.wallet.core.ChainlinkPrices
import app.getvela.wallet.feature.wallet.core.RpcEndpointSeed
import app.getvela.wallet.feature.wallet.core.RpcEndpointSource
import app.getvela.wallet.feature.wallet.core.RpcPool
import app.getvela.wallet.feature.wallet.core.RpcSeeds
import app.getvela.wallet.feature.wallet.core.RpcSource
import java.math.BigInteger
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import uniffi.vela_core_uniffi.priceFeedsJson

/**
 * Spec 111 B5 on Android: every price and every display currency's rate is a
 * Chainlink feed on Ethereum mainnet, read through the pool in one batch from
 * the CORE's table, and judged by the core — a stale round is "price
 * unavailable", never its last number; a failed read is no number at all.
 */
class ChainlinkPricesTest {
    private val scopes = mutableListOf<CoroutineScope>()

    @After
    fun stop() {
        scopes.forEach { it.cancel() }
    }

    private class OneEndpoint : RpcEndpointSource {
        override suspend fun forChain(chainId: Int) = RpcSeeds(rpc = listOf(RpcEndpointSeed("https://chain-$chainId.example", RpcSource.Default)))
    }

    private val now = 1_800_000_000L

    /** The core's feeds, in its order: the batch answers by position. */
    private val assets: List<String> = JSONObject(priceFeedsJson()).getJSONArray("feeds").let { feeds ->
        (0 until feeds.length()).map { feeds.getJSONObject(it).getString("asset") }
    }

    private fun word(value: BigInteger) = value.toString(16).padStart(64, '0')

    /** `latestRoundData()`'s five words: round, answer, started, updated, answered-in. */
    private fun round(answer: BigInteger, updatedAt: Long) =
        word(BigInteger.ONE) + word(answer) + word(BigInteger.valueOf(updatedAt)) + word(BigInteger.valueOf(updatedAt)) + word(BigInteger.ONE)

    private fun aggregate3(entries: List<String?>): String {
        val elements = entries.map { data ->
            val payload = data ?: ""
            word(if (data == null) BigInteger.ZERO else BigInteger.ONE) + word(BigInteger.valueOf(0x40)) +
                word(BigInteger.valueOf((payload.length / 2).toLong())) + payload
        }
        val offsets = StringBuilder()
        var offset = entries.size * 32L
        elements.forEach { offsets.append(word(BigInteger.valueOf(offset))); offset += it.length / 2 }
        return "0x" + word(BigInteger.valueOf(32)) + word(BigInteger.valueOf(entries.size.toLong())) + offsets + elements.joinToString("")
    }

    private fun prices(answers: Map<String, String>, asked: MutableList<String> = mutableListOf(), down: () -> Boolean = { false }): ChainlinkPrices {
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default).also { scopes += it }
        val transport = FakeRpcTransport { url, method ->
            asked += "$url $method"
            if (down()) FakeRpcTransport.network() else FakeRpcTransport.body(aggregate3(assets.map { answers[it] }))
        }
        val pool = RpcPool(store = FakeStore(), endpoints = OneEndpoint(), scope = scope, transport = transport)
        runBlocking { pool.start() }
        var clock = 0L
        return ChainlinkPrices(pool, nowS = { now }, clockMs = { clock.also { clock += 1 } })
    }

    @Test
    fun `a fresh round is a price, a stale one is none, and only Ethereum is asked`() = runBlocking<Unit> {
        val asked = mutableListOf<String>()
        val feeds = prices(
            mapOf(
                "ETH" to round(BigInteger("300000000000"), now - 60), // $3,000.00, a minute old
                "BTC" to round(BigInteger("9000000000000"), now - 10 * 86_400), // ten days old
                "USDC" to round(BigInteger("99990000"), now - 3_600), // $0.9999, an hour old (a daily feed)
            ),
            asked,
        ).coinPrices()
        assertEquals(3_000.0, feeds.getValue("ETH"), 1e-9)
        assertEquals(0.9999, feeds.getValue("USDC"), 1e-9)
        assertFalse("a round past its heartbeat is price unavailable", "BTC" in feeds)
        assertFalse("a feed that did not answer is no number", "DAI" in feeds)
        assertTrue("one batch on Ethereum, nothing else: $asked", asked.isNotEmpty() && asked.all { it.startsWith("https://chain-1.example eth_call") })
    }

    @Test
    fun `a display rate is the feed inverted, USD is 1, and a failed read is no rate`() = runBlocking<Unit> {
        val calls = AtomicInteger()
        var down = false
        val feeds = prices(mapOf("EUR" to round(BigInteger("108000000"), now - 600)), down = { calls.incrementAndGet(); down })
        assertEquals(1.0, feeds.displayRate("USD")!!, 0.0)
        assertEquals(1.0 / 1.08, feeds.displayRate("eur")!!, 1e-9)
        assertNull("no feed for it: never priced", feeds.displayRate("HKD"))

        down = true
        val nothing = prices(emptyMap(), down = { true })
        assertNull("nothing read: no rate, never 1", nothing.displayRate("EUR"))
        assertTrue(nothing.coinPrices().isEmpty())
    }

    @Test
    fun `the retired features' keys are deleted on sight, nothing else`() = runBlocking<Unit> {
        val store = FakeStore(
            mapOf(
                "vela.contacts" to "[]",
                "vela.contactGroups" to "[]",
                "vela.bhist" to "{}",
                "vela.accounts" to "[]",
                "vela.customTokens" to "[]",
            ),
        )
        assertEquals(3, RetiredStorage.sweep(store))
        assertEquals(setOf("vela.accounts", "vela.customTokens"), store.values.keys)
        assertEquals("nothing left to sweep", 0, RetiredStorage.sweep(store))
    }
}
