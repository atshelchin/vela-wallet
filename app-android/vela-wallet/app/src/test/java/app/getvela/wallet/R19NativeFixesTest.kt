package app.getvela.wallet

import app.getvela.wallet.core.crux.CoreHost
import app.getvela.wallet.core.crux.JsonShell
import app.getvela.wallet.core.crux.asBridge
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.settings.core.NetNetworkRow
import app.getvela.wallet.feature.settings.core.NetView
import app.getvela.wallet.feature.wallet.SectionMode
import app.getvela.wallet.feature.wallet.WalletFixtures
import app.getvela.wallet.feature.wallet.WalletHomeModel
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.WalletScreenState
import app.getvela.wallet.feature.wallet.core.BalanceEvent
import app.getvela.wallet.feature.wallet.core.BalanceExecutor
import app.getvela.wallet.feature.wallet.core.BalanceOperation
import app.getvela.wallet.feature.wallet.core.BalanceShellResult
import app.getvela.wallet.feature.wallet.core.BalanceView
import app.getvela.wallet.feature.wallet.core.FeedEvent
import app.getvela.wallet.feature.wallet.core.FeedExecutor
import app.getvela.wallet.feature.wallet.core.FeedOperation
import app.getvela.wallet.feature.wallet.core.FeedShellResult
import app.getvela.wallet.feature.wallet.core.FeedView
import app.getvela.wallet.feature.wallet.core.RpcEndpointSeed
import app.getvela.wallet.feature.wallet.core.RpcEndpointSource
import app.getvela.wallet.feature.wallet.core.RpcPool
import app.getvela.wallet.feature.wallet.core.RpcSeeds
import app.getvela.wallet.feature.wallet.core.RpcSource
import app.getvela.wallet.feature.wallet.core.feedFollowsBalance
import app.getvela.wallet.navigation.LaunchFront
import app.getvela.wallet.feature.onboarding.core.SessionRoute
import java.io.File
import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import uniffi.vela_core_uniffi.ActivityFeedCore
import uniffi.vela_core_uniffi.BalanceDashboardCore

/**
 * Round 19's Android fixes (docs/multisig-machines.md §33):
 *
 * - r18-1: "No activity yet" is never said while a network of the space is
 *   unread — the balance's reads are handed to the feed (`balance_read`).
 */
