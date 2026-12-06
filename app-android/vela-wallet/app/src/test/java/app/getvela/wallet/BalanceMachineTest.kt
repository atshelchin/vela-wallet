package app.getvela.wallet

import app.getvela.wallet.core.crux.CoreHost
import app.getvela.wallet.core.crux.JsonShell
import app.getvela.wallet.core.crux.asBridge
import app.getvela.wallet.feature.settings.core.NetNetworkRow
import app.getvela.wallet.feature.settings.core.NetView
import app.getvela.wallet.feature.wallet.core.BalanceEvent
import app.getvela.wallet.feature.wallet.core.BalanceExecutor
import app.getvela.wallet.feature.wallet.core.BalanceOperation
import app.getvela.wallet.feature.wallet.core.BalanceShellResult
import app.getvela.wallet.feature.wallet.core.BalanceToken
import app.getvela.wallet.feature.wallet.core.BalanceView
import app.getvela.wallet.feature.wallet.core.RpcEndpointSeed
import app.getvela.wallet.feature.wallet.core.RpcEndpointSource
import app.getvela.wallet.feature.wallet.core.RpcPool
import app.getvela.wallet.feature.wallet.core.RpcSeeds
import app.getvela.wallet.feature.wallet.core.RpcSource
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import uniffi.vela_core_uniffi.BalanceDashboardCore

/**
 * The wallet home's balances, end to end on the real `balance_dashboard`.
 *
 * Two of these cases exist because the desktop sibling shipped them as latent
 * bugs (spec 031) that were **invisible while every price was `None`** — and
 * this spec is the one that makes prices exist. They are inherited as tests
 * rather than as a warning in a document nobody re-reads.
 */
class BalanceMachineTest {

    private val scopes = mutableListOf<CoroutineScope>()

    @After
    fun stopEverything() {
        scopes.forEach { it.cancel() }
        scopes.clear()
    }

    /** One endpoint per chain, so a test can tell which chain was asked. */
    private class PerChainEndpoints : RpcEndpointSource {
        override suspend fun forChain(chainId: Int) = RpcSeeds(
            rpc = listOf(RpcEndpointSeed("https://chain-$chainId.example", RpcSource.Default)),
        )
    }

    private fun row(chainId: Long, symbol: String, name: String) = NetNetworkRow(
        id = name.lowercase(),
        chain_id = chainId,
        display_name = name,
        native_symbol = symbol,
        rpc_url = "https://chain-$chainId.example",
    )

    private class Harness(
        val host: CoreHost<BalanceView>,
        val transport: FakeRpcTransport,
    )

    private fun harness(
        rows: List<NetNetworkRow>,
        /** The Chainlink feeds' fresh prices, by feed asset (`ETH`, `POL`, `USDC`…). */
        prices: Map<String, Double> = emptyMap(),
        /** The device's own storage — the custom-token cases write into it. */
        store: FakeStore = FakeStore(),
        /** URLs whose connection is held open (spec 092). */
        stall: (url: String) -> Boolean = { false },
        /** The per-chain deadline; the core's 18 s unless a test needs it short. */
        chainDeadlineMs: Long? = null,
        answer: (url: String, method: String) -> app.getvela.wallet.feature.wallet.core.RpcPostResult,
    ): Harness {
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
        scopes += scope
        val transport = FakeRpcTransport(stall = stall, answer = answer)
        val networks = MutableStateFlow(NetView(loaded = true, networks = rows))
        val pool = RpcPool(
            store = FakeStore(),
            endpoints = PerChainEndpoints(),
            scope = scope,
            transport = transport,
        )
        val executor = BalanceExecutor(
            pool = pool,
            networks = networks,
            store = store,
            prices = { prices },
            chainDeadlineMs = chainDeadlineMs ?: uniffi.vela_core_uniffi.balanceChainReadDeadlineMs().toLong(),
        )
        val host = CoreHost(
            bridge = BalanceDashboardCore().asBridge(),
            scope = scope,
            initial = BalanceView(),
            serializer = BalanceView.serializer(),
            perform = JsonShell.perform(
                BalanceOperation.serializer(),
                BalanceShellResult.serializer(),
                executor::perform,
            ),
            escapedFailure = JsonShell.escapedFailure(
                BalanceOperation.serializer(),
                BalanceShellResult.serializer(),
                fallback = BalanceShellResult.PrivacyWritten,
                answer = executor::neutralAnswer,
            ),
            onFault = { error -> throw AssertionError("shell fault: $error", error) },
        )
        executor.stream = { event -> host.dispatch(event, BalanceEvent.serializer()) }
        runBlocking { pool.start() }
        return Harness(host, transport)
    }