class R19NativeFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")
    private val strings: I18nRuntime = I18nRuntime { tag -> File(assets, "$tag.json").readBytes() }.apply {
        initialize("en")
    }

    private val scopes = mutableListOf<CoroutineScope>()

    @After
    fun stop() {
        scopes.forEach { it.cancel() }
        scopes.clear()
    }

    private fun scope() = CoroutineScope(SupervisorJob() + Dispatchers.Default).also { scopes += it }

    // -- r18-1: a hung network, through the real balance and feed cores ------

    private class PerChainEndpoints : RpcEndpointSource {
        override suspend fun forChain(chainId: Int) = RpcSeeds(
            rpc = listOf(RpcEndpointSeed("https://chain-$chainId.example", RpcSource.Default)),
        )
    }

    private fun row(chainId: Long, symbol: String, name: String) = NetNetworkRow(
        id = name.lowercase().replace(' ', '-'),
        chain_id = chainId,
        display_name = name,
        native_symbol = symbol,
        rpc_url = "https://chain-$chainId.example",
    )

    private val chainNames = mapOf(11155111 to "Sepolia", 11155420 to "OP Sepolia")
    private val rows = listOf(row(11155111, "ETH", "Sepolia"), row(11155420, "ETH", "OP Sepolia"))

    private class World(val balance: CoreHost<BalanceView>, val feed: CoreHost<FeedView>)

    /**
     * The home's two machines as the app runs them: the real
     * `balance_dashboard` over a pool whose OP Sepolia node never answers
     * ([hung]), the real `activity_feed` over an empty store and a scan that
     * reads everything it asks (an empty account: the scan reads nowhere the
     * account holds or lives) — and the shell's wiring between them.
     */
    private fun world(hung: Boolean, deadlineMs: Long = 2_500): World {
        val scope = scope()
        val transport = FakeRpcTransport(stall = { url -> hung && url.contains("chain-11155420") }) { _, _ -> FakeRpcTransport.body("0x0") }
        val pool = RpcPool(store = FakeStore(), endpoints = PerChainEndpoints(), scope = scope, transport = transport)
        val executor = BalanceExecutor(
            pool = pool,
            networks = MutableStateFlow(NetView(loaded = true, networks = rows)),
            store = FakeStore(),
            chainInfo = { app.getvela.wallet.feature.wallet.core.ChainDoc.Absent },
            mainnetPrices = { emptyMap() },
            chainDeadlineMs = deadlineMs,
        )
        val balance = CoreHost(
            bridge = BalanceDashboardCore().asBridge(),
            scope = scope,
            initial = BalanceView(),
            serializer = BalanceView.serializer(),
            perform = JsonShell.perform(BalanceOperation.serializer(), BalanceShellResult.serializer(), executor::perform),
            escapedFailure = JsonShell.escapedFailure(
                BalanceOperation.serializer(),
                BalanceShellResult.serializer(),
                fallback = BalanceShellResult.PrivacyWritten,
                answer = executor::neutralAnswer,
            ),
            onFault = { error -> throw AssertionError("shell fault: $error", error) },
        )
        executor.stream = { event -> balance.dispatch(event, BalanceEvent.serializer()) }
        runBlocking { pool.start() }
        val feedExecutor = FeedExecutor(store = FakeStore(), ownAccounts = { emptyList() })
        feedExecutor.scan = { FeedExecutor.ScanAnswer(0) }
        val feed = CoreHost(
            bridge = ActivityFeedCore().asBridge(),
            scope = scope,
            initial = FeedView(),
            serializer = FeedView.serializer(),
            perform = JsonShell.perform(FeedOperation.serializer(), FeedShellResult.serializer(), feedExecutor::perform),
            escapedFailure = JsonShell.escapedFailure(
                FeedOperation.serializer(),
                FeedShellResult.serializer(),
                fallback = FeedShellResult.HapticPlayed,
                answer = feedExecutor::neutralAnswer,
            ),
            onFault = { error -> throw AssertionError("shell fault: $error", error) },
        )
        // The production wiring under test.
        feedFollowsBalance(scope, balance.view) { event -> feed.dispatch(event, FeedEvent.serializer()) }
        feed.dispatch(FeedEvent.SpaceChainsChanged(rows.map { it.chain_id.toInt() }), FeedEvent.serializer())
        balance.dispatch(BalanceEvent.AccountChanged(ACCOUNT), BalanceEvent.serializer())
        feed.dispatch(FeedEvent.AccountSwitched(ACCOUNT), FeedEvent.serializer())
        return World(balance, feed)
    }

    private fun home(balance: BalanceView, feed: FeedView): WalletHomeModel = WalletLive.home(
        WalletFixtures.buildMobileState(WalletScreenState.H1, strings),
        balance,
        feed,
        CurrencyView(code = "USD", committed = true),
        strings,
        chainNames,
        shownAccount = ACCOUNT,
    )

    private val noActivity get() = strings.t("home.emptyNoActivity")

    private fun saysNoActivity(model: WalletHomeModel) =
        model.activitySection.mode == SectionMode.Empty && model.activitySection.empty?.title == noActivity

    /** Every home the two machines drew, sampled on every move of either. */
    private fun drawn(world: World): CopyOnWriteArrayList<Pair<BalanceView, WalletHomeModel>> {
        val frames = CopyOnWriteArrayList<Pair<BalanceView, WalletHomeModel>>()
        scope().launch {
            combine(world.balance.view, world.feed.view) { b, f -> b to f }.collect { (b, f) -> frames += b to home(b, f) }
        }
        return frames
    }

    @Test
    fun `r18-1 no 'No activity yet' while a network is hung, then the unread line, never the claim`() {
        val world = world(hung = true)
        val frames = drawn(world)
        // The hung network's read runs out at the deadline: OP Sepolia is unread.
        runBlocking { withTimeout(20_000) { world.balance.view.first { it.networks_read } } }
        val line = strings.t("home.activityUnreadOne", mapOf("network" to "OP Sepolia"))
        val said = runBlocking {
            withTimeout(10_000) {
                while (frames.none { it.second.activitySection.empty?.title == line }) kotlinx.coroutines.delay(25)
                frames.last { it.second.activitySection.empty?.title == line }.second
            }
        }
        assertEquals("the unread line in the empty state's place", SectionMode.Empty, said.activitySection.mode)
        runBlocking { kotlinx.coroutines.delay(1_500) }
        val claimed = frames.filter { saysNoActivity(it.second) }
        assertTrue(
            "'No activity yet' was drawn while OP Sepolia was unread: ${claimed.map { it.first.networks_read to it.first.unread_chain_ids }}",
            claimed.isEmpty(),
        )
        // While the read was out, the honest surface was the skeleton.
        val beforeRead = frames.filter { !it.first.networks_read }.map { it.second.activitySection.mode }
        assertTrue("frames while the hung read was out", beforeRead.isNotEmpty())
        assertTrue(beforeRead.all { it == SectionMode.Loading })
    }

    @Test
    fun `r18-1 every network read and nothing there - 'No activity yet' is said`() {
        val world = world(hung = false)
        val frames = drawn(world)
        val said = runBlocking {
            withTimeout(20_000) {
                while (frames.none { saysNoActivity(it.second) }) kotlinx.coroutines.delay(25)
                frames.first { saysNoActivity(it.second) }
            }
        }
        assertTrue("said only once the balance's first read was over", said.first.networks_read)
        assertEquals(emptyList<Int>(), said.first.unread_chain_ids)
        assertNotEquals(SectionMode.Loading, said.second.activitySection.mode)
    }

    @Test
    fun `r18-1 the balance's word reaches the feed's wire and the unread network is named, never by its id`() {
        val view = app.getvela.wallet.core.crux.Wire.json.decodeFromString(
            BalanceView.serializer(),
            """{"address":"$ACCOUNT","networks_read":true,"unread_chain_ids":[11155420],"tokens":[]}""",
        )
        val event = app.getvela.wallet.feature.wallet.core.balanceRead(view)
        assertEquals(FeedEvent.BalanceRead(ACCOUNT, read = true, unread_chain_ids = listOf(11155420)), event)
        val wire = app.getvela.wallet.core.crux.Wire.json.encodeToString(FeedEvent.serializer(), event)
        assertTrue(wire, wire.contains("\"type\":\"balance_read\"") && wire.contains("\"unread_chain_ids\":[11155420]"))
        // The core's name for a network this device's lists do not have.
        val feed = FeedView(account = ACCOUNT, unread_chains = listOf(987_654_321), unread_key = "home.activityUnreadOne", unread_network = "Far Chain")
        assertEquals(
            strings.t("home.activityUnreadOne", mapOf("network" to "Far Chain")),
            WalletLive.unreadLine(feed, strings, chainNames),
        )
        val nameless = WalletLive.unreadLine(feed.copy(unread_network = null), strings, chainNames)!!
        assertTrue(nameless, !nameless.contains("987654321"))
    }

    // -- r18-3: a cold start draws no screen before the store is read -------

    private val ann = """{"id":"cred-1","name":"Ann","address":"0x88cCA0EeDbF2C4426110bbFc998F048689266894","public_key_hex":"04ab","created_at_iso":"2026-08-25T10:00:00.000Z","keys":[{"credential_id":"cred-1","public_key_hex":"04ab","name":"Ann"}]}"""

    /**
     * The launch as the app runs it: the real session machine over a real
     * store, the NavHost settling on the wallet [navAfterMs] after the session
     * says Wallet. Every screen the root would draw, in order.
     */
    private fun launch(store: FakeStore, navAfterMs: Long = 150): List<LaunchFront.Screen> = runBlocking {
        val session = app.getvela.wallet.feature.onboarding.core.SessionController(
            app.getvela.wallet.feature.onboarding.core.AccountStore(store),
            scope(),
        )
        val settled = MutableStateFlow(false)
        val screens = CopyOnWriteArrayList<LaunchFront.Screen>()
        val sampler = scope().launch {
            combine(session.view, settled) { s, n -> LaunchFront.screen(s.allowedRoute, expired = false, walletSettled = n) }
                .collect { screens += it }
        }
        session.boot()
        withTimeout(10_000) { session.view.first { it.allowedRoute != SessionRoute.Loading } }
        if (session.view.value.allowedRoute == SessionRoute.Wallet) {
            scope().launch { kotlinx.coroutines.delay(navAfterMs); settled.value = true }
        }
        kotlinx.coroutines.delay(navAfterMs + 300)
        sampler.cancel()
        screens.toList().distinct()
    }

    @Test
    fun `r18-3 a Vela account in front waits only for the store, and no account is Welcome after the ground`() {
        assertEquals(listOf(LaunchFront.Screen.Ground, LaunchFront.Screen.Wallet), launch(FakeStore(mapOf("vela.accounts" to "[$ann]"))))
        assertEquals(listOf(LaunchFront.Screen.Ground, LaunchFront.Screen.Welcome), launch(FakeStore()))
    }

    @Test
    fun `r18-3 the rule - Loading is ground, and the hold is bounded`() {
        assertEquals(LaunchFront.Screen.Ground, LaunchFront.screen(SessionRoute.Loading, expired = true))
        assertEquals(LaunchFront.Screen.Welcome, LaunchFront.screen(SessionRoute.Onboarding, expired = false))
        assertEquals(LaunchFront.Screen.Ground, LaunchFront.screen(SessionRoute.Wallet, expired = false, walletSettled = false))
        assertEquals("bounded", LaunchFront.Screen.Wallet, LaunchFront.screen(SessionRoute.Wallet, expired = true, walletSettled = false))
        assertEquals(LaunchFront.Screen.Wallet, LaunchFront.screen(SessionRoute.Wallet, expired = false))
        assertEquals(2_000L, LaunchFront.HOLD_MS)
    }

    // -- r18-9: no fiat and no currency in the testnet space -----------------

    private val cny = CurrencyView(code = "CNY", rate = 7.1, committed = true)

    /** A currency symbol or code, anywhere in what a surface draws. */
    private val fiatMark = Regex("""[$¥€£₩₹]|\b(USD|CNY|EUR|JPY|GBP|HKD)\b""")

    private fun noFiat(surface: String, drawn: Any?) {
        val text = drawn.toString()
        val found = fiatMark.findAll(text).map { m -> text.substring((m.range.first - 30).coerceAtLeast(0), (m.range.last + 30).coerceAtMost(text.length - 1)) }.toList()
        assertTrue("$surface draws fiat in the testnet space: $found", found.isEmpty())
    }

    @Test
    fun `r18-9 every money surface in the testnet space draws no currency symbol or code`() {
        val testnet = app.getvela.wallet.feature.settings.core.NetworkSpace.Testnet
        assertTrue("the core's word", !testnet.showsFiat && app.getvela.wallet.feature.settings.core.NetworkSpace.Mainnet.showsFiat)
        val was = WalletLive.Money.space
        WalletLive.Money.space = testnet
        try {
            val chain = 5042002
            val names = mapOf(chain to "Arc Testnet")
            val usdc = app.getvela.wallet.feature.wallet.core.BalanceToken(chain_id = chain, symbol = "USDC", name = "USDC", balance = "0.3", decimals = 6, token_address = "0x3600000000000000000000000000000000000000", price_usd = 1.0)
            val balance = BalanceView(
                address = ACCOUNT, display_total_usd = 0.3, tokens = listOf(usdc), last_refreshed_at_ms = 1.0, networks_read = true,
                failed_chain_ids = listOf(11155111),
                unreachable_networks = listOf(app.getvela.wallet.feature.wallet.core.UnreachableNetwork(chain_id = 11155111, last_known = "held", last_seen_usd = 4.2)),
                switcher = app.getvela.wallet.feature.wallet.core.BalanceSwitcherView(open = true, balances = listOf(app.getvela.wallet.feature.wallet.core.BalanceCacheEntry(ACCOUNT, 12.5))),
            )
            val received = app.getvela.wallet.feature.wallet.core.FeedItem(
                id = "r1", direction = app.getvela.wallet.feature.wallet.core.FeedDirection.In, counterparty = "0x3e9b9555EC4b80d0aaf59Da8E956A494ab31692D",
                value = "0.3", symbol = "USDC", decimals = 6, usd_value = 0.3, priced = true, chain_id = chain,
                timestamp = 1_790_000_000.0, day_start_ms = 1_789_948_800_000.0,
            )
            val rows = listOf(
                app.getvela.wallet.feature.wallet.core.FeedRow.Header(id = "day-1", day_start_ms = 1_789_948_800_000.0, timestamp = 1_790_000_000.0),
                app.getvela.wallet.feature.wallet.core.FeedRow.Item(received),
            )
            val feed = FeedView(rows = rows, home_rows = rows, account = ACCOUNT, settled = true)

            // The home: the hero (its figure AND its currency label), the asset rows, Activity.
            val home = WalletLive.home(
                WalletFixtures.buildMobileState(WalletScreenState.H1, strings), balance, feed, cny, strings, names,
                noValue = strings.t(app.getvela.wallet.core.i18n.I18nKeys.NetworkSpace.NO_VALUE), shownAccount = ACCOUNT,
            )
            noFiat("the hero", home.balance)
            noFiat("the asset rows", home.assetRows)
            noFiat("the home's Activity", home.activityGroups)
            // The Activity detail — "≈ $0.30" on Android in R18.
            val txFallback = (app.getvela.wallet.feature.flows.FlowFixtures.build(app.getvela.wallet.feature.flows.FlowState.A2, strings).sheet as app.getvela.wallet.feature.flows.FlowSheet.TxDetail).model
            val detail = app.getvela.wallet.feature.flows.FlowLive.txDetail(txFallback, feed, "r1", strings, names, emptyMap(), WalletLive.Money.of(cny, "en"))
            assertTrue("the detail is drawn", detail != null)
            noFiat("the Activity detail", detail)
            // History.
            val historyFallback = (app.getvela.wallet.feature.flows.FlowFixtures.build(app.getvela.wallet.feature.flows.FlowState.A1, strings).base as app.getvela.wallet.feature.flows.FlowBase.History).model
            noFiat("History", app.getvela.wallet.feature.flows.FlowLive.history(historyFallback, feed, strings, chainNames = names, shownAccount = ACCOUNT).groups)
            // A token's page.
            val tokenFallback = (app.getvela.wallet.feature.flows.FlowFixtures.build(app.getvela.wallet.feature.flows.FlowState.T2, strings).sheet as app.getvela.wallet.feature.flows.FlowSheet.TokenDetail).model
            val token = app.getvela.wallet.feature.flows.FlowLive.tokenDetail(tokenFallback, balance, feed, WalletLive.holdingId(chain, usdc.token_address), names, cny, strings, noValue = true)
            assertTrue("the token page is drawn", token != null)
            noFiat("the token page's facts", token!!.facts)
            // The switcher's rows and total.
            val switcher = WalletLive.accountSwitcher(listOf(ACCOUNT to "Main"), 0, balance.switcher, cny, strings)
            noFiat("the account switcher", switcher)
            // The hero's status sheet and the unreachable list ("last seen …").
            noFiat("the unreachable list", app.getvela.wallet.feature.settings.SettingsLive.unreachable(balance, cny, mapOf(11155111 to "Sepolia"), strings))
            // Send: the pick, the form, the confirm.
            val ctx = app.getvela.wallet.feature.send.SendLive.Context(strings, names, emptyMap(), WalletLive.Money.of(cny, "en"), "Main", ACCOUNT)
            val sendToken = app.getvela.wallet.feature.send.core.SendToken(network = "Arc Testnet", chain_id = chain, symbol = "USDC", balance = "0.3", decimals = 6, price_usd = 1.0)
            val pickFallback = (app.getvela.wallet.feature.flows.FlowFixtures.build(app.getvela.wallet.feature.flows.FlowState.SD1, strings).base as app.getvela.wallet.feature.flows.FlowBase.SendPick).model
            noFiat("Send's pick", app.getvela.wallet.feature.send.SendLive.pick(pickFallback, app.getvela.wallet.feature.send.core.SendView(tokens = listOf(sendToken)), ctx).rows)
            val typed = app.getvela.wallet.feature.send.core.SendView(selected_token = sendToken, amount = "0.1", token_amount = "0.1", confirm_amount = "0.1")
            val confirmFallback = (app.getvela.wallet.feature.flows.FlowFixtures.build(app.getvela.wallet.feature.flows.FlowState.SD3K, strings).base as app.getvela.wallet.feature.flows.FlowBase.SendConfirm).model
            val confirm = app.getvela.wallet.feature.send.SendLive.confirm(confirmFallback, typed, ctx)
            assertEquals("" to false, confirm.subline to confirm.sublineWithheld)
            // The money itself: no figure, no currency named.
            val money = WalletLive.Money.of(cny, "en")
            assertEquals(null, money.fiat(1.0))
            assertEquals("", money.label)
        } finally {
            WalletLive.Money.space = was
        }
        // The mainnet space still prices what it can.
        assertEquals("CN¥7.10", WalletLive.Money.of(cny, "en").fiat(1.0))
    }

    // -- §32 adoption: the fee being signed (r18-5), the test build's refusal (r18-8, r18-18) --

    private val refusedWords get() = strings.t("common.testBuild.productionWriteRefused")

    @Test
    fun `r18-18 a kept key is said by its one cause - offline, the index's silence, the test build's refusal`() {
        fun copy(json: String, online: Boolean = true) = app.getvela.wallet.feature.onboarding.flow.promptCopy(
            app.getvela.wallet.feature.onboarding.core.PromptKind.from(org.json.JSONObject(json)), strings, online,
        )
        val offline = copy("""{"type":"create_failed","detail":"x","key_kept":true,"local":true}""", online = false)
        // A request that never arrived while the device is online: the index's silence, never "offline".
        assertEquals(strings.t("onboarding.create.keyKeptBodyIndex"), copy("""{"type":"create_failed","detail":"x","key_kept":true,"local":true}""", online = true).message)
        val index = copy("""{"type":"create_failed","detail":"x","key_kept":true,"local":false}""")
        val refused = copy("""{"type":"create_failed","detail":"x","key_kept":true,"local":false,"words_key":"common.testBuild.productionWriteRefused"}""")
        assertEquals(strings.t("onboarding.create.keyKeptBodyNetwork"), offline.message)
        assertEquals(strings.t("onboarding.create.keyKeptBodyIndex"), index.message)
        assertEquals(refusedWords, refused.message)
        assertEquals("three causes, three sentences", 3, setOf(offline.message, index.message, refused.message).size)
        assertEquals(strings.t("onboarding.create.keyKeptTitle"), index.title)
        // The executor: a refusal is told to the core as one.
        assertTrue(app.getvela.wallet.core.net.Refusals.of(app.getvela.wallet.feature.onboarding.core.RegistryFailure("challenge: refused", network = false, refused = true)))
        assertTrue(app.getvela.wallet.core.net.Refusals.of(RuntimeException("wrapped", app.getvela.wallet.core.net.ProductionWriteRefused("p256-index-v2.getvela.app"))))
        assertTrue(!app.getvela.wallet.core.net.Refusals.of(app.getvela.wallet.feature.onboarding.core.RegistryFailure("challenge failed: timeout", network = true)))
    }

    companion object {
        const val ACCOUNT = "0x1111111111111111111111111111111111111111"
    }
}