    private fun CoreHost<BalanceView>.settle(predicate: (BalanceView) -> Boolean): BalanceView =
        runBlocking { withTimeout(TIMEOUT) { view.first(predicate) } }

    @Test
    fun aNativeBalanceCrossesAsAHumanDecimal() {
        // **The 10^18 trap.** The core parses this string straight into a float
        // and multiplies it by a price, so raw units here would produce a total
        // a quintillion times too large — and nothing would show it until a
        // price existed, which is exactly what this spec brings. 1.5 ETH is
        // 0x14d1120d7b160000 wei.
        val h = harness(listOf(row(1, "ETH", "Ethereum"))) { _, _ ->
            FakeRpcTransport.body("0x14d1120d7b160000")
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.tokens.isNotEmpty() }
        val token = view.tokens.single()
        assertEquals("1.5", token.balance)
        assertEquals("ETH", token.symbol)
        assertEquals(1, token.chain_id)
        // Native coin: no contract address.
        assertNull(token.token_address)
    }

    /**
     * Real-device pass 2, D3 (iOS, kept here so no shell repeats it): a
     * member's fetch still out when the multisig was switched to streamed its
     * snapshots labelled with the account in FRONT, and the core drew the
     * member's money as the multisig's. Each snapshot here is labelled with
     * the fetch it came from — its own address and generation.
     */
    @Test
    fun eachSnapshotCarriesItsOwnFetchsAddressAndGeneration() {
        val h = harness(listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis"))) { _, _ ->
            FakeRpcTransport.body("0x14d1120d7b160000")
        }
        val streamed = mutableListOf<BalanceEvent.ChainAssetsArrived>()
        val executor = BalanceExecutor(
            pool = RpcPool(FakeStore(), PerChainEndpoints(), CoroutineScope(SupervisorJob() + Dispatchers.Default).also { scopes += it }, h.transport),
            networks = MutableStateFlow(NetView(loaded = true, networks = listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis")))),
            store = FakeStore(),
            prices = { emptyMap() },
        )
        executor.stream = { event -> if (event is BalanceEvent.ChainAssetsArrived) synchronized(streamed) { streamed += event } }
        runBlocking { executor.perform(BalanceOperation.FetchTokens(ADDRESS, force = false, pull = false, generation = 7)) }
        assertTrue("a snapshot per chain that held something", streamed.isNotEmpty())
        assertTrue(streamed.all { it.address == ADDRESS && it.generation == 7L })
    }

    /**
     * D3 over the real core: the member is in front, then the multisig; the
     * member's in-flight snapshot — labelled with the multisig's address, as
     * the iOS shell did — never paints the multisig. Its own does.
     */
    @Test
    fun anotherFetchsSnapshotNeverPaintsTheAccountInFront() {
        // Every read held open: no round settles under the snapshots.
        val h = harness(listOf(row(1, "ETH", "Ethereum")), stall = { true }) { _, _ -> FakeRpcTransport.network() }
        val multisig = "0x5afe00000000000000000000000000000000cafe"
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        h.host.dispatch(BalanceEvent.AccountChanged(multisig), BalanceEvent.serializer())
        val member = BalanceToken(chain_id = 1, symbol = "ETH", name = "Ether", balance = "999.98", decimals = 18, price_usd = 2400.0)
        h.host.dispatch(BalanceEvent.ChainAssetsArrived(multisig, generation = 1, tokens = listOf(member)), BalanceEvent.serializer())
        val own = BalanceToken(chain_id = 100, symbol = "xDAI", name = "xDAI", balance = "99.75", decimals = 18, price_usd = 1.0)
        h.host.dispatch(BalanceEvent.ChainAssetsArrived(multisig, generation = 2, tokens = listOf(own)), BalanceEvent.serializer())
        val view = h.host.settle { it.address == multisig && it.tokens.isNotEmpty() }
        assertEquals(listOf("99.75"), view.tokens.map { it.balance })
    }

    @Test
    fun aChainWithNoNativeCoinIsNeverAskedForANativeBalance() {
        // **The 4×10^57 trap.** Tempo's RPC answers the same constant for every
        // address and its native symbol is `USD`, so a stablecoin peg would
        // price that constant at a dollar. The guard is the CORE's read plan
        // (no native slot on a chain without a coin), not a magnitude
        // threshold invented here. Its built-in stablecoin is read; the
        // constant never is.
        val asked = java.util.concurrent.CopyOnWriteArrayList<String>()
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(4217, "USD", "Tempo")),
        ) { url, method ->
            if (url.contains("chain-4217")) asked += method
            FakeRpcTransport.body("0x14d1120d7b160000")
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        h.host.settle { it.tokens.isNotEmpty() && it.last_refreshed_at_ms != null }
        assertTrue("Ethereum was read", h.transport.asked.any { it.contains("chain-1.example") })
        assertFalse("a chain with no native coin must never be asked for a native balance: $asked", asked.contains("eth_getBalance"))
    }

    /**
     * A chain whose RPC did not answer keeps the network's cause and its fix
     * — the token list is built in (spec 111 B4), so it is never "could not
     * load its token list".
     */
    @Test
    fun aChainWhoseRpcDidNotAnswerIsNotATokenListFailure() {
        val h = harness(listOf(row(1, "ETH", "Ethereum"), row(100, "xDAI", "Gnosis"))) { url, _ ->
            if (url.contains("chain-100")) FakeRpcTransport.network() else FakeRpcTransport.body("0x14d1120d7b160000")
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        val view = h.host.settle { it.unreachable_networks.any { network -> network.chain_id == 100 } }
        val gnosis = view.unreachable_networks.single { it.chain_id == 100 }
        assertEquals("network", gnosis.cause)
        assertTrue(gnosis.rpc_fixable)
        assertEquals("assets.unreachableOne", view.unreachable_key)
    }

    /**
     * Tempo's built-in stablecoin (USDT0) is read in the one batch and priced
     * by its feed (USDT / USD) — and a batch that fails is a chain that did
     * not answer, never the native-only fallback's `eth_getBalance`.
     */
    @Test
    fun aChainWithNoNativeCoinIsReadForItsStablesAndNeverForItsConstant() {
        val asked = java.util.concurrent.CopyOnWriteArrayList<String>()
        val h = harness(
            listOf(row(4217, "USD", "Tempo")),
            prices = mapOf("USDT" to 1.0),
        ) { url, method ->
            if (url.contains("chain-4217")) asked += method
            // USDT0: balanceOf → 5_000_000; its six decimals are built in, not read.
            batched(word(java.math.BigInteger.valueOf(5_000_000)))
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        val view = h.host.settle { it.tokens.isNotEmpty() }
        val token = view.tokens.single()
        assertEquals("USDT0", token.symbol)
        assertEquals("5", token.balance)
        assertEquals(1.0, token.price_usd!!, 1e-9)
        assertEquals(5.0, view.display_total_usd!!, 1e-9)
        assertFalse("never the constant: $asked", asked.contains("eth_getBalance"))

        val down = harness(listOf(row(4217, "USD", "Tempo"))) { url, method ->
            if (url.contains("chain-4217")) asked += "down:$method"
            FakeRpcTransport.body("0x")
        }
        down.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        val failed = down.host.settle { it.failed_chain_ids.contains(4217) }
        assertTrue(failed.tokens.isEmpty())
        assertFalse("no native-only fallback on a chain with no coin: $asked", asked.contains("down:eth_getBalance"))
    }

    @Test
    fun aChainHoldingNothingIsNotAFailedChain() {
        // The bug this caught: the first version treated "produced no token" as
        // "did not answer", so an empty chain arrived as a broken one and the
        // screen would have shown a network-down banner to somebody whose only
        // crime is having no funds there.
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis")),
        ) { url, _ ->
            if (url.contains("chain-100")) FakeRpcTransport.body("0x0")
            else FakeRpcTransport.body("0x14d1120d7b160000")
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.tokens.isNotEmpty() && !it.holdings_loading }
        assertTrue(
            "an empty chain answered, so it has not failed",
            view.failed_chain_ids.isEmpty(),
        )
    }

    @Test
    fun aZeroBalanceIsNotAHolding() {
        val h = harness(listOf(row(1, "ETH", "Ethereum"))) { _, _ ->
            FakeRpcTransport.body("0x0")
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        // Settle on the fetch finishing rather than on tokens appearing, since
        // the point is that none do.
        val view = h.host.settle { !it.holdings_loading && it.address != null }
        assertTrue(view.tokens.isEmpty())
    }

    @Test
    fun aChainThatDidNotAnswerIsReportedAsFailedNotAsZero() {
        // The distinction a money screen must not blur: a chain that did not
        // answer is UNKNOWN, and rendering unknown as zero tells a person their
        // holding is gone.
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis")),
        ) { url, _ ->
            if (url.contains("chain-100")) FakeRpcTransport.network()
            else FakeRpcTransport.body("0x14d1120d7b160000")
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        // Settle on the FETCH finishing, not on a token appearing: the streamed
        // `chain_assets_arrived` for the healthy chain lands strictly before
        // the settle that carries the failed list, so `tokens.isNotEmpty()`
        // fires while the answer is still half-formed.
        // Only `fetch_settled` carries the failed list, so waiting for it is
        // waiting for the fetch to actually finish. `!holdings_loading` is true
        // before the fetch even starts, which is how the first version of this
        // predicate settled on the empty initial view.
        val view = h.host.settle { it.failed_chain_ids.isNotEmpty() }
        assertEquals(listOf("ETH"), view.tokens.map { it.symbol })
        assertTrue("the silent chain is named", view.failed_chain_ids.contains(100))
    }

    /**
     * PR 2 note 11 (issue 483): a read that threw inside the app before it
     * was sent is the app's fault, not the network's. The executor names it
     * (`internal_chain_ids`, a subset of the failed chains), the core leaves
     * it out of `unreachable_networks` and says its own sentence
     * (`internal_key`), and home draws that where the unreachable line goes —
     * never "Can't reach Ethereum", even beside a chain that really is down.
     */
    @Test
    fun aReadThatNeverLeftTheAppIsNeverCantReach() {
        // The device's store will not open: each chain's read throws before
        // anything is sent (its saved tokens are read first).
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis")),
            store = FakeStore().apply { failReads = true },
        ) { _, _ -> FakeRpcTransport.body("0x14d1120d7b160000") }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        val view = h.host.settle { it.failed_chain_ids.containsAll(listOf(1, 100)) }
        assertEquals(listOf(1, 100), view.internal_chain_ids.sorted())
        assertEquals("componentsUi.gas.reasonInternal", view.internal_key)
        assertTrue("not the network's doing: ${view.unreachable_networks}", view.unreachable_networks.none { it.chain_id == 1 })
        assertFalse("Ethereum was never asked", h.transport.asked.any { it.contains("chain-1.example") })

        val strings = app.getvela.wallet.core.i18n.I18nRuntime { tag ->
            java.io.File(System.getProperty("vela.repo.root")!!, "assets/i18n/$tag.json").readBytes()
        }.apply { initialize("en") }
        val line = app.getvela.wallet.feature.wallet.WalletLive.balanceStatus(view, strings, mapOf(1 to "Ethereum", 100 to "Gnosis"))
        assertEquals(strings.t("componentsUi.gas.reasonInternal"), line?.text)
        assertFalse("never the chain's words: ${line?.text}", line?.text.orEmpty().contains("Ethereum"))
    }

    /**
     * Core 801b08ee1: every chain the round asked failed — here inside the
     * app — and nothing is cached: no settled $0.00, but `unreachable`, as a
     * fetch that threw; home's line is the fault's own sentence.
     */
    @Test
    fun aRoundWhereEveryChainFailedIsUnreachableNotZero() {
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis")),
            store = FakeStore().apply { failReads = true },
        ) { _, _ -> FakeRpcTransport.body("0x14d1120d7b160000") }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        val view = h.host.settle { it.unreachable }
        assertEquals(listOf(1, 100), view.internal_chain_ids.sorted())
        assertEquals("componentsUi.gas.reasonInternal", view.internal_key)
        assertTrue(view.tokens.isEmpty())
        // PR 2 polish (core 89ffb7d33): nothing was read, so there is no figure — null, never 0.
        assertNull(view.display_total_usd)
        assertNull(view.cached_total_usd)
    }

    /** PR 2 note 11: the whole fetch threw inside the shell — `internal`, said as the app's fault, never "can't reach". */
    @Test
    fun aFetchThatThrewInsideTheAppIsInternal() {
        val executor = BalanceExecutor(
            pool = RpcPool(FakeStore(), PerChainEndpoints(), CoroutineScope(SupervisorJob() + Dispatchers.Default).also { scopes += it }, FakeRpcTransport { _, _ -> FakeRpcTransport.body("0x0") }),
            networks = MutableStateFlow(NetView(loaded = true)),
            store = FakeStore(),
        )
        val answer = executor.neutralAnswer(app.getvela.wallet.feature.wallet.core.BalanceOperation.FetchTokens(ADDRESS, force = false, pull = false))
        assertEquals(BalanceShellResult.FetchErrored(ADDRESS, pull = false, internal = true), answer)
    }

    /**
     * Two readings of an unread chain, over the real core: a dead RPC is in
     * `unreachable_networks` (the home's status line) and earns SR3's red retry
     * row; a 429 earns neither — it is a grey "retrying" line, because it
     * heals by itself.
     */
    @Test
    fun settingsBannersADeadChainAndOnlyGreysARateLimitedOne() {
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis"), row(137, "POL", "Polygon")),
        ) { url, _ ->
            when {
                url.contains("chain-100") -> FakeRpcTransport.network()
                url.contains("chain-137") -> FakeRpcTransport.httpError(429)
                else -> FakeRpcTransport.body("0x14d1120d7b160000")
            }
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        val view = h.host.settle { it.failed_chain_ids.containsAll(listOf(100, 137)) && it.rate_limited_chain_ids.contains(137) }

        val strings = app.getvela.wallet.core.i18n.I18nRuntime { tag ->
            java.io.File(System.getProperty("vela.repo.root")!!, "assets/i18n/$tag.json").readBytes()
        }.apply { initialize("en") }
        val names = mapOf(1 to "Ethereum", 100 to "Gnosis", 137 to "Polygon")
        val base = app.getvela.wallet.feature.settings.SettingsFixtures.buildState(
            app.getvela.wallet.feature.settings.SettingsScreenState.SR1,
            strings,
        )
        // The settings page draws no banner (the web has none); the home's
        // status line reads this list, and only the dead chain is on it.
        assertEquals("only the dead chain earns the banner", listOf(100), view.unreachable_networks.map { it.chain_id })

        val detail = app.getvela.wallet.feature.settings.SettingsLive.balanceDetail(
            base.balanceDetail,
            view,
            app.getvela.wallet.feature.settings.core.CurrencyView("USD", null, true),
            names,
            strings,
        )
        val polygon = detail.pending.single { it.name == "Polygon" }
        val gnosis = detail.pending.single { it.name == "Gnosis" }
        assertNull("a rate limit offers no retry", polygon.action)
        assertTrue("a dead chain offers the retry", gnosis.action != null)
        assertEquals(listOf("Ethereum"), detail.done.map { it.name })
    }

    @Test
    fun anUnpricedHoldingIsNotCountedAsZeroDollars() {
        // No fresh feed round (no price given), so the holding arrives
        // unpriced. The core must say the total is unknown rather than call
        // it $0 — the whole reason `display_total_usd` is nullable.
        val h = harness(listOf(row(1, "ETH", "Ethereum"))) { _, _ ->
            FakeRpcTransport.body("0x14d1120d7b160000")
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.tokens.isNotEmpty() }
        assertNull("an unpriced holding must not become a price", view.tokens.single().price_usd)
        assertTrue(
            "the core must hold at least one unpriced holding",
            view.unpriced_tokens.isNotEmpty() || view.notice != null || view.display_total_usd == null,
        )
    }

    // -- the batch, and what it is worth -------------------------------------

    /**
     * A quoter that answers one price per (tokenIn → tokenOut) pair.
     *
     * The batch is opaque hex by the time it reaches the transport, so the test
     * builds the ANSWER by position: whatever the executor put in slot `n`, the
     * fake replies to slot `n`. That is exactly the coupling under test — a
     * result is matched to its call by index and nothing else.
     */
    private fun batched(vararg words: String?): app.getvela.wallet.feature.wallet.core.RpcPostResult =
        FakeRpcTransport.body(aggregate3Return(words.toList()))

    private fun word(value: java.math.BigInteger): String =
        value.toString(16).padStart(64, '0')

    private fun aggregate3Return(entries: List<String?>): String {
        val elements = entries.map { data ->
            val payload = data ?: ""
            word(if (data == null) java.math.BigInteger.ZERO else java.math.BigInteger.ONE) +
                word(java.math.BigInteger.valueOf(0x40)) +
                word(java.math.BigInteger.valueOf((payload.length / 2).toLong())) +
                payload
        }
        val offsets = StringBuilder()
        var offset = entries.size * 32L
        elements.forEach { element ->
            offsets.append(word(java.math.BigInteger.valueOf(offset)))
            offset += element.length / 2
        }
        return "0x" + word(java.math.BigInteger.valueOf(32)) +
            word(java.math.BigInteger.valueOf(entries.size.toLong())) +
            offsets + elements.joinToString("")
    }

    /** Polygon's built-in stablecoins, in the core's plan order (spec 111 B4). */
    private val usdc = "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359"

    /**
     * The whole batch, decoded and priced by the feeds.
     *
     * Slots, in the order the core's plan names them: native balance, then
     * the built-in USDC, DAI and USDT balances — their decimals are built in,
     * so none is read.
     */
    @Test
    fun oneCallPerChainReadsTheCoinAndItsStablesAndTheFeedsPriceThem() {
        val h = harness(
            rows = listOf(row(137, "POL", "Polygon")),
            prices = mapOf("POL" to 0.25, "USDC" to 1.0),
        ) { _, _ ->
            batched(
                word(java.math.BigInteger("2000000000000000000")), // 2 POL
                word(java.math.BigInteger("5000000")), //              5 USDC
                null, //                                              no DAI
                null, //                                              no USDT
            )
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.tokens.size >= 2 }

        val pol = view.tokens.first { it.symbol == "POL" }
        assertEquals("2", pol.balance)
        assertEquals(0.25, pol.price_usd!!, 1e-9)

        val stable = view.tokens.first { it.symbol == "USDC" }
        assertEquals("5", stable.balance)
        // Its own feed's price — never a $1 peg.
        assertEquals(1.0, stable.price_usd!!, 1e-9)
        assertEquals(6, stable.decimals)

        // 2 × $0.25 + 5 × $1 = $5.50, and the core is the one that adds up.
        assertEquals(5.5, view.display_total_usd!!, 1e-9)
    }

    /**
     * **No fresh round, no price.** A stablecoin whose feed has no fresh
     * round is unpriced — it is not worth $1 by assumption (spec 111 B5).
     */
    @Test
    fun aStablecoinWithoutAFreshFeedIsUnpricedNotPegged() {
        val h = harness(
            rows = listOf(row(137, "POL", "Polygon")),
            prices = mapOf("POL" to 0.25),
        ) { _, _ ->
            batched(word(java.math.BigInteger("1000000000000000000")), word(java.math.BigInteger("5000000")), null, null)
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        val view = h.host.settle { it.tokens.size >= 2 }
        assertNull(view.tokens.first { it.symbol == "USDC" }.price_usd)
        assertEquals(0.25, view.tokens.first { it.symbol == "POL" }.price_usd!!, 1e-9)
    }

    /**
     * A chain without the batch still shows what it holds — and keeps its
     * price, which is read on Ethereum, not on this chain.
     *
     * The batch is a convenience; a balance is not. A chain somebody added
     * themselves may have no Multicall3 deployment, and losing a real holding
     * to a missing helper contract would be a worse failure than one extra
     * request.
     */
    @Test
    fun aChainWithoutTheBatchFallsBackToAPlainBalance() {
        val h = harness(
            rows = listOf(row(137, "POL", "Polygon")),
            prices = mapOf("POL" to 0.25),
        ) { _, method ->
            // `eth_call` answers with something that is not a batch at all.
            if (method == "eth_call") FakeRpcTransport.body("0x")
            else FakeRpcTransport.body("0x1bc16d674ec80000") // 2 POL
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.tokens.isNotEmpty() }

        val pol = view.tokens.single()
        assertEquals("2", pol.balance)
        assertEquals(0.25, pol.price_usd!!, 1e-9)
    }

    // -- custom tokens (spec 041 phase 4d) -----------------------------------

    private val newc = "0xdeadbeef0000000000000000000000000000cafe"

    /** One custom token in the store, as this device records them. */
    private fun withCustomToken(store: FakeStore) = store.also {
        runBlocking {
            it.write(
                app.getvela.wallet.core.data.KeyValueStore.Keys.CUSTOM_TOKENS,
                org.json.JSONArray().put(
                    org.json.JSONObject()
                        .put("id", "137_$newc")
                        .put("chainId", 137)
                        .put("contractAddress", newc)
                        .put("symbol", "NEWC")
                        .put("name", "New Coin")
                        .put("decimals", 18),
                ).toString(),
            )
        }
    }

    /**
     * A token the person added is read, shown, and not priced: nothing but
     * a Chainlink feed prices a holding (spec 111 B5), and no feed names it.
     *
     * Slots: native, USDC, DAI, USDT, NEWC (its saved decimals: no read).
     */
    @Test
    fun aCustomTokenIsReadAndShownUnpriced() {
        val store = withCustomToken(FakeStore())
        val h = harness(
            rows = listOf(row(137, "POL", "Polygon")),
            prices = mapOf("POL" to 0.25, "USDC" to 1.0),
            store = store,
        ) { _, _ ->
            batched(
                word(java.math.BigInteger("1000000000000000000")), // 1 POL
                null, null, null, //                                  no stables
                word(java.math.BigInteger("3000000000000000000")), // 3 NEWC
            )
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.tokens.any { token -> token.symbol == "NEWC" } }

        val token = view.tokens.first { it.symbol == "NEWC" }
        assertEquals("3", token.balance)
        assertEquals(newc, token.token_address)
        assertNull("no feed, no price", token.price_usd)
        assertTrue("held and listed among the unpriced", view.unpriced_tokens.any { it.symbol == "NEWC" })
    }

    /**
     * Spec 082 RE9 (G24): which balances a read covers is the core's
     * `balanceReadPlan`. A token the person added that IS a built-in
     * stablecoin is read once — not twice, which counted it twice — keeps
     * its feed's price, and borrows the person's saved decimals.
     *
     * Slots: native, USDC, DAI, USDT.
     */
    @Test
    fun aCustomTokenThatIsABuiltInStableIsReadOnceAtItsFeedsPrice() {
        val store = FakeStore().also {
            runBlocking {
                it.write(
                    app.getvela.wallet.core.data.KeyValueStore.Keys.CUSTOM_TOKENS,
                    org.json.JSONArray().put(
                        org.json.JSONObject()
                            .put("id", "137_$usdc")
                            .put("chainId", 137)
                            .put("contractAddress", usdc)
                            .put("symbol", "USDC")
                            .put("name", "USD Coin")
                            .put("decimals", 6),
                    ).toString(),
                )
            }
        }
        val h = harness(
            rows = listOf(row(137, "POL", "Polygon")),
            prices = mapOf("POL" to 0.25, "USDC" to 1.0),
            store = store,
        ) { _, _ ->
            batched(
                word(java.math.BigInteger("1000000000000000000")), // 1 POL
                word(java.math.BigInteger("5000000")), //              5 USDC
                null, null,
            )
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.tokens.size >= 2 }
        val usdcRows = view.tokens.filter { it.token_address.equals(usdc, ignoreCase = true) }
        assertEquals("read once", 1, usdcRows.size)
        assertEquals("5", usdcRows.single().balance)
        assertEquals(1.0, usdcRows.single().price_usd!!, 1e-9)
        assertEquals(5.25, view.display_total_usd!!, 1e-9)
    }

    /**
     * The hero names the chain that is really down — and only that one.
     *
     * A dead RPC and a rate-limited one both leave a chain unread, but only
     * the first is the person's to fix: the core's `unreachable_networks` is failed
     * MINUS rate-limited, and the hero's line is worded from it. Then the fix:
     * `FixChainResolved` drops the chain and reads again, so the repaired
     * chain stops being named without waiting for the next throttled refresh
     * (the Android rescue never sent it).
     */
    @Test
    fun aDeadChainIsNamedARateLimitedOneIsNotAndTheFixClearsIt() {
        val gnosisDown = java.util.concurrent.atomic.AtomicBoolean(true)
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis"), row(137, "POL", "Polygon")),
        ) { url, _ ->
            when {
                url.contains("chain-100") && gnosisDown.get() -> FakeRpcTransport.network()
                url.contains("chain-137") -> FakeRpcTransport.httpError(429)
                else -> FakeRpcTransport.body("0x14d1120d7b160000")
            }
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val failing = h.host.settle { it.failed_chain_ids.containsAll(listOf(100, 137)) && it.rate_limited_chain_ids.contains(137) }
        assertEquals("the rate-limited chain never reaches the banner", listOf(100), failing.unreachable_networks.map { it.chain_id })
        // Spec 092: Ethereum answered this round, so Gnosis was asked too —
        // the shell says which chains it read, and nothing was ever read on
        // Gnosis: "not read yet", not "nothing there".
        assertEquals("assets.notReadYet", failing.unreachable_networks.single().line_key)
        val strings = app.getvela.wallet.core.i18n.I18nRuntime { tag ->
            java.io.File(System.getProperty("vela.repo.root")!!, "assets/i18n/$tag.json").readBytes()
        }.apply { initialize("en") }
        val line = app.getvela.wallet.feature.wallet.WalletLive.balanceStatus(failing, strings, mapOf(100 to "Gnosis", 137 to "Polygon"))
        assertEquals("Can't reach Gnosis right now", line?.text)

        gnosisDown.set(false)
        h.host.dispatch(BalanceEvent.FixChainResolved(100), BalanceEvent.serializer())
        // The drop is the core's immediate answer; whether the re-read then
        // lands is the pool's cooldown, which this test does not pin.
        val fixed = h.host.settle { !it.failed_chain_ids.contains(100) }
        assertFalse(fixed.unreachable_networks.any { it.chain_id == 100 })
        assertEquals(null, app.getvela.wallet.feature.wallet.WalletLive.balanceStatus(fixed, strings, emptyMap())?.takeIf { it.text.contains("Gnosis") })
    }

    /**
     * Spec 092, over the real core and this executor: a network read once and
     * then out of reach is listed with what was last read there — the executor says
     * which chains each round asked, so the core can tell "held something"
     * and "nothing there" from "not read yet".
     */
    @Test
    fun aNetworkThatGoesQuietIsListedWithWhatItLastHeld() {
        val gnosisDown = java.util.concurrent.atomic.AtomicBoolean(false)
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(100, "XDAI", "Gnosis")),
        ) { url, _ ->
            when {
                url.contains("chain-100") && gnosisDown.get() -> FakeRpcTransport.network()
                else -> FakeRpcTransport.body("0x14d1120d7b160000")
            }
        }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())
        h.host.settle { view -> view.last_refreshed_at_ms != null && view.failed_chain_ids.isEmpty() }

        gnosisDown.set(true)
        h.host.dispatch(BalanceEvent.RefreshRequested(force = true, pull = false), BalanceEvent.serializer())
        val quiet = h.host.settle { it.unreachable_networks.any { network -> network.chain_id == 100 } }
        val gnosis = quiet.unreachable_networks.single { it.chain_id == 100 }
        // Read once (holding something or nothing): never "not read yet".
        assertTrue(gnosis.last_known, gnosis.last_known == "held" || gnosis.last_known == "empty")
        assertEquals("assets.unreachableOne", quiet.unreachable_key)
    }

    /**
     * Spec 092: a chain whose connection is held open never answers. The round
     * gives up on it at the core's deadline — failed for this round, so it is
     * on the unreachable list — and the chain that answered still lands.
     */
    @Test
    fun aChainThatNeverAnswersIsFailedAtTheDeadlineAndTheRestLand() {
        val h = harness(
            listOf(row(1, "ETH", "Ethereum"), row(56, "BNB", "BNB Chain")),
            stall = { url -> url.contains("chain-56") },
            // Long enough that the answering chain lands on a loaded CI box,
            // short enough to prove the silent one is cut (the settle waits 20 s).
            chainDeadlineMs = 5_000,
        ) { _, _ -> FakeRpcTransport.body("0x14d1120d7b160000") }
        h.host.dispatch(BalanceEvent.AccountChanged(ADDRESS), BalanceEvent.serializer())

        val view = h.host.settle { it.last_refreshed_at_ms != null }
        assertEquals(listOf(56), view.failed_chain_ids)
        assertEquals(listOf(56), view.unreachable_networks.map { it.chain_id })
        assertTrue(view.tokens.any { it.chain_id == 1 && it.symbol == "ETH" })
    }

    /** The deadline this executor uses by default is the core's, read rather than typed here. */
    @Test
    fun theDefaultChainDeadlineIsTheCores() {
        assertEquals(18_000L, uniffi.vela_core_uniffi.balanceChainReadDeadlineMs().toLong())
    }

    private companion object {
        const val ADDRESS = "0x1111111111111111111111111111111111111111"
        const val TIMEOUT = 20_000L
    }
}
