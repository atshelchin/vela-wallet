package app.getvela.wallet.navigation

import androidx.core.net.toUri
import app.getvela.wallet.core.diagnostics.BugReport
import app.getvela.wallet.core.diagnostics.BugReportUrl
import app.getvela.wallet.core.diagnostics.CrashSheet
import app.getvela.wallet.feature.settings.SettingsPage
import app.getvela.wallet.feature.settings.core.NetOverrideField
import app.getvela.wallet.feature.wallet.core.BalanceToken
import app.getvela.wallet.core.marks.Marks
import app.getvela.wallet.feature.flows.components.ChainFilterSheet
import app.getvela.wallet.feature.flows.components.ChainFilterRow
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import app.getvela.wallet.feature.send.core.FeeTier
import app.getvela.wallet.core.platform.rememberVelaHaptic
import app.getvela.wallet.core.platform.VelaHaptic
import app.getvela.wallet.core.platform.Gallery
import app.getvela.wallet.core.platform.Clipboard
import app.getvela.wallet.feature.wallet.components.IdenticonViewerSheet
import app.getvela.wallet.core.identicon.LocalIdenticonViewer
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.CompositionLocalProvider
import app.getvela.wallet.core.net.NetHealth
import app.getvela.wallet.feature.wallet.components.AccountSwitcherSheet
import app.getvela.wallet.feature.wallet.BalanceStatusKind
import app.getvela.wallet.feature.wallet.BalanceStatusModel
import app.getvela.wallet.feature.flows.ShareCardCapture
import app.getvela.wallet.feature.flows.ShareCardModel
import app.getvela.wallet.feature.send.core.SendExecutor
import app.getvela.wallet.feature.send.core.SendOpenParams
import app.getvela.wallet.feature.wallet.core.PayLink
import kotlinx.coroutines.launch
import androidx.compose.runtime.rememberCoroutineScope
import app.getvela.wallet.feature.settings.core.DeviceStorage
import app.getvela.wallet.feature.send.core.SendTreasuryStatus
import app.getvela.wallet.feature.send.core.SendTreasuryProbe
import app.getvela.wallet.core.format.TimeFormatKey
import app.getvela.wallet.core.format.TextScaleLevel
import app.getvela.wallet.core.format.Formats
import app.getvela.wallet.core.format.NumberFormatKey
import app.getvela.wallet.core.format.DateFormatKey
import app.getvela.wallet.core.diagnostics.VelaLog
import app.getvela.wallet.core.data.NotificationAsk
import app.getvela.wallet.core.data.VelaStore
import app.getvela.wallet.BuildConfig
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.changedToDown
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import app.getvela.wallet.VelaWalletApplication
import app.getvela.wallet.core.data.ThemePreference
import app.getvela.wallet.core.i18n.LocalVelaStrings
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.statusBars
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.rememberLauncherForActivityResult
import app.getvela.wallet.dev.ParallelSpaceHook
import app.getvela.wallet.feature.flows.FlowStep
import app.getvela.wallet.feature.send.core.MtokView
import app.getvela.wallet.feature.flows.AddTokenCallbacks
import app.getvela.wallet.feature.flows.RecipientAction
import app.getvela.wallet.feature.flows.SendCallbacks
import app.getvela.wallet.MainActivity
import app.getvela.wallet.feature.scan.ScanCallbacks
import app.getvela.wallet.feature.scan.LiveScanSurface
import app.getvela.wallet.feature.send.core.BatchUnit as WireBatchUnit
import app.getvela.wallet.feature.send.SendLive
import app.getvela.wallet.feature.send.core.SendAccountRef
import app.getvela.wallet.feature.send.core.SendAlertKind
import app.getvela.wallet.feature.send.core.SendAmountWarning
import app.getvela.wallet.feature.send.core.SendDisplayContext
import app.getvela.wallet.feature.send.core.SendStage
import app.getvela.wallet.feature.send.core.SendTxStatus
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.feature.signing.SigningFixtures
import app.getvela.wallet.feature.signing.SigningScreenState
import app.getvela.wallet.feature.signing.withIdentity as withSignerIdentity
import app.getvela.wallet.feature.onboarding.OnboardingIntent
import app.getvela.wallet.feature.onboarding.OnboardingViewModel
import app.getvela.wallet.feature.onboarding.ThemeSettingsSheet
import app.getvela.wallet.feature.onboarding.WelcomeScreen
import app.getvela.wallet.feature.onboarding.WelcomeViewModel
import app.getvela.wallet.feature.onboarding.core.KeyMethod
import app.getvela.wallet.feature.onboarding.core.SessionRoute
import app.getvela.wallet.feature.agent.AgentApprovalDialog
import app.getvela.wallet.feature.agent.AgentCapsule
import app.getvela.wallet.feature.agent.AgentPage
import app.getvela.wallet.feature.agent.AgentStore
import app.getvela.wallet.feature.agent.LocalAgentStore
import app.getvela.wallet.feature.onboarding.core.SessionView
import org.json.JSONArray
import org.json.JSONObject
import app.getvela.wallet.feature.onboarding.flow.CableQrSheet
import app.getvela.wallet.feature.signing.trustedsigner.TrustedSignerChannel
import app.getvela.wallet.feature.onboarding.flow.CreateFlowScreen
import app.getvela.wallet.feature.onboarding.flow.FlowSheet
import app.getvela.wallet.feature.onboarding.flow.InsertKeySheet
import app.getvela.wallet.feature.onboarding.flow.LocationAskSheet
import app.getvela.wallet.feature.onboarding.flow.SignInMethodSheet
import app.getvela.wallet.feature.onboarding.flow.SignOutSheet
import app.getvela.wallet.feature.onboarding.flow.UsbPinDialog
import app.getvela.wallet.feature.onboarding.flow.UsbTouchIndicator
import app.getvela.wallet.feature.onboarding.flow.UsbWalletPicker
import app.getvela.wallet.feature.onboarding.placeholder.ImportPlaceholderScreen
import androidx.activity.compose.BackHandler
import androidx.activity.compose.ReportDrawnWhen
import app.getvela.wallet.feature.flows.FlowFixtures
import app.getvela.wallet.feature.flows.FlowHost
import app.getvela.wallet.core.designsystem.motion.flowMotion
import app.getvela.wallet.feature.flows.gallery.FlowGalleryScreen
import app.getvela.wallet.feature.flows.WalletFlowEntry
import app.getvela.wallet.feature.flows.rememberFlowNavState
import app.getvela.wallet.feature.settings.SettingsActions
import app.getvela.wallet.feature.settings.SettingsFixtures
import app.getvela.wallet.feature.send.RelayReport
import app.getvela.wallet.feature.send.RelayReportSheet
import app.getvela.wallet.feature.send.core.SendRelayReport
import app.getvela.wallet.feature.settings.SettingsLive
import app.getvela.wallet.feature.settings.SettingsOverlay
import app.getvela.wallet.feature.settings.core.NetEndpointField
import app.getvela.wallet.feature.settings.SettingsRoute
import app.getvela.wallet.feature.settings.SettingsScreenState
import app.getvela.wallet.feature.settings.gallery.SettingsGalleryScreen
import app.getvela.wallet.feature.flows.FlowBase
import app.getvela.wallet.feature.flows.FlowState
import app.getvela.wallet.feature.flows.FlowLive
import app.getvela.wallet.feature.flows.ReceiveStandingBody
import app.getvela.wallet.feature.flows.components.FlowScaffold
import app.getvela.wallet.feature.wallet.core.ReceiveStanding
import app.getvela.wallet.feature.flows.FlowScreenModel
import app.getvela.wallet.feature.flows.FlowSheet
import app.getvela.wallet.feature.settings.core.NetView
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.settings.core.CurrencyView
import app.getvela.wallet.feature.wallet.core.BalanceView
import app.getvela.wallet.feature.wallet.core.FeedView
import app.getvela.wallet.feature.wallet.core.PaymentRequestView
import app.getvela.wallet.feature.wallet.WalletFixtures
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.wallet.WalletScreen
import app.getvela.wallet.feature.wallet.WalletRescue
import app.getvela.wallet.feature.wallet.components.WalletRescueSheet
import app.getvela.wallet.feature.wallet.WalletScreenState
import app.getvela.wallet.feature.wallet.components.VelaTab
import app.getvela.wallet.feature.wallet.gallery.GalleryScreen
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.delay
import androidx.compose.runtime.produceState

object VelaDestinations {
    const val WELCOME = "welcome"
    const val CREATE = "create"
    const val IMPORT = "import"

    // Spec 015: fixture-driven wallet home + preview gallery (research D4).
    const val WALLET = "wallet"
    const val GALLERY = "gallery"

    /**
     * Spec 021: the wallet-flow preview gallery. The flows THEMSELVES are not
     * destinations — they are a stack inside [WALLET], because they are still
     * fixtures and a `composable(...)` per state would put them in the app's
     * real back stack and let `vela.startDestination` launch one.
     */
    const val FLOWS_GALLERY = "flows-gallery"
    // Spec 023: the settings screen a signed-in person reaches from the tab bar,
    // plus its preview gallery.
    const val SETTINGS = "settings"
    const val SETTINGS_GALLERY = "settings-gallery"

    /** The signing sheet's state gallery (spec 022's CS canon, and the wallet's own backup). */
    const val SIGNING_GALLERY = "signing-gallery"

    /** Spec 110's boards (`SignThisGalleryScreen`, `vela.signthisBoard`). */
    const val SIGNTHIS_GALLERY = "signthis-gallery"

    /** Routes the `vela.startDestination` intent extra may select. */
    val ALL = setOf(
        WELCOME,
        CREATE,
        IMPORT,
        WALLET,
        GALLERY,
        FLOWS_GALLERY,
        SETTINGS,
        SETTINGS_GALLERY,
        SIGNING_GALLERY,
        SIGNTHIS_GALLERY,
    )
}

@Composable
fun VelaNavHost(
    darkTheme: Boolean,
    themePreference: ThemePreference,
    onThemeSelected: (ThemePreference) -> Unit,
    startDestination: String = VelaDestinations.WELCOME,
    startFlowState: String? = null,
    settingsState: String? = null,
    settingsDark: Boolean? = null,
    /** The signing gallery's first state (`vela.signingState`, debug builds). */
    signingState: String? = null,
    /** Spec 110's board (`vela.signthisBoard`, debug builds). */
    signthisBoard: String? = null,
) {
    val navController = rememberNavController()
    val context = LocalContext.current
    val application = context.applicationContext as VelaWalletApplication
    val session by application.container.session.view.collectAsStateWithLifecycle()
    // §18 item 2: stored account records this device cannot read (kept as stored).
    val storedUnreadable by app.getvela.wallet.feature.onboarding.core.AccountStore.unreadable.collectAsStateWithLifecycle()
    val activeLabel = session.activeName
    val onboarding: OnboardingViewModel = viewModel()

    // The keys this device's own record gives the account in front, read as
    // the account comes to the front — before anybody can open Settings — and
    // from the record alone: `deviceOnly` asks no chain. Settings opens its
    // keys block on these rows, so the block has its final height on its
    // first frame instead of growing when the registry answers (device walk,
    // 2026-10-11). Kept with the address it was read for: another account's
    // rows are never shown under this one.
    var deviceKeys by remember { mutableStateOf<Pair<String, app.getvela.wallet.feature.settings.core.WalletKeys.Result>?>(null) }
    // r10 follow-up (core §10.5): the account's name beside the keys is the one
    // every screen shows for it (`activeLabel`, the published name) — a key row
    // never repeats what the header says.
    LaunchedEffect(session.address, activeLabel) {
        val address = session.address
        if (address.isBlank()) return@LaunchedEffect
        val device = application.container.deviceKeysOf(address)
        deviceKeys = address to application.container.walletKeys.deviceOnly(device, application.container.signInCredentialOf(address), activeLabel)
    }

    // r9-4: a scanned (or shared) text read by the core's link reading
    // before it is anyone's recipient (`ScannedLink`): a payment request to
    // `/pay`. `true` when it went there ([closeScanner] first); `false`: Send
    // reads it.
    fun routeScanned(text: String, closeScanner: () -> Unit): Boolean =
        when (val route = app.getvela.wallet.feature.wallet.core.ScannedLink.route(text)) {
            is app.getvela.wallet.feature.wallet.core.ScannedLink.Route.Pay -> {
                VelaLog.event("paylink", "scanned")
                closeScanner()
                application.container.pendingPayLink.value = android.net.Uri.parse(route.link)
                true
            }
            is app.getvela.wallet.feature.wallet.core.ScannedLink.Route.Send -> false
        }

    /**
     * A tab tapped on a route pushed over the wallet (设置). The wallet is
     * reached by leaving the route, so the stack never grows past wallet + one.
     *
     * `popBackStack(WALLET, …)` and not a bare `popBackStack()`: the bare one
     * pops whatever is on top, and a second tap during the exit fade — the
     * fading screen still takes taps — popped the WALLET itself and left an
     * empty NavHost. That is the blank app under the parallel-space badge
     * (device-found 2026-09-12); with predictive back moving the task to the
     * back rather than finishing, only a swipe-kill got out of it.
     */
    val selectFromPushed: (VelaTab) -> Unit = { tab ->
        when (tab) {
            VelaTab.Wallet -> navController.popBackStack(VelaDestinations.WALLET, inclusive = false)
            VelaTab.Settings -> navController.swapOverWallet(VelaDestinations.SETTINGS)
        }
    }

    // The AI agent (spec 103, spec 104 phase 7): what only this host can do
    // for it — say which page is in front, open a screen, open a send. The
    // screens a route keeps (an asset, a record) are left for that route to
    // take (`AgentStore.detail`).
    val agent = application.container.agent
    DisposableEffect(navController) {
        agent.page = AgentPage(
            name = {
                val now = application.container.session.view.value
                if (now.allowedRoute != SessionRoute.Wallet || now.address.isBlank()) {
                    "welcome"
                } else {
                    when (navController.currentDestination?.route) {
                        VelaDestinations.SETTINGS -> "settings"
                        else -> "wallet"
                    }
                }
            },
            show = { screen ->
                if (application.container.session.view.value.allowedRoute != SessionRoute.Wallet) {
                    "nobody is signed in"
                } else {
                    when (screen.optString("type")) {
                        "home", "asset", "activity", "receive" -> {
                            navController.popBackStack(VelaDestinations.WALLET, inclusive = false)
                            agent.detail.value = screen
                            null
                        }
                        "settings" -> {
                            application.container.pendingSettingsPage.value =
                                agentSettingsPage(screen.optString("page").takeIf { !screen.isNull("page") })
                            navController.swapOverWallet(VelaDestinations.SETTINGS)
                            null
                        }
                        else -> "the wallet has no such screen"
                    }
                }
            },
            openSend = { params ->
                // As every entry into Send: the wallet in front, the flow
                // entered, the open taking what was handed in.
                application.container.pendingSendParams.value = params
                application.container.pendingFlow.value = WalletFlowEntry.Send
                navController.popBackStack(VelaDestinations.WALLET, inclusive = false)
            },
        )
        onDispose { agent.page = null }
    }

    // Credential Manager raises system UI, which needs an Activity — not the
    // application context the ViewModel was constructed with.
    val strings = LocalVelaStrings.current
    LaunchedEffect(context, strings) {
        onboarding.attach(context, strings)
        // Spec 043: the send path signs with the same ceremony sign-in uses.
        application.container.passkeySigner = onboarding.signer()
    }

    /**
     * The route guard.
     *
     * `allowed_route` is the core's ruling about WHAT is allowed; when to move is
     * this host's call, and it moves only for the two settled routes. `loading`
     * is deliberately not navigated to: the launch animation is already covering
     * this frame, and bouncing to a spinner route and back would make a cold
     * start flicker through three screens.
     *
     * The developer routes are exempt. They are reached by an intent extra that
     * release builds never receive, and a guard that yanked the gallery back to
     * onboarding would make every fixture screen unreachable on a device with no
     * wallet — which is every device the gallery is useful on.
     */
    LaunchedEffect(session.allowedRoute, startDestination) {
        if (startDestination !in DEVELOPER_ROUTES) {
            when (session.allowedRoute) {
                SessionRoute.Wallet -> {
                    // The flow ended in a wallet, so the machine that built it
                    // is done — the other real end, beside the exit affordance.
                    onboarding.disposeCreate()
                    navController.navigateSingleTop(VelaDestinations.WALLET)
                }
                // NOT while a create is in flight.
                //
                // `Onboarding` is where somebody building a wallet already IS,
                // so this branch has nothing to correct for them — but it fires
                // again whenever this host re-enters composition (an activity
                // relaunch does that, and plugging in a USB security key
                // relaunches the activity). It then cleared the back stack down
                // to Welcome, taking the create screen and its live ceremony
                // with it: the person watched the app walk out of the flow they
                // were three keys into (device-found 2026-08-26).
                SessionRoute.Onboarding ->
                    if (onboarding.createView == null) {
                        navController.navigateSingleTop(VelaDestinations.WELCOME)
                    }
                SessionRoute.Loading -> Unit
            }
        }
    }

    /**
     * The onboarding hand-off, which the route guard above CANNOT see.
     *
     * `allowed_route` is a DERIVED value — `Wallet` the moment any account is
     * held — so it is `Wallet` before and after a person with a wallet builds a
     * second one. The guard is keyed on that value, and a key that does not
     * change does not re-run the effect: the 进入钱包 button completed the
     * hand-off (`complete_onboarding` answers in a millisecond) and nothing
     * navigated. Worse, the create view reports `Completing` as `Created`, so
     * the Done screen could not show that anything had happened either — the
     * person taps a live button that does nothing, concludes the wallet failed,
     * and builds another one (device-found 2026-09-18: eleven taps, then a
     * third wallet).
     *
     * `finished` is the EVENT the value cannot carry: set once when the
     * onboarding core hands over, consumed here. `OnboardingViewModel` has
     * always written it and always exposed `consumeFinished()` — its own
     * comment says "the host navigates and clears it" — and no host ever did.
     */
    LaunchedEffect(onboarding.finished, startDestination) {
        if (onboarding.finished && startDestination !in DEVELOPER_ROUTES) {
            // Only where the core agrees there is somewhere to go. A hand-off
            // whose session has not settled on `Wallet` is the route guard's
            // business, not this one's.
            if (session.allowedRoute == SessionRoute.Wallet) {
                onboarding.disposeCreate()
                navController.navigateSingleTop(VelaDestinations.WALLET)
            }
            onboarding.consumeFinished()
        }
    }

    // Phase 3: no wallet left on this device (signed out, erased) — the
    // home-screen widget forgets the figure it was showing.
    val widgetAppContext = LocalContext.current.applicationContext
    LaunchedEffect(session.allowedRoute) {
        if (session.allowedRoute == SessionRoute.Onboarding &&
            app.getvela.wallet.core.widget.BalanceWidgetSnapshot.clear(widgetAppContext)
        ) {
            app.getvela.wallet.core.widget.VelaBalanceWidget.refresh(widgetAppContext)
        }
    }

    // Phase 3: a launcher shortcut, the Scan tile or text shared into Vela
    // asked for the wallet. Brought in front once the session knows there is
    // one (the wallet route then enters the flow, or reads the shared text);
    // with no wallet there is nothing to send from, and the ask is dropped.
    val pendingLaunch by application.container.pendingLaunch.collectAsStateWithLifecycle()
    val pendingShare by application.container.pendingShare.collectAsStateWithLifecycle()
    LaunchedEffect(pendingLaunch, pendingShare, session.allowedRoute) {
        if (pendingLaunch == null && pendingShare == null) return@LaunchedEffect
        if (startDestination in DEVELOPER_ROUTES) return@LaunchedEffect
        when (session.allowedRoute) {
            SessionRoute.Loading -> Unit
            SessionRoute.Onboarding -> {
                VelaLog.event("launch", "dropped: no wallet yet")
                application.container.pendingLaunch.value = null
                application.container.pendingShare.value = null
            }
            SessionRoute.Wallet -> {
                navController.popBackStack(VelaDestinations.WALLET, inclusive = false)
                pendingLaunch?.let { flow ->
                    application.container.pendingFlow.value = launchFlowEntry(flow)
                    application.container.pendingLaunch.value = null
                }
            }
        }
    }

    // Spec 105: the testnet space's bar over every route, in the flow of the
    // layout — it takes the status bar's inset, and the routes under it lay
    // out as if the bar were the top of the screen (their `statusBarsPadding`
    // sees the inset consumed). The mainnet space draws nothing here.
    val space by application.container.networkSpace.space.collectAsStateWithLifecycle()
    val spaceSwitcherOpen by application.container.networkSpace.switcherOpen.collectAsStateWithLifecycle()
    // Spec 110 D14: while Recovery mode is on, a standing mark says so — and
    // that SignThis is back once it answers again; it opens the setting.
    val recoveryMarkRp by app.getvela.wallet.feature.settings.RecoveryMode.rpId.collectAsStateWithLifecycle()
    val recoveryChecks by app.getvela.wallet.feature.signing.signthis.SignThisChecks.state.collectAsStateWithLifecycle()
    LaunchedEffect(recoveryMarkRp) { if (recoveryMarkRp != null) app.getvela.wallet.feature.signing.signthis.SignThisChecks.prime() }
    Column {
    if (space.testnet) {
        app.getvela.wallet.feature.wallet.components.NetworkSpaceBar(
            onClick = { application.container.networkSpace.switcherOpen.value = true },
        )
    }
    app.getvela.wallet.feature.signing.signthis.RecoveryModeMark(
        strings = LocalVelaStrings.current,
        rpId = recoveryMarkRp,
        back = recoveryChecks.reminder.signthisAnswers,
        topInset = !space.testnet,
    )
    val settle = application.container.networkSpace.settle
    Box(
        modifier = Modifier
            .weight(1f)
            .then(if (space.testnet || recoveryMarkRp != null) Modifier.consumeWindowInsets(WindowInsets.statusBars) else Modifier)
            // Spec 105: a touch that starts just after a switch of space is
            // the switch's (a double tap's second), not the rebuilt screen's.
            // Consumed before any control below sees it.
            .pointerInput(settle) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(androidx.compose.ui.input.pointer.PointerEventPass.Initial)
                        if (event.changes.any { it.changedToDown() } &&
                            settle.blocks()
                        ) {
                            VelaLog.event("network.space", "touch held back after the switch")
                            event.changes.forEach { it.consume() }
                        }
                    }
                }
            },
    ) {
    // Spec 048: the identicon viewer, hosted once — every artwork drawn from an
    // address opens it (see IdenticonImage.tappable), so twelve screens do not
    // each carry a sheet of their own.
    var identiconViewer by remember { mutableStateOf<String?>(null) }
    // Spec 102 D4: the send confirm is on screen — a send's hand-off card is
    // drawn there, in its button's place, and not as a sheet over it.
    var sendConfirmUp by remember { mutableStateOf(false) }
    // r10 follow-up (core §9.4): the home's and the history's scroll reach
    // the activity feed's quiet period — a scan waits out a gesture.
    val listGesture = remember(application) { { on: Boolean -> application.container.walletIfBuilt()?.interacting(on); Unit } }
    CompositionLocalProvider(
        LocalIdenticonViewer provides { seed -> identiconViewer = seed },
        LocalAgentStore provides agent,
        app.getvela.wallet.core.designsystem.motion.LocalListGesture provides listGesture,
    ) {
        NavHost(
            navController = navController,
            startDestination = startDestination,
            enterTransition = { if (betweenTabs()) EnterTransition.None else fadeIn(tween(ROUTE_FADE_MS)) },
            exitTransition = { if (betweenTabs()) ExitTransition.None else fadeOut(tween(ROUTE_FADE_MS)) },
        ) {
            composable(VelaDestinations.WELCOME) {
                val welcome: WelcomeViewModel = viewModel()
                var showSignInMethods by rememberSaveable { mutableStateOf(false) }
                WelcomeScreen(
                    darkTheme = darkTheme,
                    signingIn = onboarding.loginView.busy,
                    accountsUnreadable = app.getvela.wallet.feature.onboarding.StoredAccountsNotice.shown(
                        session.accountsUnreadable,
                        storedUnreadable,
                    ),
                    onIntent = { intent ->
                        when (intent) {
                            // PUSHED, not swapped: `navigateSingleTop` clears the
                            // back stack down to and including the start
                            // destination, which is right for the session guard's
                            // jumps and wrong here — it left the create flow as the
                            // only entry, so its own back affordance had nothing to
                            // pop and did nothing at all (device-found 2026-08-25).
                            OnboardingIntent.CreateWallet ->
                                navController.push(VelaDestinations.CREATE)
                            // Signing in offers the same three places creating
                            // does — the picker opens, and the chosen place runs
                            // the "who are you?" ceremony; "Use a trusted signing
                            // page" signs in on a saved page (spec 102).
                            OnboardingIntent.RecoverWallet -> showSignInMethods = true
                        }
                    },
                    onLongPressLogo = welcome::showSettings,
                )
                if (showSignInMethods) {
                    val pagesView by onboarding.signingPages.collectAsStateWithLifecycle()
                    val pageChecks by onboarding.signerChecks.collectAsStateWithLifecycle()
                    val signInStrings = LocalVelaStrings.current
                    SignInMethodSheet(
                        onPick = { method, page, address ->
                            showSignInMethods = false
                            onboarding.beginSignIn(method, page, address)
                        },
                        onDismiss = { showSignInMethods = false },
                        ownPage = remember(pagesView, pageChecks, signInStrings) {
                            app.getvela.wallet.feature.onboarding.flow.OwnPageModel.of(pagesView, onboarding::signerLine, signInStrings, onboarding::signerToTrust)
                        },
                        onOpenPages = onboarding::checkSigningPages,
                        onAddPage = onboarding::addSigningPage,
                        onTrustPage = onboarding::trustSigningPage,
                    )
                }
                if (welcome.settingsSheetVisible) {
                    ThemeSettingsSheet(
                        current = themePreference,
                        onSelect = onThemeSelected,
                        onDismiss = welcome::hideSettings,
                    )
                }
            }

            composable(VelaDestinations.CREATE) {
                CreateFlowScreen(
                    model = onboarding,
                    // Leaving the flow, which is a different event from the screen
                    // leaving composition — see the DisposableEffect in
                    // CreateFlowScreen. The machine holds drafted passkeys, so it is
                    // dropped HERE, where somebody actually said they were done.
                    onExit = {
                        onboarding.disposeCreate()
                        navController.popUnlessRoot()
                    },
                    onOpenPrivacy = { context.openUrl(PRIVACY_URL) },
                    onOpenTerms = { context.openUrl(TERMS_URL) },
                )
            }

            composable(VelaDestinations.IMPORT) {
                ImportPlaceholderScreen(
                    darkTheme = darkTheme,
                    onBack = { navController.popUnlessRoot() },
                )
            }

            composable(VelaDestinations.WALLET) {

                val strings = LocalVelaStrings.current
                val shownAddress = session.address
                val shownName = activeLabel
                // Fixture-driven still (spec 015 FR-005) apart from the two things
                // that identify the wallet — its address and its name, both now the
                // real ones. A home screen showing a fixture address after a real
                // create would be the app telling the person their money is
                // somewhere it is not; a fixture NAME over their own address and
                // identicon told them they were signed in as somebody else
                // (device-found 2026-08-26).
                // The chain-select sheet used to open from the header's network
                // pill; the pill is gone (founder call, 2026-08-26 — it cost the
                // name and address their width), and with it this screen's H8
                // state. The sheet keeps its fixtures for the gallery.
                val model = remember(strings, shownAddress, shownName) {
                    WalletFixtures.buildMobileState(WalletScreenState.H1, strings)
                        .withAddress(shownAddress).withName(shownName)
                }
                // Spec 021: Receive / Send / Activity / Assets, as pushed screens
                // inside this route. The system Back unwinds the flow stack before
                // it leaves the wallet — on a phone that is the most common way out
                // of a flow, and losing the whole wallet from four screens deep is
                // not what the gesture means.
                // The holdings are this person's own from spec 041; the activity
                // feed and the flows are still fixtures until phases 5 and 6.
                val wallet = application.container.wallet
                val balances by wallet.balances.collectAsStateWithLifecycle()
                val feed by wallet.feed.collectAsStateWithLifecycle()
                // Spec 047: the header's account switcher (the founder, 2026-09-12).
                var switcherOpen by remember { mutableStateOf(false) }
                // Spec 092 (F08): the status line's rescue, as ONE sheet over the
                // wallet — never Settings. SR6 lists every network the wallet cannot
                // reach; a row's 修复 swaps it to that network's SR2 (the URL typed
                // until saved, and whether a save went out — its probe then says
                // "restored"); SR3 is the breakdown when none is down.
                var rescue by remember { mutableStateOf(WalletRescue()) }
                var rpcDraft by remember { mutableStateOf<String?>(null) }
                var rpcSaved by remember { mutableStateOf(false) }
                fun moveRescue(next: WalletRescue) {
                    when (rescue.listEdge(next)) {
                        WalletRescue.ListEdge.Opened -> wallet.unreachableListOpened()
                        WalletRescue.ListEdge.Closed -> wallet.unreachableListClosed()
                        null -> Unit
                    }
                    if (next.chainId != rescue.chainId) {
                        rpcDraft = null
                        rpcSaved = false
                    }
                    rescue = next
                }
                // The row's override fields are loaded on expand, as the network page does.
                LaunchedEffect(rescue.chainId) { rescue.chainId?.let { application.container.settings.expandOverride(it) } }
                // Leaving the wallet with the list up stops its re-reads too.
                DisposableEffect(Unit) {
                    onDispose { if (rescue.listOpen) wallet.unreachableListClosed() }
                }
                val manageTokens by wallet.manageTokens.collectAsStateWithLifecycle()
                // The display currency the person chose, and the rate that makes it
                // showable. Without a rate the core leaves the figure in dollars.
                val currency by application.container.settings.currency.collectAsStateWithLifecycle()
                // Spec 105: the space in front's networks — receive, the chain
                // filter and the assets' names are that space's alone.
                val networks by application.container.spaceNetworks.collectAsStateWithLifecycle()
                // r17-4: both spaces' networks — a network the space does not list is named from the whole list.
                val allNetworks by application.container.settings.networks.collectAsStateWithLifecycle()
                // r18-9: the core's word for whether the space in front shows fiat.
                val noValue = !space.showsFiat
                val chainNames = remember(networks.networks) {
                    networks.networks.associate { it.chain_id.toInt() to it.display_name }
                }
                // Perf (r10 follow-up): the history's rows, kept built on a background
                // thread for the feed as it stands — opening the history draws them
                // instead of building 200 rows inside its first frame. The day keys
                // it too, so "Today" moves at midnight.
                val historyDay = System.currentTimeMillis() / 86_400_000L
                val historyPrebuilt by produceState<HistoryPrebuilt?>(null, feed, strings, chainNames, historyDay) {
                    val f = feed
                    val s = strings
                    val names = chainNames
                    value = withContext(Dispatchers.Default) {
                        HistoryPrebuilt(f, s, names, WalletLive.activity(f, s, System.currentTimeMillis(), names))
                    }
                }
                // r9-15: each network's own coin (Arc's is USDC), from the settings rows.
                // Both spaces' rows: the core's own symbol for every network the
                // wallet has (built-in ones from `BUILTIN_CHAINS`), so no screen
                // keeps a table of its own.
                val nativeSymbols = remember(allNetworks.networks) {
                    allNetworks.networks.associate { it.chain_id.toInt() to it.native_symbol }
                }
                LaunchedEffect(shownAddress) {
                    if (shownAddress.isEmpty()) return@LaunchedEffect
                    // ORDER MATTERS. The pool asks the network machine which
                    // endpoints a chain has, so a fetch dispatched before that
                    // machine has read storage finds no chains at all and settles
                    // with nothing — silently, and with no second chance, because
                    // nothing re-triggers when the list later arrives.
                    val settings = application.container.settings
                    settings.startNetworks()
                    settings.networks.first { it.loaded }
                    // Spec 105: and the space read, so the first round reads
                    // the right networks and the right saved total.
                    application.container.networkSpace.ready()
                    // The hero is a money figure, and which currency it is in is
                    // this machine's answer. Refreshed here rather than only on the
                    // settings screen, because somebody who never opens settings
                    // still has a display currency — and until this runs the core
                    // has no rate and the wallet shows dollars.
                    settings.refreshCurrency()
                    wallet.open(shownAddress)
                }

                // Spec 048: the 全部网络 pill and the SD1 class chips are shell render
            // state (as on the web); the feed machine is told the chain, the asset
            // and send lists narrow themselves; a sweep's pinned chain wins.
            var classFilter by rememberSaveable { mutableStateOf("all") }
            var chainFilter by rememberSaveable { mutableStateOf<Int?>(null) }
            var chainSheetOpen by remember { mutableStateOf(false) }
            // Spec 048: a token detail's 收款 — that asset, applied once the receive flow has started the request machine.
            var pendingReceiveAsset by remember { mutableStateOf<ReceiveAssetPick?>(null) }
            val haptic = rememberVelaHaptic()
            val explorers = remember(networks.networks) { networks.networks.associate { it.chain_id.toInt() to it.explorer_url } }
            if (chainSheetOpen) {
                ChainFilterSheet(
                    title = strings.t(I18nKeys.Wallet.ALL_NETWORKS),
                    allLabel = strings.t(I18nKeys.Wallet.ALL_NETWORKS),
                    rows = networks.networks.map { ChainFilterRow(it.chain_id.toInt(), it.display_name, Marks.chainLogo(it.chain_id.toInt()), WalletLive.badge(it.chain_id)) },
                    selected = chainFilter,
                    onPick = { id ->
                        chainFilter = id
                        wallet.filterChain(id)
                        haptic(VelaHaptic.Select)
                        chainSheetOpen = false
                    },
                    onDismiss = { chainSheetOpen = false },
                )
            }
            val flows = rememberFlowNavState()
            // Phase 3: the flow in front follows a held back gesture, and a
            // level entered settles in from its side — still under "Remove animations".
            val flowBack = app.getvela.wallet.core.designsystem.motion.rememberPredictiveBackState()
            val reducedMotion = app.getvela.wallet.core.designsystem.motion.rememberReducedMotion()
            // Spec 048: a flow another route asked for (an agent's send, a
            // launcher shortcut) opens once the wallet is back on top. Entered first, cleared after —
            // clearing the trigger first would cancel this very effect.
            val pendingFlow by application.container.pendingFlow.collectAsStateWithLifecycle()
            LaunchedEffect(pendingFlow) {
                val entry = pendingFlow ?: return@LaunchedEffect
                VelaLog.event("flows", "pending flow", "entry" to entry.name, "top" to flows.top?.name)
                val sendWasOpen = flows.top in SEND_STATES
                flows.enter(entry)
                // Phase 3 (device-found): the Scan tile over a Send already open —
                // that Send does not open again, so its scanner opens on it now.
                if (entry == WalletFlowEntry.Scan && sendWasOpen) application.container.send.openScanner()
                application.container.pendingFlow.value = null
            }
            // Phase 3: an address or an `ethereum:` request shared into Vela —
            // read by Send as its own scanner's would be (`scan_resolved`): now
            // when Send is open, else parked for the Send it opens (no camera).
            val sharedPayment by application.container.pendingShare.collectAsStateWithLifecycle()
            LaunchedEffect(sharedPayment) {
                val text = sharedPayment ?: return@LaunchedEffect
                VelaLog.event("share", "payment", "top" to flows.top?.name)
                // r9-4: a `/pay` link shared in goes where it is for — read by
                // the core first, as a scan is.
                if (routeScanned(text, closeScanner = { if (flows.top in SEND_STATES) flows.close() })) {
                    application.container.pendingShare.value = null
                    return@LaunchedEffect
                }
                application.container.paymentHandOff.scan(
                    text = text,
                    sendOpen = flows.top in SEND_STATES,
                    scanNow = { application.container.send.scanned(it) },
                    enterScanner = { flows.enter(WalletFlowEntry.Send) },
                )
                application.container.pendingShare.value = null
            }
            // A flow's own button sits low on its page: the agent's capsule
            // floats above it while one is up.
            LaunchedEffect(flows.top) { agent.flowOpen.value = flows.top != null }
            DisposableEffect(Unit) { onDispose { agent.flowOpen.value = false } }
            // The AI agent's screen (spec 103): an asset, an activity record,
            // a network's code — opened once the wallet is in front.
            val agentDetail by agent.detail.collectAsStateWithLifecycle()
            LaunchedEffect(agentDetail) {
                val screen = agentDetail ?: return@LaunchedEffect
                when (screen.optString("type")) {
                    "home" -> flows.close()
                    "asset" -> flows.enter(
                        WalletFlowEntry.TokenDetail,
                        WalletLive.holdingId(screen.optInt("chain_id"), screen.optString("token").takeIf { !screen.isNull("token") && it.isNotEmpty() }),
                    )
                    "activity" -> flows.enter(WalletFlowEntry.TxDetail, screen.optString("id"))
                    "receive" -> {
                        flows.enter(WalletFlowEntry.Receive)
                        if (screen.has("chain_id") && !screen.isNull("chain_id")) {
                            application.container.settings.networks.value.networks
                                .firstOrNull { it.chain_id.toInt() == screen.optInt("chain_id") }
                                ?.let { row ->
                                    pendingReceiveAsset = ReceiveAssetPick(row.chain_id.toInt(), null, row.native_symbol, 18, row.display_name)
                                    flows.push(FlowStep.ReceiveQr)
                                }
                        }
                    }
                    else -> return@LaunchedEffect
                }
                agent.detail.value = null
            }
                val scope = rememberCoroutineScope()
                // Spec 047 FR-006, under the manifest's rule (no ACCESS_NETWORK_STATE:
                // "offline" is what the calls did, not what the radio claims): three
                // calls in a row that never reached a server, from at least two
                // chains, with nothing answered for ten seconds — cleared by the
                // first answered one. The core's `netHealthStep` (spec 082 RE3,
                // RJ14), fed per chain by the pool: one chain down is its own
                // notice, and never flaps this refresh (G53). Coming
                // back refreshes what went stale meanwhile and asks again for the
                // logos a bad minute lost (RE10).
                val online by NetHealth.online.collectAsStateWithLifecycle()
                var wasOffline by remember { mutableStateOf(false) }
                LaunchedEffect(online) {
                    if (!online) {
                        wasOffline = true
                        // r14-3: "Offline" is said only while it is true. Only an
                        // answered call says the way back, so while the home says
                        // it, a read goes out every so often — never "Offline"
                        // standing over a device whose network came back until
                        // someone pulls to refresh.
                        while (true) {
                            kotlinx.coroutines.delay(app.getvela.wallet.core.net.NetHealth.OFFLINE_PROBE_MS)
                            wallet.refresh()
                        }
                    } else if (wasOffline) {
                        wasOffline = false
                        wallet.refresh()
                        app.getvela.wallet.core.marks.LogoMisses.clearTransient()
                    }
                }
                // Who the send is for and the money it shows — one definition for
                // the open below and for a payment request that re-opens a Send
                // already on screen.
                fun sendAccount() = SendAccountRef(
                    id = shownAddress,
                    address = shownAddress,
                    name = shownName,
                )
                fun sendDisplay(): SendDisplayContext {
                    val money = WalletLive.Money.of(currency, strings.language)
                    return SendDisplayContext(
                        // r18-9 (§29 adoption): the Send machine applies the space itself.
                        space = space.wire,
                        code = money.code,
                        rate = currency.rate?.takeIf { currency.committed && it.isFinite() && it > 0.0 },
                        fiat_decimals = 2,
                    )
                }
                val payLink by application.container.pendingPayLink.collectAsStateWithLifecycle()
                // A link the core refused, and why (`pay_refusal`) — said, never dropped in silence.
                var payRefused by remember { mutableStateOf<app.getvela.wallet.feature.wallet.PayLinkRefusalModel?>(null) }
                payRefused?.let { refused ->
                    app.getvela.wallet.feature.wallet.PayLinkRefusalDialog(refused) { payRefused = null }
                }
                LaunchedEffect(payLink) {
                    val uri = payLink ?: return@LaunchedEffect
                    // Consumed at the END: clearing the trigger here re-keys this
                    // effect to null and cancels the very coroutine doing the work
                    // (device-found 2026-09-12 — the link was "received" and then
                    // nothing, because the wait for the core's verdict was cancelled).
                    VelaLog.event("paylink", "received", "uri" to uri.toString().take(80))
                    val pay = PayLink.parse(uri.toString()) as? PayLink.Pay
                    val verdict = pay?.let { wallet.validatePayLink(it.to, it.chain, it.token, it.amount, it.sym, it.dec, it.net) }
                    val request = (verdict as? app.getvela.wallet.feature.wallet.core.PayVerdict.Valid)?.pay
                    if (request == null) {
                        val refusal = (verdict as? app.getvela.wallet.feature.wallet.core.PayVerdict.Refused)?.refusal
                        VelaLog.event("paylink", "refused by the core", "reason" to (refusal?.name ?: "none"))
                        payRefused = app.getvela.wallet.feature.wallet.PayLinkRefusalWords.model(refusal, strings)
                        application.container.pendingPayLink.compareAndSet(uri, null)
                        return@LaunchedEffect
                    }
                    VelaLog.event("paylink", "validated", "chain" to request.chain_id, "amount" to request.amount)
                    val params = SendOpenParams(
                        prefilled_recipient = request.recipient,
                        prefilled_chain_id = request.chain_id.toString(),
                        prefilled_token_address = request.token_address,
                        prefilled_amount_base = request.amount_base,
                        locked = true,
                    )
                    // Spec 078 round 3: a Send already on screen opens the request
                    // NOW — the locked request replaces the form, as it would from
                    // a closed Send — and nothing is parked to re-apply later over
                    // a recipient the person typed.
                    val sendOpenNow = flows.top in SEND_STATES
                    VelaLog.event("paylink", if (sendOpenNow) "opened on the send on screen" else "opening send")
                    application.container.paymentHandOff.request(
                        params = params,
                        sendOpen = sendOpenNow,
                        openNow = { p -> application.container.send.open(account = sendAccount(), display = sendDisplay(), params = p) },
                        enterSend = { flows.enter(WalletFlowEntry.Send) },
                    )
                    application.container.pendingPayLink.compareAndSet(uri, null)
                }
                var captureShare by remember { mutableStateOf<ShareCardModel?>(null) }
                captureShare?.let { card ->
                    ShareCardCapture(card) { bytes ->
                        captureShare = null
                        if (bytes == null) {
                            VelaLog.event("share", "render failed")
                        } else {
                            scope.launch {
                                val name = "vela-receive-${shownAddress.takeLast(6)}.png"
                                // Spec 048: 保存图片 saves — into the gallery, the way the web
                                // downloads a file; the share sheet is the way out when the
                                // gallery refuses.
                                val saved = withContext(Dispatchers.IO) { Gallery.savePng(context, name, bytes) }
                                if (saved != null) {
                                    android.widget.Toast.makeText(context, strings.t(I18nKeys.Flows.SAVED_BODY), android.widget.Toast.LENGTH_SHORT).show()
                                } else {
                                    application.container.documents?.share(name, "image/png", bytes)
                                }
                            }
                        }
                    }
                }
                if (rescue.overlay != SettingsOverlay.None) {
                    val rescueBase = remember(strings) { SettingsFixtures.buildState(SettingsScreenState.SR6, strings) }
                    val rescueRow = rescue.chainId?.let { id -> networks.networks.firstOrNull { it.chain_id == id } }
                    // F16: the home's line is one line, cut with an ellipsis when its
                    // sentence is longer — so the sheet it opens says the sentence in
                    // full at its top (the list's title already is its own line).
                    val heroLine = if (online) WalletLive.heroStatus(balances, strings, chainNames)?.text else strings.t(I18nKeys.SettingsUi.NETWORK_OFFLINE)
                    WalletRescueSheet(
                        rescue = rescue,
                        model = rescueBase.copy(
                            unreachable = SettingsLive.unreachable(balances, currency, chainNames, strings).copy(lead = heroLine),
                            balanceDetail = SettingsLive.balanceDetail(rescueBase.balanceDetail, balances, currency, chainNames, strings).copy(lead = heroLine),
                            rpcFix = rescueRow?.let { SettingsLive.rpcFix(rescueBase.rpcFix, it, rpcDraft, rpcSaved, strings) }
                                ?: rescueBase.rpcFix,
                        ),
                        onMove = { next -> moveRescue(next) },
                        // SR3's 立即重试 (the web's `onretry`): drop the chain's failure and read
                        // now — the core's own retry is throttled like any other fetch.
                        onBalanceRetry = { id ->
                            id.toIntOrNull()?.let { chainId ->
                                wallet.fixChainResolved(chainId)
                                wallet.refresh(force = true)
                            }
                        },
                        onRpcFixField = { value -> rpcDraft = value },
                        onRpcFixPrimary = {
                            val settings = application.container.settings
                            rescue.chainId?.let { chainId ->
                                if (rescueRow != null && SettingsLive.rpcFixRestored(rescueRow, rpcDraft, rpcSaved)) {
                                    // The chain answers again: clear its failure in the balance
                                    // core and read now — its own retry is throttled like any
                                    // other fetch, and the person just watched the probe succeed.
                                    // Done steps back to the list it came from, as the ✕ does.
                                    wallet.fixChainResolved(chainId.toInt())
                                    wallet.refresh(force = true)
                                    moveRescue(rescue.closed())
                                } else {
                                    rpcDraft?.let { settings.editOverride(chainId, NetOverrideField.Rpc, it) }
                                    settings.commitOverride(chainId)
                                    rpcDraft = null
                                    rpcSaved = true
                                }
                            }
                        },
                    )
                }
                if (switcherOpen) {
                    AccountSwitcherSheet(
                        sheet = WalletLive.accountSwitcher(
                            session.accounts.map { it.name to it.address },
                            session.activeIndex,
                            // Spec 105: no account is worth anything in the testnet space.
                            if (space.testnet) balances.switcher.copy(balances = emptyList()) else balances.switcher,
                            currency,
                            strings,
                            unrecoverable = session.unrecoverable,
                            unreadable = storedUnreadable,
                        ),
                        onDismiss = { switcherOpen = false; wallet.switcherClosed() },
                        onSelect = { index ->
                            switcherOpen = false
                            wallet.switcherClosed()
                            haptic(VelaHaptic.Select)
                            session.addressAt(index)?.let { agent.person(intent("switch_account", "address" to it)) }
                        },
                        onPrimary = { switcherOpen = false; wallet.switcherClosed(); navController.push(VelaDestinations.CREATE) },
                        onSecondary = { switcherOpen = false; wallet.switcherClosed(); navController.push(VelaDestinations.WELCOME) },
                        // One wallet leaves, the others stay (2026-09-23). The
                        // sheet closes because the list under it just changed:
                        // leaving it open would put the next row where the
                        // finger already is.
                        onRemove = { index ->
                            switcherOpen = false
                            wallet.switcherClosed()
                            session.addressAt(index)?.let { agent.person(intent("remove_wallet", "address" to it)) }
                        },
                    )
                }
                // Back unwinds the flow stack first.
                app.getvela.wallet.core.designsystem.motion.VelaBackHandler(enabled = flows.isOpen, state = flowBack) { flows.back() }
                // Spec 044: a request for a signature — the sheet over whatever is
                // showing, read from the four machines; dismissing is the refusal.
                val signingController by application.container.signing.collectAsStateWithLifecycle()
                // Spec 071: the Trusted Signer's page, open for whichever signature asked.
                val trustedSigner = application.container.trustedSigner
                val trustedSignerState by trustedSigner.state.collectAsStateWithLifecycle()
                // The pages as Settings keeps them: the hand-off card names its
                // page as Settings does (the label, 「Vela 官方签名页」).
                val savedSigningPages by application.container.settings.signingPages.collectAsStateWithLifecycle()
                val trustedSignerNoticeOwn by trustedSigner.notice.collectAsStateWithLifecycle()
                // Spec 110: SignThis, for every `getvela.app` account — its wait
                // and its sentence stand where the Trusted Signer's do.
                val signThis = application.container.signThis
                val signThisCard by signThis.state.collectAsStateWithLifecycle()
                val signThisNotice by signThis.notice.collectAsStateWithLifecycle()
                val signThisChecksState by app.getvela.wallet.feature.signing.signthis.SignThisChecks.state.collectAsStateWithLifecycle()
                val recoveryRpIdNow by app.getvela.wallet.feature.settings.RecoveryMode.rpId.collectAsStateWithLifecycle()
                val signThisWaiting = signThisCard?.let { it.forSignature && it.stage == app.getvela.wallet.feature.signing.signthis.SignThisSigner.Card.Stage.Waiting } == true
                val trustedSignerNotice = signThisNotice ?: trustedSignerNoticeOwn
                val trustedSignerWaiting = signThisWaiting || trustedSignerState is app.getvela.wallet.feature.signing.trustedsigner.TrustedSignerChannel.State.Waiting
                val trustedSignerUnreachable = (trustedSignerState as? app.getvela.wallet.feature.signing.trustedsigner.TrustedSignerChannel.State.Waiting)?.unreachable == true
                // Spec 079: back in the wallet with the page still unanswered —
                // a moment's grace for an answer already on its way, then ask
                // whether the page could have opened at all.
                val returnScope = rememberCoroutineScope()
                androidx.lifecycle.compose.LifecycleResumeEffect(trustedSigner) {
                    val check = returnScope.launch {
                        kotlinx.coroutines.delay(1_200)
                        trustedSigner.personReturned()
                    }
                    onPauseOrDispose { check.cancel() }
                }
                // Spec 079: the tracker's view (the receipt's clock and outcome),
                // how the last request ended, and the last sheet drawn — the
                // aftercare keeps its header once the core has closed it.
                val trackView by application.container.wallet.tracker.collectAsStateWithLifecycle()
                val aftercare by application.container.signingAftercare.collectAsStateWithLifecycle()
                // The last sheet drawn, for the ending's header. A plain holder,
                // NOT state (perf, real device: signing sheet open 10.7-13.8% janky):
                // as state, the SideEffect below wrote a new pair after every
                // composition — the model and its context are rebuilt each time
                // and never equal — and the write recomposed this whole route,
                // which wrote again: the wallet route recomposed on EVERY frame
                // (5-10 ms each on the Redmi) for as long as a sheet was up. It is
                // read only once the controller is gone, a change that recomposes
                // this route by itself.
                val lastSigning = remember { LastSigning() }
                val explorerContext = LocalContext.current
                fun openExplorer(chainId: Int, txHash: String?) {
                    val base = networks.networks.firstOrNull { it.chain_id.toInt() == chainId }?.explorer_url?.trimEnd('/')
                    if (base.isNullOrBlank() || txHash.isNullOrBlank()) return
                    runCatching {
                        explorerContext.startActivity(
                            android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("$base/tx/$txHash"))
                                .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK),
                        )
                    }
                }
                signingController?.let { controller ->
                    val signView by controller.sign.collectAsStateWithLifecycle()
                    val clearView by controller.clear.collectAsStateWithLifecycle()
                    val guardView by controller.guard.collectAsStateWithLifecycle()
                    val liveSignFee by controller.fee.collectAsStateWithLifecycle()
                    // §39 (A1): while a hold runs or the confirm is armed, the fee
                    // row stays at the figure drawn when it began — the figure signed.
                    val heldSignFee by controller.heldFee.collectAsStateWithLifecycle()
                    val signFee = heldSignFee ?: liveSignFee
                    val signSpeed by controller.speed.collectAsStateWithLifecycle()
                    val signSim by controller.sim.collectAsStateWithLifecycle()
                    val refuseBlind by app.getvela.wallet.core.data.SigningPrefs.refuseBlind.collectAsStateWithLifecycle()
                    val signRequest by controller.request.collectAsStateWithLifecycle()
                    // Phase 3: a request the core judged dangerous buzzes a warning
                    // once, as its sheet opens (SigningHaptics) — never again for it.
                    val signHaptic = rememberVelaHaptic()
                    val warnOnOpen = app.getvela.wallet.feature.signing.SigningHaptics.warnOnOpen(clearView, guardView)
                    LaunchedEffect(signRequest?.id, warnOnOpen) {
                        if (signRequest != null && warnOnOpen) signHaptic(VelaHaptic.Reject)
                    }
                    val feeOpen by controller.feeOpen.collectAsStateWithLifecycle()
                    // Spec 102 D4: the account signs on a page — the sheet is the
                    // hand-off card, whose line is the page's check as it stands.
                    val handoff by controller.handoff.collectAsStateWithLifecycle()
                    // Spec 110: where this request goes — the short sheet for
                    // SignThis, the full sheet with its line in Recovery mode.
                    val signVenue by controller.venue.collectAsStateWithLifecycle()
                    val handoffChecks by application.container.signerPages.checks.collectAsStateWithLifecycle()
                    LaunchedEffect(handoff?.page) {
                        handoff?.page?.let { page -> runCatching { application.container.signerPages.ensure(page) } }
                    }
                    // Spec 099 R7: the four views as the machines wrote them — the core's gate reads these.
                    val signJson by controller.signJson.collectAsStateWithLifecycle()
                    val clearJson by controller.clearJson.collectAsStateWithLifecycle()
                    val guardJson by controller.guardJson.collectAsStateWithLifecycle()
                    val feeJson by controller.feeJson.collectAsStateWithLifecycle()
                    // dapp-15: "Check again", and a check out again.
                    val simAgain by controller.simAgainOffered.collectAsStateWithLifecycle()
                    val simRechecking by controller.simRechecking.collectAsStateWithLifecycle()
                    // Spec 103: the agent's opinion, as the phone agent (the core's) holds
                    // it for this request — read again when it says so, and whenever the
                    // sheet redraws: a request changed, or a fee moved past the opinion's
                    // band, greys the card (the core's standing, never this screen's).
                    val agentStore = application.container.agent
                    val adviceHeard by agentStore.adviceHeard.collectAsStateWithLifecycle()
                    val adviceCard = remember(adviceHeard, signJson, feeJson, clearJson, guardJson, signSim, strings) {
                        app.getvela.wallet.feature.signing.SigningAdvice.cardOf(agentStore.advice(), strings)
                    }
                    val signChain = signRequest?.chainId ?: 0
                    val signCtx = app.getvela.wallet.feature.signing.SigningLive.Context(
                        strings = strings,
                        chainName = chainNames[signChain] ?: signChain.toString(),
                        networkName = remember(chainNames) { { id: Int -> chainNames[id] ?: app.getvela.wallet.core.format.CatalogNetworkName.of(id) ?: id.toString() } },
                        chainDot = WalletLive.badge(signChain.toLong()),
                        nativeSymbol = networks.networks.firstOrNull { it.chain_id.toInt() == signChain }?.native_symbol ?: "ETH",
                        walletName = activeLabel,
                        walletAddress = session.address,
                        // r17-14: the testnet space prices no fee on the signing sheet either.
                        money = WalletLive.Money.of(currency, strings.language).inSpace(space),
                        origin = signRequest?.origin?.substringAfter("://")?.substringBefore('/'),
                        chainId = signChain,
                        feeOpen = feeOpen,
                        trustedSignerWaiting = trustedSignerWaiting,
                        trustedSignerUnreachable = trustedSignerUnreachable,
                        trustedSignerNotice = trustedSignerNotice,
                        explorerUrl = networks.networks.firstOrNull { it.chain_id.toInt() == signChain }?.explorer_url,
                        track = signView.pending_op_hash?.let { op -> trackView.entries.firstOrNull { it.user_op_hash.equals(op, ignoreCase = true) } },
                        typicalS = uniffi.vela_core_uniffi.networkTypicalInclusionS(signChain.toUInt())?.toInt(),
                        handoff = handoff?.let { card ->
                            handoffChecks.size // read: a landed check redraws the line
                            app.getvela.wallet.feature.signing.SigningLive.Handoff(
                                page = card.page,
                                key = card.key,
                                line = application.container.signerPages.line(card.page),
                                saved = app.getvela.wallet.feature.signing.SigningLive.savedPage(savedSigningPages.pages, card.page),
                            )
                        },
                        simAgain = simAgain,
                        simRechecking = simRechecking,
                        advice = adviceCard,
                        signthis = signVenue is app.getvela.wallet.feature.signing.trustedsigner.SigningRoute.SignThis,
                        signthisGate = app.getvela.wallet.feature.signing.signthis.SignThisGateModel.of(
                            signThisChecksState, strings,
                            (signVenue as? app.getvela.wallet.feature.signing.trustedsigner.SigningRoute.SignThis)?.channel,
                        ),
                        recoveryRpId = (signVenue as? app.getvela.wallet.feature.signing.trustedsigner.SigningRoute.Recovery)?.rpId,
                        signthisBack = signThisChecksState.reminder.signthisAnswers,
                    )
                    signRequest?.let { request ->
                        if (signView.surface != app.getvela.wallet.feature.signing.core.SignSurface.Hidden) {
                            val drawn = remember(strings) { SigningFixtures.build(SigningScreenState.CS1, strings) }
                            // R22: the sheet's own simulation verdict and "Refuse blind
                            // signing" go to the core's gate too (its posture: anyway,
                            // danger, hold).
                            val signConfirm = remember(signJson, guardJson, clearJson, feeJson, signSpeed.tier, signSim, refuseBlind) {
                                app.getvela.wallet.feature.signing.SigningLive.confirmState(
                                    signJson, guardJson, clearJson, feeJson, signSpeed.tier,
                                    simJson = signSim?.verdictJson,
                                    refuseBlind = refuseBlind,
                                )
                            }
                            val builtModel = app.getvela.wallet.feature.signing.SigningLive.model(
                                drawn, request, signView, clearView, guardView, signFee, signCtx, signSim,
                                speed = SendLive.SpeedInputs(signSpeed, controller::feeViewOf),
                                confirm = signConfirm,
                            )
                            // Spec 110 I2, I3: Elume, for an account that signs on
                            // SignThis (never in Recovery mode, whose full sheet is
                            // all the person reads): on the short sheet's form the
                            // one offer; on the wait, what Elume says of the request
                            // SignThis has — matched by its `expect`.
                            val elume = application.container.elume
                            val elumeState by elume.state.collectAsStateWithLifecycle()
                            val elumeExplained by elume.explain.state.collectAsStateWithLifecycle()
                            LaunchedEffect(request.id) { elume.newSheet() }
                            val elumeSigner = session.address
                            val elumeForm = remember(builtModel.signthisGate, builtModel.receipt, elumeState, strings, elumeSigner) {
                                builtModel.signthisGate?.takeIf { builtModel.receipt == null }?.let { gate ->
                                    app.getvela.wallet.feature.elume.ElumeBlocks.formView(elume, elumeSigner, gate.opens, strings)
                                }
                            }
                            val elumeStatus = remember(signThisWaiting, signThisCard, elumeState, elumeExplained, strings) {
                                if (signThisWaiting) app.getvela.wallet.feature.elume.ElumeBlocks.statusView(elume, signThisCard?.expect, strings) else null
                            }
                            val signingModel = builtModel.copy(
                                elume = elumeForm,
                                trustedSignerWait = builtModel.trustedSignerWait?.copy(elume = elumeStatus),
                            )
                            SideEffect { lastSigning.value = signingModel to signCtx }
                            app.getvela.wallet.feature.signing.SigningSheet(
                                model = signingModel,
                                // The ✕ (spec 079: the ONLY close): a reject before the
                                // commitment point, a dismiss after — the core routes it.
                                onDismiss = { controller.swipeDismissed() },
                                // §41 (P2-5): the press says whether it was the "… anyway" confirm
                                // (the gate's posture at the press, held / pressed twice) and the
                                // pref the gate read; the core works the posture out again.
                                onConfirm = {
                                    // Spec 110 I2: the request this press hands to SignThis
                                    // is the one Elume is asked about (an account signed in
                                    // to it), beside the hand-off — never before it.
                                    if (signVenue is app.getvela.wallet.feature.signing.trustedsigner.SigningRoute.SignThis) elume.arm(elumeSigner)
                                    controller.approve(anywayConfirmed = signConfirm.anyway, refuseBlind = refuseBlind)
                                },
                                // Spec 110 I3: the first ask on this account signs it in, in this press.
                                onElumeExplain = { elume.signIn(elumeSigner) },
                                onConfirmEngage = { began -> if (began) controller.confirmBegan() else controller.confirmLetGo() },
                                onChip = { id -> controller.guardChip(id) },
                                onCustomAmount = { controller.guardCustomAmount(it) },
                                onLegChip = { leg, id -> controller.guardChip(id, leg) },
                                onLegCustomAmount = { leg, text -> controller.guardLegCustomAmount(leg, text) },
                                onFee = { controller.feeTapped() },
                                onRefreshFee = { controller.refreshFee() },
                                onFeePick = { id -> controller.pickFee(id.takeUnless { it == app.getvela.wallet.feature.signing.SigningLive.NATIVE_FEE_ID }) },
                                onToggleSpeed = { controller.toggleSpeed() },
                                onPickSpeed = { id -> FeeTier.entries.firstOrNull { it.name.equals(id, ignoreCase = true) }?.let(controller::pickSpeed) },
                                onTrustedSignerReopen = { if (signThisWaiting) signThis.reopen() else trustedSigner.reopen() },
                                onTrustedSignerCancel = { if (signThisWaiting) signThis.cancel() else trustedSigner.cancel() },
                                onTrustedSignerAlternative = { if (signThisWaiting) signThis.use(app.getvela.wallet.feature.signing.signthis.SignThisWay.Camera) },
                                // Spec 102: "Trust this version" on a self-hosted page's question —
                                // stored on that page, then the page is checked again.
                                onHandoffTrust = {
                                    handoff?.page?.let { page -> returnScope.launch { runCatching { application.container.signerPages.trust(page) } } }
                                },
                                onRetry = { controller.retry() },
                                onRecheck = { controller.simAgain() },
                                // R22: "add your own node and turn on 'Only use my node'" —
                                // this network's RPC settings; Back returns to the sheet.
                                onOwnNode = {
                                    application.container.pendingNetworkDetail.value = request.chainId
                                    navController.swapOverWallet(VelaDestinations.SETTINGS)
                                },
                            )
                        }
                    }
                }
                // Spec 079: the core closed the sheet when it answered the page;
                // the ending stays on screen — a tick that leaves by itself, or
                // "not landed yet" until closed or seen landing.
                val ending = aftercare
                val endingHeader = lastSigning.value
                if (ending != null && endingHeader != null && signingController == null) {
                    val (headerModel, headerCtx) = endingHeader
                    // Spec 082 RA8: the tracker's entry for the operation this
                    // ending stands for — landed or still on its way, it is the
                    // tracker that says confirmed, reverted or not sent.
                    val endCtx = headerCtx.copy(
                        track = ending.userOpHash?.let { op ->
                            trackView.entries.firstOrNull { it.user_op_hash.equals(op, ignoreCase = true) }
                        },
                    )
                    val endState = ending.state(endCtx.track)
                    val endReceipt = app.getvela.wallet.feature.signing.SigningLive.aftercareReceipt(
                        endState,
                        app.getvela.wallet.feature.signing.SigningLive.summaryOf(headerModel.blocks),
                        endCtx,
                    )
                    val close = { application.container.signingAftercare.value = null }
                    // A tick is seen, then it goes: no one should have to close a success.
                    LaunchedEffect(ending, endReceipt.stage) {
                        if (endReceipt.stage == app.getvela.wallet.feature.flows.ReceiptStage.Confirmed) {
                            kotlinx.coroutines.delay(if (ending.ending is app.getvela.wallet.feature.signing.core.SignEnding.Signed) 1_400L else 2_600L)
                            if (application.container.signingAftercare.value === ending) close()
                        }
                    }
                    app.getvela.wallet.feature.signing.SigningAftercareSheet(
                        header = headerModel,
                        receipt = endReceipt,
                        onClose = close,
                        onExplorer = {
                            val hash = when (endState) {
                                is app.getvela.wallet.feature.signing.core.SignEndingState.Confirmed -> endState.tx_hash
                                is app.getvela.wallet.feature.signing.core.SignEndingState.Reverted -> endState.tx_hash
                                else -> endCtx.track?.tx_hash ?: endCtx.track?.relay_tx_hash
                            }
                            openExplorer(ending.chainId, hash)
                        },
                    )
                }
                // …and no sheet to say why nothing was signed: the sentence
                // goes up as a toast (the dApp sheet shows it in place).
                val toastContext = LocalContext.current
                LaunchedEffect(trustedSignerNotice) {
                    val notice = trustedSignerNotice
                    if (notice != null && application.container.signing.value == null) {
                        android.widget.Toast.makeText(toastContext, notice, android.widget.Toast.LENGTH_LONG).show()
                    }
                }

                // Spec 043: the send is live. Its screens are drawn by the same
                // fixtures as before, but which screen is on and every figure on
                // it come from the send machine — the flow stack only marks that
                // the send is open.
                val send = application.container.send
                val sendView by send.send.collectAsStateWithLifecycle()
                val feeView by send.fee.collectAsStateWithLifecycle()
                // Spec 069: the speed control, as the `fee_speed` core decided it.
                val speedView by send.speed.collectAsStateWithLifecycle()
                val sendClosed by send.closed.collectAsStateWithLifecycle()
                val sendAlert by send.alert.collectAsStateWithLifecycle()
                var feeSheetOpen by rememberSaveable { mutableStateOf(false) }
                // Issue #466: the report a relay stop's "Report this" opened — the
                // core's, as it stood at the tap (the stop closes itself once the
                // relayer is funded; the report the person is reading must not).
                var relayReport by remember { mutableStateOf<SendRelayReport?>(null) }
                // Any open — also a payment request re-opening the Send on screen —
                // starts without a fee sheet over it.
                val sendOpens by send.opens.collectAsStateWithLifecycle()
                LaunchedEffect(sendOpens) { feeSheetOpen = false }
                val sweepPicking by send.sweepPicking.collectAsStateWithLifecycle()
                val mainActivity = LocalContext.current.let { ctx ->
                    generateSequence(ctx) { (it as? android.content.ContextWrapper)?.baseContext }.firstOrNull { it is MainActivity } as? MainActivity
                }
                val batchView by send.batch.collectAsStateWithLifecycle()
                val importReplaces by send.importReplaces.collectAsStateWithLifecycle()
                val sendOpen = flows.top in SEND_STATES
                // Send left, however it was left: its fee sessions stop
                // answering — the block-time re-pricing and the core's own
                // re-ask after a failure (PR 2 note 1) belong to a form or a
                // confirm on screen. The next open asks afresh.
                LaunchedEffect(sendOpen) { if (!sendOpen) send.left() }
                LaunchedEffect(sendOpen, shownAddress) {
                    if (sendOpen && shownAddress.isNotEmpty()) {
                        feeSheetOpen = false
                        // Spec 047 D8: a validated /pay link opens the send locked —
                        // taken atomically, so it is applied once (spec 078 round 3).
                        val linkParams = application.container.paymentHandOff.takeRequest()
                        send.open(
                            params = linkParams ?: SendOpenParams(),
                            account = sendAccount(),
                            display = sendDisplay(),
                        )
                        // Spec 046 US3: the home's 扫码 enters here with the scanner on top.
                        // A payment shared into Vela arrives already read.
                        if (flows.top == FlowState.S1) {
                            send.openScanner()
                            application.container.paymentHandOff.takeScan()?.let { text -> send.scanned(text) }
                        } else {
                            // Phase 3: text shared into Vela, read as a scan would be — no camera.
                            application.container.paymentHandOff.takeScan()?.let { text -> send.scanned(text) }
                        }
                    }
                }
                // F25: the money the open Send shows follows the display currency —
                // committed after the Send opened (a cold start: the rate is a round
                // trip behind the first tap) or changed while it is open. The Send
                // machine was told once, at open, and kept the placeholder's dollars
                // for the whole journey. Declared after the open above, so a Send
                // opening in this very frame is told by its own open; the controller
                // says it only to an open Send, and only when it is news.
                val displayNow = sendDisplay()
                LaunchedEffect(displayNow) { send.displayChanged(displayNow) }
                // F8: and the open batch importer hears the person's currency the same
                // way — the moment it is known, or changes — beside Send's own word.
                // The core asks for THAT currency's rate and holds the import until it
                // lands. Opened before it was known, the importer kept the
                // placeholder's "USD" for as long as it stayed open: a sheet of yuan
                // summed as dollars.
                val batchCurrency = SendLive.batchCurrency(currency)
                LaunchedEffect(batchCurrency, batchView.opened) {
                    if (batchView.opened && batchCurrency != null && batchCurrency != batchView.fiat_code) send.batchFiatCode(batchCurrency)
                }
                LaunchedEffect(sendClosed) {
                    if (sendClosed && flows.top in SEND_STATES) flows.close()
                }
                // The notification permission, asked at the first receipt and never at
                // launch (research D6) — and once per install (087 F14): a refusal
                // degrades to the in-app receipt, and neither the next send nor a
                // recreated screen (a language switch) asks again.
                val askNotifications = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
                LaunchedEffect(sendView.stage) {
                    if (sendView.stage == SendStage.Receipt && android.os.Build.VERSION.SDK_INT >= 33) {
                        val granted = androidx.core.content.ContextCompat.checkSelfPermission(
                            context, android.Manifest.permission.POST_NOTIFICATIONS,
                        ) == android.content.pm.PackageManager.PERMISSION_GRANTED
                        if (!granted && NotificationAsk.claim(VelaStore(context))) {
                            askNotifications.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                        }
                    }
                }
                // r8-18: the picker shows the asset list's holdings — read
                // again while it is open, so a balance that moved since the
                // last round (a payment) is the chain's
                // now, not the one the home read minutes ago. Each new round
                // reaches the picker as `HoldingsUpdated` (SendController).
                val picking = sendView.stage == SendStage.SelectToken && flows.top in SEND_STATES
                LaunchedEffect(picking) {
                    while (picking) {
                        application.container.wallet.refresh(force = true)
                        kotlinx.coroutines.delay(SendLive.PICKER_REFRESH_MS)
                    }
                }
                // A tapped notification opens the wallet on that row.
                val pendingReceipt by application.container.pendingReceipt.collectAsStateWithLifecycle()
                LaunchedEffect(pendingReceipt) {
                    pendingReceipt?.let { hash ->
                        application.container.pendingReceipt.value = null
                        flows.enter(WalletFlowEntry.TxDetail, hash)
                    }
                }
                // r10 follow-up (core §10.7): Send's alerts are Send's — drawn
                // while Send is on screen and never over the home or
                // any other screen it was left for (leaving clears them too).
                sendAlert?.takeIf { sendOpen }?.let { kind ->
                    // The selected token's chain, by name: a chain out of reach is said as that one (PR 2 note 13).
                    val alertChain = sendView.selected_token?.let { chainNames[it.chain_id] ?: it.network }.orEmpty()
                    SendAlertDialog(kind = kind, strings = strings, chainName = alertChain, onDismiss = send::dismissAlert)
                }
                // Issue #466: the app's own report sheet, over the flow, seeded with the
                // core's report — ONE sheet (the stop's button is on the page, so no
                // flow sheet is up under it), filed with the core's area and fingerprint.
                relayReport?.let { report ->
                    val feedback = application.container.feedback
                    val feedbackState by feedback.state.collectAsStateWithLifecycle()
                    val i18nState by application.container.i18nRuntime.state.collectAsStateWithLifecycle()
                    val poolView by application.container.pool.view.collectAsStateWithLifecycle()
                    val facts = reportFacts(i18nState.language, SettingsLive.unreachableNetworks(poolView.failed_chains, chainNames, strings))
                    val reportBase = remember(strings) { SettingsFixtures.buildState(SettingsScreenState.ST15, strings) }
                    val reportModel = SettingsLive.withFeedbackStatus(
                        SettingsLive.withFeedback(reportBase, facts, strings),
                        feedbackState.sending,
                        feedbackState.outcome,
                    )
                    RelayReportSheet(
                        model = reportModel,
                        seed = remember(report) { RelayReport.seed(report) },
                        onDismiss = { relayReport = null },
                        onSend = { what, steps, screenshots ->
                            if (!feedbackState.sending && what.isNotBlank()) {
                                val labels = SettingsLive.feedbackLabels(strings)
                                scope.launch {
                                    val payload = withContext(Dispatchers.Default) {
                                        RelayReport.payload(report, what, steps, labels, facts, screenshots)
                                    }
                                    feedback.submit(payload)
                                }
                            }
                        },
                        // "Prefer GitHub?": the form already filled with the core's report,
                        // never a blank one (the bare link this button replaces).
                        onGithub = {
                            context.openUrl(
                                BugReportUrl.build(
                                    what = report.what,
                                    steps = report.steps,
                                    environment = reportModel.feedback.previewLines.joinToString("\n"),
                                    area = report.area,
                                ),
                            )
                        },
                        onOpenLink = { url -> context.openUrl(url) },
                        onOpened = { feedback.sheetOpened() },
                        onClosed = { feedback.sheetClosed() },
                    )
                }

                val flowState = flows.top
                // §37 (review 1-7): may the account in front be received at —
                // the core's word on its record.
                val identityCheck = application.container.identityCheck
                val checkingIdentity by identityCheck.checking.collectAsStateWithLifecycle()
                val ownRecord = session.activeRow?.accountJson.orEmpty()
                val receiveStanding = remember(ownRecord) { ReceiveStanding.of(ownRecord) }
                val receiveBlocked = remember(receiveStanding, checkingIdentity, strings, session.address) {
                    FlowLive.receiveStanding(receiveStanding, session.address.lowercase() in checkingIdentity, strings)
                }
                val inReceive = flowState != null && flowState in RECEIVE_FLOW_STATES
                // Opening Receive on an unconfirmed account asks the chain first.
                LaunchedEffect(inReceive, ownRecord) {
                    if (inReceive && receiveStanding?.check_first == true) identityCheck.check(ownRecord)
                }
                if (inReceive && receiveBlocked != null) {
                    FlowScaffold(header = receiveBlocked.header, onBack = { flows.close() }) {
                        ReceiveStandingBody(
                            model = receiveBlocked,
                            onCheckAgain = { scope.launch { identityCheck.check(ownRecord) } },
                        )
                    }
                } else if (flowState != null && flowState in SEND_STATES) {
                    val liveState = SendLive.flowState(sendView, feeSheetOpen)
                    // The review the confirm is drawn on, read here, at the
                    // composition: a tap handled after another review took
                    // its place confirms nothing.
                    val drawnReview = sendView.review_digest
                    // The system back key on a live send page is the header's back —
                    // the drawn stack's `flows.back()` closed the whole flow from
                    // any page, confirm included (device-found, phase 6).
                    app.getvela.wallet.core.designsystem.motion.VelaBackHandler(enabled = sendOpen, state = flowBack) {
                        when {
                            feeSheetOpen -> feeSheetOpen = false
                            // The scanner closes first; entered from home, the whole flow goes with it.
                            sendView.show_scanner -> {
                                send.closeScanner()
                                if (sendView.stage == SendStage.SelectToken && flowState == FlowState.S1) flows.close()
                            }
                            // Back out of the sweep pick first: the tick boxes go, the list stays.
                            sweepPicking && sendView.stage == SendStage.SelectToken -> send.cancelSweep()
                            sendView.stage == SendStage.SelectToken || sendView.stage == SendStage.Receipt -> flows.close()
                            else -> send.back()
                        }
                    }
                    val explorers = remember(networks.networks) {
                        networks.networks.associate { it.chain_id.toInt() to it.explorer_url }
                    }
                    // Spec 099 R6: when the relay sent this send's operation — the
                    // receipt's countdown starts there (the tracker's word).
                    val sendRelaySentAt = sendView.user_op_hash?.let { op ->
                        trackView.entries.firstOrNull { it.user_op_hash.equals(op, ignoreCase = true) }?.relay_sent_at_ms
                    }
                    // r13 (the ANR typing in Send): what does not move with a
                    // keystroke is not built again for one — the flow's frame
                    // (its fixture words, dozens of translations) and the money
                    // (the core's currency symbol) are built when THEIR inputs
                    // move; a keystroke rebuilds only the live form over them.
                    val drawnFrame = remember(liveState, strings) { FlowFixtures.build(liveState, strings) }
                    // r17-14: the testnet space prices nothing — amounts, fees, receipts (spec 105).
                    val sendMoney = remember(currency, strings.language, space) { WalletLive.Money.of(currency, strings.language).inSpace(space) }
                    LaunchedEffect(liveState, drawnFrame.base::class) {
                        VelaLog.event("send.base", drawnFrame.base::class.simpleName ?: "?", "state" to liveState.name, "top" to flowState.name)
                    }
                    val flowModel = remember(liveState, sendView, feeView, speedView, batchView, importReplaces, strings, currency, chainNames, explorers, shownAddress, sweepPicking, chainFilter, classFilter, Formats.current, sendRelaySentAt, nativeSymbols, drawnFrame, sendMoney) {
                        val drawn = drawnFrame
                        val ctx = SendLive.Context(
                            strings = strings,
                            chainNames = chainNames,
                            explorers = explorers,
                            money = sendMoney,
                            fromName = shownName,
                            fromAddress = shownAddress,
                            relaySentAtMs = sendRelaySentAt,
                            nativeSymbols = nativeSymbols,
                        )
                        val base = when (val base = drawn.base) {
                            is FlowBase.SendPick -> FlowBase.SendPick(SendLive.pick(base.model, sendView, ctx, sweepPicking, sendView.multi_chain_id ?: chainFilter, classFilter))
                            is FlowBase.SendForm -> FlowBase.SendForm(
                                SendLive.form(base.model, sendView, feeView, ctx, SendLive.SpeedInputs(speedView, send::feeViewOf)),
                            )
                            is FlowBase.SendConfirm -> FlowBase.SendConfirm(SendLive.confirm(base.model, sendView, ctx, feeView, speedView))
                            is FlowBase.SendReceipt -> FlowBase.SendReceipt(SendLive.receipt(base.model, sendView, ctx))
                            else -> base
                        }
                        val sheet = when (val sheet = drawn.sheet) {
                            is FlowSheet.FeeToken -> FlowSheet.FeeToken(SendLive.feeSheet(sheet.model, feeView, sendView, ctx))
                            // No currency is named before the person's is known (F8).
                            is FlowSheet.BatchImport -> FlowSheet.BatchImport(SendLive.batchImport(sheet.model, batchView, sendView, ctx, importReplaces, currencyUnknown = SendLive.batchCurrency(currency) == null))
                            else -> sheet
                        }
                        drawn.copy(base = base, sheet = sheet)
                    }
                    val activity = context
                    // Spec 102 D4: a send on a page venue hands off in the confirm
                    // itself — the card where its button was, under the page's own
                    // fee row (a fee is on screen once). While the confirm is up the
                    // standalone sheet stays down; it is only for a hand-off that
                    // finds no confirm on screen.
                    val onConfirmPage = flowModel.base is FlowBase.SendConfirm
                    DisposableEffect(onConfirmPage) {
                        sendConfirmUp = onConfirmPage
                        onDispose { sendConfirmUp = false }
                    }
                    val sendHandoffChecks by application.container.signerPages.checks.collectAsStateWithLifecycle()
                    // The account's venue, read when the confirm comes up: on a
                    // page, the card stands in the button's place from the start
                    // (as on iOS and the desktop) — which page, with which key,
                    // and its check, before anything starts — and its Open
                    // (去签名页确认) is the confirm.
                    val planHandoff by produceState<app.getvela.wallet.feature.send.core.UserOpSpine.Handoff?>(null, onConfirmPage, shownAddress) {
                        value = if (onConfirmPage) runCatching { send.handoffFor(shownAddress) }.getOrNull() else null
                    }
                    LaunchedEffect(planHandoff?.page) {
                        planHandoff?.page?.let { page -> runCatching { application.container.signerPages.ensure(page) } }
                    }
                    // Spec 110 B11: the account's own send goes to SignThis — the
                    // confirm is the short sheet, its button "Continue in
                    // SignThis"; the page's check starts when the confirm opens.
                    val sendOnSignThis by produceState<String?>(null, onConfirmPage, shownAddress, recoveryRpIdNow) {
                        value = if (onConfirmPage) runCatching { send.signThisChannel(shownAddress) }.getOrNull() else null
                        if (value != null) app.getvela.wallet.feature.signing.signthis.SignThisChecks.prime()
                    }
                    val sendSignThisGate = sendOnSignThis?.let { channel ->
                        app.getvela.wallet.feature.signing.signthis.SignThisGateModel.of(signThisChecksState, strings, channel)
                    }
                    // Spec 110 I2, I3: the own send's Elume line, under the
                    // confirm — the one offer before the press, or once that
                    // Elume explains it. Not in Recovery mode (no SignThis
                    // channel then). Its words are on the wait over this
                    // confirm, matched by the request's `expect`.
                    val elume = application.container.elume
                    val sendElumeState by elume.state.collectAsStateWithLifecycle()
                    LaunchedEffect(onConfirmPage) { if (onConfirmPage) elume.newSheet() }
                    val sendElume = remember(sendSignThisGate, sendElumeState, shownAddress, strings) {
                        sendSignThisGate?.let { gate -> app.getvela.wallet.feature.elume.ElumeBlocks.formView(elume, shownAddress, gate.opens, strings) }
                    }
                    val attemptCard = (trustedSignerState as? TrustedSignerChannel.State.Handoff)?.takeIf { onConfirmPage }
                    // Open was already chosen on this card: the attempt's own
                    // hand-off is the same card, so it opens rather than asking
                    // a second time.
                    var openWhenHandedOff by remember(onConfirmPage) { mutableStateOf(false) }
                    LaunchedEffect(attemptCard, openWhenHandedOff) {
                        if (openWhenHandedOff && attemptCard != null) {
                            openWhenHandedOff = false
                            trustedSigner.open()
                        }
                    }
                    val shownCard = attemptCard?.let { app.getvela.wallet.feature.send.core.UserOpSpine.Handoff(it.page, it.key) }
                        ?: planHandoff?.takeIf { onConfirmPage }
                    val sendHandoff = shownCard?.let { card ->
                        sendHandoffChecks.size // read: a landed check redraws the line
                        val live = attemptCard != null && !openWhenHandedOff
                        app.getvela.wallet.feature.flows.SendHandoff(
                            card = app.getvela.wallet.feature.signing.SigningLive.handoffModel(
                                app.getvela.wallet.feature.signing.SigningLive.Handoff(
                                    page = card.page,
                                    key = card.key,
                                    line = application.container.signerPages.line(card.page),
                                    saved = app.getvela.wallet.feature.signing.SigningLive.savedPage(savedSigningPages.pages, card.page),
                                ),
                                strings,
                            ),
                            cancel = if (live) strings.t("common.cancel") else null,
                            onOpen = if (attemptCard != null) {
                                trustedSigner::open
                            } else {
                                {
                                    openWhenHandedOff = true
                                    confirmTransfer(agent, send, drawnReview)
                                }
                            },
                            onCancel = trustedSigner::cancel,
                            onTrust = { returnScope.launch { runCatching { application.container.signerPages.trust(card.page) } } },
                            enabled = attemptCard != null || (sendView.can_confirm && !openWhenHandedOff),
                            live = live,
                        )
                    }
                    FlowHost(
                        model = flowModel,
                        modifier = Modifier.flowMotion(level = sendView.stage, depth = sendView.stage.ordinal, back = flowBack, reduced = reducedMotion),
                        sendHandoff = sendHandoff,
                        sendSignThis = sendSignThisGate,
                        sendElume = sendElume,
                        onSendElumeExplain = { elume.signIn(shownAddress) },
                        onBack = {
                            if (sendView.stage == SendStage.SelectToken || sendView.stage == SendStage.Receipt) {
                                flows.close()
                            } else {
                                send.back()
                            }
                        },
                        onOpen = { step, id -> VelaLog.event("flows", "open", "step" to step.name, "id" to id.take(24)); flows.push(step, id) },
                        onOpenUrl = { context.openUrl(it) },
                        onNavigate = { step ->
                            when (step) {
                                // The row does exactly what its words say (PR 2 polish): a
                                // failed fee's "Tap to retry" asks again at once, "Pay with
                                // another coin" opens the coins, a dash nothing; no failure,
                                // the coins.
                                FlowStep.FeeToken -> if (send.feeTapped() == app.getvela.wallet.feature.send.core.FeeFailureRow.Tap.OpenCoins) feeSheetOpen = true
                                FlowStep.Chains -> chainSheetOpen = true
                                else -> Unit
                            }
                        },
                        send = SendCallbacks(
                            onRefreshFee = { send.refreshFee() },
                            onToggleSpeed = { send.toggleSpeed() },
                            onPickSpeed = { id ->
                                FeeTier.entries.firstOrNull { it.name.equals(id, ignoreCase = true) }?.let(send::pickSpeed)
                            },
                            onSelectToken = { index ->
                                val visible = SendLive.visibleTokens(sendView, sendView.multi_chain_id ?: chainFilter, classFilter)
                                sendView.tokens.getOrNull(visible.getOrNull(index) ?: -1)?.let { token ->
                                    val id = SendLive.tokenId(token)
                                    if (sweepPicking) send.toggleSweep(id) else send.selectToken(id)
                                }
                            },
                            onScanOpen = { send.openScanner() },
                            onChangeToken = { send.changeToken() },
                            onFilter = { id -> classFilter = id; haptic(VelaHaptic.Select) },
                            onRecipientScan = { index -> sendView.recipients.getOrNull(index)?.id?.let { send.openRowScanner(it) } },
                            scan = ScanCallbacks(
                                onDecoded = { text ->
                                    // r9-4: what it is FOR is read by the core's link reading
                                    // first — a `/pay` link is the core's `payment_request` to
                                    // rule on (as an App Link or a share is); only the rest is a
                                    // recipient's text.
                                    // Closed as the scanner's own close is: entered from home's or
                                    // the tile's Scan with nothing chosen, the whole flow goes with it.
                                    val closeScanner = {
                                        send.closeScanner()
                                        if (sendView.stage == SendStage.SelectToken && flowState == FlowState.S1) flows.close()
                                    }
                                    if (!routeScanned(text, closeScanner)) send.scanned(text)
                                },
                                onClose = {
                                    send.closeScanner()
                                    if (sendView.stage == SendStage.SelectToken && flowState == FlowState.S1) flows.close()
                                },
                                requestPermission = { mainActivity?.requestCameraPermission() ?: false },
                                pickImage = { application.container.documents?.pick(listOf("image/*"))?.bytes },
                                permissionText = strings.t(I18nKeys.Flows.SCAN_PERMISSION_TEXT),
                                grantLabel = strings.t(I18nKeys.Flows.SCAN_GRANT),
                                settingsLabel = strings.t(I18nKeys.Flows.SCAN_OPEN_SETTINGS),
                                noQrFound = strings.t(I18nKeys.Flows.SCAN_NO_QR),
                                cameraUnavailable = strings.t(I18nKeys.Flows.SCAN_CAMERA_UNAVAILABLE),
                                decodeFailed = strings.t(I18nKeys.Flows.SCAN_ERROR_IMAGE),
                            ),
                            onSelectAll = { send.selectAllValuable(sendView.tokens.map(SendLive::tokenId)) },
                            onPickCta = { if (sweepPicking) send.confirmSweep() else send.startSweep() },
                            onAmountChange = { send.setAmount(it) },
                            onRecipientChange = { send.setRecipient(it.trim()) },
                            onMax = { send.tapMax() },
                            onDenom = { send.toggleFiatInput() },
                            // One event for the form's one button (issue #424):
                            // while a relay stop is up the button is its retry,
                            // and the core lowers the stop and asks again. The
                            // shell never picks by a view it may hold stale.
                            onContinue = { send.continueTapped() },
                            onConfirm = {
                                // Spec 110 I2: the request this press hands to SignThis is
                                // the one Elume is asked about — beside the hand-off.
                                if (sendOnSignThis != null) elume.arm(shownAddress)
                                confirmTransfer(agent, send, drawnReview)
                            },
                            onFeeSelect = { index ->
                                haptic(VelaHaptic.Select)
                                feeView.options.getOrNull(index)?.let { send.pickFeeCoin(it.contract) }
                                feeSheetOpen = false
                            },
                            onSheetDismissed = {
                                if (feeSheetOpen) feeSheetOpen = false
                                if (sendView.show_batch_import) send.closeBatch()
                            },
                            // Spec 045 US3: the batch sheet's taps go to the batch machine.
                            onBatchUnit = { id -> send.batchUnit(if (id == "fiat") WireBatchUnit.Fiat else WireBatchUnit.Token) },
                            onBatchPaste = { text -> send.batchText(text) },
                            onBatchFile = { send.batchPickFile() },
                            onBatchTemplate = { send.batchTemplate() },
                            onBatchRate = { text -> send.batchRate(text) },
                            onBatchRateReset = { send.batchResetRate() },
                            onBatchApply = { send.batchApply() },
                            onBatchMerge = { send.toggleImportReplaces() },
                            // Spec 045 US1: the split's rows, by index on screen → id in the core.
                            onAddRecipient = { send.enterSplit() },
                            onRecipientAction = { action ->
                                when (action) {
                                    RecipientAction.Add -> send.splitAdd()
                                    RecipientAction.Import -> send.openBatch()
                                }
                            },
                            onRemoveRecipient = { index -> sendView.recipients.getOrNull(index)?.let { send.splitRemove(it.id) } },
                            onRecipientAmount = { index, text -> sendView.recipients.getOrNull(index)?.let { send.splitAmount(it.id, text) } },
                            onRecipientAddress = { index, text -> sendView.recipients.getOrNull(index)?.let { send.splitAddress(it.id, text.trim()) } },
                            onFillEmpty = { amount -> send.splitFillEmpty(amount) },
                            onReceiptCta = {
                                // The receipt's one button: Cancel while the ceremony is up (the
                                // core's checkpoint), Done or "keep running" otherwise.
                                if (sendView.tx_status == SendTxStatus.Signing) send.cancelSigning() else send.done()
                            },
                            onNoticeAction = {
                                when {
                                    sendView.relay_unreachable != null -> send.retryRelayUnreachable()
                                    sendView.treasury_bootstrap != null -> send.retryAfterBootstrap()
                                    sendView.tx_error != null -> send.retryAfterError()
                                    sendView.tx_status == SendTxStatus.Signing -> send.cancelSigning()
                                }
                            },
                            onNoticeSecondary = {
                                if (sendView.relay_unreachable != null) send.dismissRelayUnreachable() else send.dismissTreasurySheet()
                            },
                            onRecipientCheckRetry = { send.retryRiskCheck() },
                            onSendAgain = { send.sendAgain() },
                            onAddNetwork = { chainId -> send.addNetworkTapped(chainId) },
                            onRetryTokens = { send.retryTokens() },
                            // Issue #466: snapshot the core's report NOW and open the report sheet with it.
                            onRelayReport = {
                                sendView.relay_report?.let { report ->
                                    VelaLog.event("send", "relay report", "fingerprint" to report.fingerprint)
                                    relayReport = report
                                }
                            },
                            onExplorer = {
                                val ctx = SendLive.Context(strings, chainNames, explorers, WalletLive.Money.of(currency, strings.language).inSpace(space), shownName, shownAddress)
                                SendLive.explorerUrl(sendView, ctx)?.let { url ->
                                    runCatching {
                                        activity.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url)))
                                    }
                                }
                            },
                        ),
                    )
                } else if (flowState != null) {
                    val request by wallet.request.collectAsStateWithLifecycle()
                    // The receive screen shows an ADDRESS. Every other fixture that
                    // leaks shows somebody the wrong information; a fixture address
                    // here sends their money to a stranger, permanently — so the
                    // watch and the request machine start the moment this opens.
                    // Keyed on being IN the receive flow, not on the step: a Start per
                    // step reset the asset a token detail's 收款 had just picked (spec 048).
                    val receiving = flowState in RECEIVE_STATES
                    LaunchedEffect(receiving, shownAddress) {
                        if (shownAddress.isNotEmpty() && receiving) {
                            wallet.openReceive(shownAddress, PAY_LINK_BASE)
                        }
                    }
                    // Spec 048: a token detail's 收款 — its asset, picked once the request
                    // machine has started (picking during the start was overwritten).
                    LaunchedEffect(request.gate_loading, pendingReceiveAsset) {
                        val t = pendingReceiveAsset ?: return@LaunchedEffect
                        if (request.gate_loading) return@LaunchedEffect
                        pendingReceiveAsset = null
                        wallet.assetPicked(t.chainId, t.tokenAddress, t.symbol, t.decimals, t.networkName)
                    }
                    // The drawn screen, once per state (and per wording / number preset):
                    // what it is decides which facts its live model reads.
                    val drawnFlow = remember(flowState, strings, Formats.current) { FlowFixtures.build(flowState, strings) }
                    // Only what the screen on top reads is a key (perf, r10 follow-up):
                    // the history read the balances' every answer and the assets list the
                    // feed's every scan as a reason to rebuild — 200 rows rebuilt on the
                    // main thread in the middle of a fling.
                    val flowBalances = balances.takeIf { drawnFlow.base is FlowBase.Assets || drawnFlow.sheet is FlowSheet.TokenDetail }
                    val flowFeed = feed.takeIf {
                        drawnFlow.base is FlowBase.History || drawnFlow.sheet is FlowSheet.TxDetail || drawnFlow.sheet is FlowSheet.TokenDetail
                    }
                    val flowModel = remember(
                        drawnFlow,
                        historyPrebuilt,
                        shownAddress,
                        networks,
                        request,
                        flowBalances,
                        flowFeed,
                        currency,
                        flows.selected,
                        manageTokens,
                        noValue,
                        // Issue #266: every input the builder reads is a key. Without the
                        // filter, picking a network changed nothing until some OTHER key
                        // happened to move — Polygon "worked" because its feed differed,
                        // Base and every chain after it kept the previous list.
                        chainFilter,
                        chainNames,
                        explorers,
                        // Spec 049: a figure baked into this model follows the presets.
                        Formats.current,
                    ) {
                        drawnFlow.let { drawn ->
                            liveFlow(
                                drawn = drawn,
                                address = shownAddress,
                                name = shownName,
                                networks = networks,
                                request = request,
                                balances = balances,
                                feed = feed,
                                currency = currency,
                                chainNames = chainNames,
                                selected = flows.selected,
                                strings = strings,
                                manageTokens = manageTokens,
                                chainFilter = chainFilter,
                                explorers = explorers,
                                noValue = noValue,
                                history = historyPrebuilt,
                            )
                        }
                    }
                    // The add-token sheet is the `manage_tokens` machine's: opening
                    // it loads the already-added rows (spec 043 T046).
                    LaunchedEffect(flowState) { if (flowState == FlowState.T3) wallet.openAddToken() }
                    FlowHost(
                        model = flowModel,
                        // A sheet over the screen is not a new level: the base's own kind and item are.
                        modifier = Modifier.flowMotion(level = flowModel.base::class to flows.selected, depth = flows.depth, back = flowBack, reduced = reducedMotion),
                        onBack = { flows.back() },
                        onOpen = { step, id -> VelaLog.event("flows", "open", "step" to step.name, "id" to id.take(24)); flows.push(step, id) },
                        onOpenUrl = { context.openUrl(it) },
                        onNavigate = { step -> if (step == FlowStep.Chains) chainSheetOpen = true else flows.push(step) },
                        // Issue #328: a closed sheet takes its own level off the
                        // stack, so the next row tapped opens its sheet. The
                        // STACK's state this screen was built for, as iOS passes.
                        onSheetClosed = { flows.sheetClosed(flowState) },
                        // Spec 090: the switch asks the core, which decides what the code says.
                        onIncludeNetwork = { wallet.includeNetwork(it) },
                        selected = flows.selected,
                        // 删除记录 (spec 058): the feed tombstones the record and
                        // drops the row at once, so the detail has nothing left
                        // to show and steps back to the list it came from — what
                        // the web's `deleteSelectedTx` does. The CHAIN keeps the
                        // transaction; this is the wallet forgetting it.
                        onDeleteTx = flows.selected?.let { id ->
                            {
                                agent.person(intent("delete_activity", "id" to id))
                                flows.back()
                            }
                        },
                        // Spec 093: a dApp record's stored request, read from the
                        // store only when its technical details are opened.
                        onLoadRequest = { id -> wallet.storedRequest(id) },
                        onReceiveNetwork = { index ->
                            networks.networks.getOrNull(index)?.let { row ->
                                pendingReceiveAsset = ReceiveAssetPick(row.chain_id.toInt(), null, row.native_symbol, 18, row.display_name)
                                flows.push(FlowStep.ReceiveQr)
                            }
                        },
                        onSendToken = { id ->
                            balances.tokens.firstOrNull { WalletLive.holdingId(it.chain_id, it.token_address) == id }?.let { t ->
                                // Issue #268: the token rides INTO the open, as the web's
                                // `preselected_symbol`/`preselected_network` — the core picks it
                                // when its list lands and opens on the form. The shell used to
                                // pick it itself, keyed on the list's SIZE: the list a previous
                                // send left behind matched first, the open then reset the
                                // machine to the picker, and the pick was already spent.
                                application.container.pendingSendParams.value = SendOpenParams(
                                    preselected_symbol = t.symbol,
                                    preselected_network = SendExecutor.network(t.chain_id),
                                )
                                flows.enter(WalletFlowEntry.Send)
                            }
                        },
                        onReceiveToken = { id ->
                            balances.tokens.firstOrNull { WalletLive.holdingId(it.chain_id, it.token_address) == id }?.let { t ->
                                pendingReceiveAsset = ReceiveAssetPick(t.chain_id, t.token_address, t.symbol, t.decimals, chainNames[t.chain_id] ?: t.name)
                                flows.enter(WalletFlowEntry.Receive)
                                flows.push(FlowStep.ReceiveQr, id)
                            }
                        },
                        onSaveImage = {
                            val drawn = (FlowFixtures.build(FlowState.R4, strings).base as? FlowBase.Share)?.model
                            if (drawn != null) captureShare = FlowLive.shareCard(drawn, shownAddress, shownName, request.asset.network_name, strings, request.asset.chain_id, networks.networks.firstOrNull { it.chain_id.toInt() == request.asset.chain_id }?.native_symbol, code = request.qr_value)
                        },
                        addToken = AddTokenCallbacks(
                            onInput = { wallet.addTokenInput(it.trim()) },
                            onTab = { id ->
                                if (id == "native") {
                                    application.container.pendingSettingsPage.value = SettingsPage.AddNetwork
                                    navController.push(VelaDestinations.SETTINGS)
                                }
                            },
                            onSubmit = { manageTokens.found.firstOrNull()?.let { wallet.addTokenSave(it.chain_id) } },
                        ),
                    )
                } else {
                    val select: (VelaTab) -> Unit = { tab ->
                        when (tab) {
                            // 设置 has a screen now (spec 023), and the 退出登录 row
                            // inside it is where signing out lives. Until then the
                            // TAB itself signed you out — which meant tapping 设置
                            // to change your language logged you out instead. That
                            // regression must not come back through this `when`.
                            VelaTab.Settings -> navController.push(VelaDestinations.SETTINGS)
                            VelaTab.Wallet -> Unit
                        }
                    }
                    // The holdings, the feed and the currency are this device's
                    // own (spec 041); the fixture `model` only carries the
                    // labels the live builder cannot compute.
                    // Issue 462: "Updated 2m" ages while the home is on screen — the
                    // clock is read again every 30 s, and whenever the balance moves.
                    val ageTick by produceState(0) {
                        while (true) {
                            delay(UPDATED_LABEL_TICK_MS)
                            value += 1
                        }
                    }
                    // Spec 111: is the wallet in front active on Ethereum? `active`
                    // from its record when cached there (for good), otherwise read
                    // on chain 1 — and handed to the session, which caches it.
                    // While `not_active`, the home's card quotes the activation.
                    val cachedActive = app.getvela.wallet.feature.wallet.core.ChainReads.cachedActive(session.activeRow?.accountJson)
                    var activation by remember(shownAddress) { mutableStateOf<String?>(null) }
                    var activationFee by remember(shownAddress) { mutableStateOf<String?>(null) }
                    // Read again with each balance round while not active: the
                    // activation landing takes the card down without a restart.
                    LaunchedEffect(shownAddress, cachedActive, balances.last_refreshed_at_ms) {
                        if (shownAddress.isBlank()) return@LaunchedEffect
                        if (cachedActive) {
                            activation = app.getvela.wallet.feature.wallet.core.ChainReads.ACTIVE
                            return@LaunchedEffect
                        }
                        val read = application.container.readActivation(shownAddress)
                        activation = read
                        if (read == app.getvela.wallet.feature.wallet.core.ChainReads.NOT_ACTIVE && activationFee == null) {
                            activationFee = application.container.send.quoteActivation(shownAddress)
                        }
                    }
                    val ethOnEthereumWei = remember(balances) {
                        val eth = balances.tokens.firstOrNull { it.chain_id == app.getvela.wallet.feature.wallet.core.ChainReads.ACTIVATION_CHAIN_ID && it.token_address == null }
                        when {
                            eth != null -> runCatching { java.math.BigDecimal(eth.balance).movePointRight(18).toBigInteger().toString() }.getOrNull()
                            // A settled read that lists no ETH on Ethereum: none there.
                            balances.last_refreshed_at_ms != null -> "0"
                            else -> null
                        }
                    }
                    val homeNow = remember(balances, ageTick) { System.currentTimeMillis() }
                    // Phase 3: the home-screen widget repeats this hero — the whole
                    // account's (no chain filter), as last drawn, with the core's
                    // time of the read. Written off the frame; redrawn on change.
                    val widgetContext = LocalContext.current.applicationContext
                    LaunchedEffect(balances, currency, space.testnet, session.activeName, strings.language) {
                        val hero = WalletLive.home(model, balances, feed, currency, strings, chainNames, now = homeNow, chainFilter = null).balance
                        val write = app.getvela.wallet.core.widget.BalanceWidgetSnapshot.of(hero, balances.last_refreshed_at_ms, session.activeName, space.testnet)
                        if (write is app.getvela.wallet.core.widget.BalanceWidgetSnapshot.Write.Save &&
                            app.getvela.wallet.core.widget.BalanceWidgetSnapshot.save(widgetContext, write.snapshot)
                        ) {
                            app.getvela.wallet.core.widget.VelaBalanceWidget.refresh(widgetContext)
                        }
                    }
                    val homeModel = WalletLive.home(
                            model, balances, feed, currency, strings, chainNames, now = homeNow, chainFilter = chainFilter,
                            noValue = strings.t(I18nKeys.NetworkSpace.NO_VALUE).takeIf { noValue },
                            // r15-1: the feed's rows only under their own account.
                            shownAccount = shownAddress,
                            // r17-4: a network the space does not list is named from the whole list.
                            allChainNames = allNetworks.networks.associate { it.chain_id.toInt() to it.display_name },
                        ).let { home ->
                            // Spec 047 D9: no network at all is said on the hero, not guessed from a slow pool.
                            // S4 (r9): its "Updated" is the core's stamp, which a round
                            // no network answered no longer moves (be3108b00; this
                            // shell passes `read_chain_ids` in `fetch_settled`).
                            if (online) home else home.copy(balance = home.balance.copy(status = BalanceStatusModel(BalanceStatusKind.Warning, strings.t(I18nKeys.SettingsUi.NETWORK_OFFLINE))))
                        }.let { home ->
                            // Spec 105: the space in front, beside the account name.
                            home.copy(
                                header = home.header.copy(
                                    space = strings.t(if (space.testnet) I18nKeys.NetworkSpace.TESTNET else I18nKeys.NetworkSpace.MAINNET),
                                    testnet = space.testnet,
                                ),
                                // Spec 111: until the wallet is active on Ethereum, the card.
                                activate = WalletLive.activateCard(activation, shownAddress, activationFee, ethOnEthereumWei, strings),
                            )
                        }
                    // Phase 4: the app is fully drawn (TTFD, `reportFullyDrawn`) once the
                    // home stands on something — the last-known rows or a chain's
                    // answer — rather than skeletons. Under the launch animation
                    // that is already true: a tap there cuts straight to it (FR-016).
                    ReportDrawnWhen {
                        homeModel.activitySection.mode != app.getvela.wallet.feature.wallet.SectionMode.Loading &&
                            homeModel.assetsSection.mode != app.getvela.wallet.feature.wallet.SectionMode.Loading
                    }
                    WalletScreen(
                        // §37: no copy of an address the core says not to receive at.
                        model = if (receiveStanding?.receivable == false) homeModel.copy(header = homeModel.header.copy(receivable = false)) else homeModel,
                        // Spec 111 "Activate": the ordinary send, opened as the activation.
                        onActivate = {
                            application.container.pendingSendParams.value = SendOpenParams(activate = true)
                            flows.enter(WalletFlowEntry.Send)
                        },
                        onSpace = { application.container.networkSpace.switcherOpen.value = true },
                        onSelectTab = select,
                        // The id says WHICH row was tapped. Without it every row
                        // opened the same detail, so this person's own POL showed
                        // somebody else's transaction.
                        onFlow = { entry, id -> flows.enter(entry, id) },
                        onSwitcher = {
                            wallet.switcherOpened(session.accounts.map { it.address })
                            switcherOpen = true
                        },
                        onToggleVisibility = {
                            agent.person(intent("set_balance_privacy", "hidden" to !wallet.balances.value.hidden))
                            haptic(VelaHaptic.Select)
                        },
                        // Issue 462: the hero's "↻ Updated" and the pull gesture.
                        onRefresh = { agent.person(intent("refresh_balances")) },
                        onStatusClick = {
                            // Spec 048 + 092 (F08): the status line's rescue, over the wallet —
                            // the list of EVERY network the wallet cannot reach (the core's
                            // `unreachable_networks`, failed MINUS rate-limited, each row with
                            // its own RPC fix) when any is; the per-chain detail otherwise. It
                            // used to push Settings and open the first network's fix only.
                            moveRescue(WalletRescue.opened(balances))
                        },
                    )
                }
            }

            composable(VelaDestinations.GALLERY) {
                GalleryScreen(systemDarkTheme = darkTheme)
            }

            composable(VelaDestinations.SETTINGS) {
                val strings = LocalVelaStrings.current
                // Fixture-driven still (spec 023 scope) apart from the two things
                // that identify the account — its name and address, both the real
                // ones. A fixture name over a real address would tell somebody they
                // are signed in as a stranger (spec 019's finding).
                val model = remember(strings, session.address, activeLabel) {
                    SettingsFixtures.buildState(SettingsScreenState.ST1, strings)
                        .withIdentity(
                            name = activeLabel,
                            address = session.address,
                            display = shortenAddress(session.address),
                        )
                }
                // The display currency, the networks, the service endpoints and the
                // provider keys are the person's own. What is still the ST1 fixture
                // is everything that needs a network to be true: RPC health and
                // latency pills, the storage figures, the relayer panel. Those wait
                // for spec 041 and render their unknown state until then.
                val settings = application.container.settings
                val currency by settings.currency.collectAsStateWithLifecycle()
                val networks by settings.networks.collectAsStateWithLifecycle()
                // Spec 069: the default transaction speed.
                val feeTier by settings.feeTier.collectAsStateWithLifecycle()
                // Spec 102: the signing pages this device keeps, and each one's
                // integrity check — Settings → Signing pages, and the account's
                // "Where you review and sign".
                val signingPages by settings.signingPages.collectAsStateWithLifecycle()
                val signerChecks by application.container.signerPages.checks.collectAsStateWithLifecycle()
                // Spec 047 US1: the rows read the device — preferences, the pool,
                // the session, the store's own keys, the relay's treasury.
                val scope = rememberCoroutineScope()
                val prefs by application.container.preferences.view.collectAsStateWithLifecycle()
                val poolView by application.container.pool.view.collectAsStateWithLifecycle()
                // The balance core's view: the account sheet's per-account totals. The
                // status line's rescues (SR3, SR6, SR2) live on the wallet since spec 092.
                val balanceView by application.container.wallet.balances.collectAsStateWithLifecycle()
                // Spec 048: the network whose detail page is open (its overrides are written for it).
                var openNetworkId by rememberSaveable { mutableStateOf<String?>(null) }
                val settingsHaptic = rememberVelaHaptic()
                var requestedPage by rememberSaveable { mutableStateOf<SettingsPage?>(null) }
                // A page asked for while Settings is already up (the AI agent's
                // `show`) recomposes it, so the model below takes it.
                val askedPage by application.container.pendingSettingsPage.collectAsStateWithLifecycle()
                // R22: the signing sheet's own-node hint — this network's RPC
                // settings ("Only use my node"), opened once and consumed.
                val askedNetwork by application.container.pendingNetworkDetail.collectAsStateWithLifecycle()
                LaunchedEffect(askedNetwork) {
                    val chainId = askedNetwork ?: return@LaunchedEffect
                    application.container.pendingNetworkDetail.value = null
                    application.container.settings.networks.value.networks
                        .firstOrNull { it.chain_id.toInt() == chainId }
                        ?.let { row ->
                            openNetworkId = row.id
                            application.container.settings.expandOverride(row.chain_id)
                            requestedPage = SettingsPage.NetworkDetail
                        }
                }
                val sessionView = session
                val i18nState by application.container.i18nRuntime.state.collectAsStateWithLifecycle()
                var storageReport by remember { mutableStateOf<DeviceStorage.Report?>(null) }
                var storageTick by remember { mutableStateOf(0) }
                var treasury by remember { mutableStateOf<SendTreasuryStatus?>(null) }
                var eraseFailed by remember { mutableStateOf<List<String>?>(null) }
                // Erase and the storage clears go through the intents (spec 103
                // D3): what they cleared reads again, and what an erase left is
                // named in its sheet.
                val agentCleared by agent.storageCleared.collectAsStateWithLifecycle()
                LaunchedEffect(agentCleared) { if (agentCleared > 0) storageTick++ }
                val eraseLeft by agent.eraseLeft.collectAsStateWithLifecycle()
                LaunchedEffect(eraseLeft) { eraseFailed = eraseLeft }
                // Spec 078 round 3: the report in flight, and how the last one ended —
                // the app's, not this screen's (closing the sheet mid-send still ends
                // in something the person sees).
                val feedback = application.container.feedback
                val feedbackState by feedback.state.collectAsStateWithLifecycle()
                val chainNamesNow = remember(networks.networks) { networks.networks.associate { it.chain_id.toInt() to it.display_name } }
                LaunchedEffect(Unit) {
                    settings.refreshCurrency()
                    settings.refreshFeeTier()
                    settings.refreshSigningPages()
                    settings.startNetworks()
                }
                LaunchedEffect(storageTick) { storageReport = DeviceStorage.measure(VelaStore(context)) }
                // Spec 102: a page that joins the list (added here, or imported
                // from 071) is checked at once, so its row says what is trusted
                // about it; a page already checked is left to its own freshness.
                LaunchedEffect(signingPages.pages.map { it.url }) {
                    signingPages.pages
                        .filter { row -> application.container.signerPages.checks.value[app.getvela.wallet.feature.signing.trustedsigner.SignerPageChecks.key(row.url)] == null }
                        .forEach { row -> scope.launch { runCatching { application.container.signerPages.ensure(row.url) } } }
                }
                LaunchedEffect(Unit) {
                    treasury = (application.container.relay.probeTreasury(100) as? SendTreasuryProbe.LowFloat)?.status
                }
                // Which passkeys control this wallet.
                var walletKeys by remember(session.address) { mutableStateOf<app.getvela.wallet.feature.settings.core.WalletKeys.Result?>(null) }
                LaunchedEffect(session.address, activeLabel) {
                    val address = session.address
                    if (address.isBlank()) return@LaunchedEffect
                    // P2.4 (perf-10): Settings draws no balance of its own — the
                    // account is noted, not read (the web's `noteAccount`).
                    application.container.wallet.noteAccount(address)
                    val device = application.container.deviceKeysOf(address)
                    val signIn = application.container.signInCredentialOf(address)
                    // The record as it stands NOW — a key added since the
                    // account came to the front is a row before the registry
                    // says so — and then the registry. r10 follow-up: the
                    // account's name goes beside the keys, never as key 0's.
                    deviceKeys = address to application.container.walletKeys.deviceOnly(device, signIn, activeLabel)
                    walletKeys = application.container.walletKeys.read(address, device, signIn, activeLabel)
                }
                // What this device may say about itself in a report — five named
                // fields, never an address, a balance or an endpoint URL.
                val feedbackFacts = reportFacts(i18nState.language, SettingsLive.unreachableNetworks(poolView.failed_chains, chainNamesNow, strings))
                val settingsRecoveryRp by app.getvela.wallet.feature.settings.RecoveryMode.rpId.collectAsStateWithLifecycle()
                // Spec 110 I3, B39: the account's Elume row — for an account that
                // signs on SignThis, only once it is signed in; the plan and points
                // read at most once a minute. Signing in is not offered here.
                val elume = application.container.elume
                val elumeSettingsState by elume.state.collectAsStateWithLifecycle()
                val elumeOnAccount =
                    sessionView.activeRow?.signingDomain.equals(uniffi.vela_core_uniffi.signthisRpId(), ignoreCase = true)
                val elumeSignedIn = remember(elumeSettingsState, session.address) { elume.signedIn(session.address) }
                var elumeDisconnected by remember(session.address) { mutableStateOf(false) }
                var elumeBusy by remember(session.address) { mutableStateOf(false) }
                val elumeAccount by produceState<app.getvela.wallet.feature.elume.ElumeAccountView?>(null, session.address, elumeSignedIn, elumeOnAccount) {
                    value = if (elumeOnAccount && elumeSignedIn) elume.accountOf(session.address) else null
                }
                val elumeRow = if (elumeOnAccount && (elumeSignedIn || elumeDisconnected)) {
                    app.getvela.wallet.feature.elume.ElumeRowModel(
                        title = strings.t(app.getvela.wallet.feature.elume.ElumeBlocks.key("settingsTitle")),
                        summary = app.getvela.wallet.feature.elume.ElumeBlocks.summary(elumeSignedIn, elumeDisconnected, elumeAccount, strings),
                        manage = strings.t(app.getvela.wallet.feature.elume.ElumeBlocks.key("settingsManage")).takeIf { elumeSignedIn },
                        disconnect = strings.t(app.getvela.wallet.feature.elume.ElumeBlocks.key("settingsDisconnect")).takeIf { elumeSignedIn },
                        busy = elumeBusy,
                        manageUrl = elume.accountUrl(),
                    )
                } else {
                    null
                }
                val liveModel = run {
                    // Spec 105: the network list is the space in front's, under its
                    // heading; the add wizard asks which space a network goes to.
                    var m = SettingsLive.withWizard(
                        SettingsLive.withNetworks(SettingsLive.withCurrency(model, currency), networks, strings, space = space, nodes = SettingsLive.OwnNodes.of(poolView)),
                        networks,
                        strings,
                        spaceChoice = true,
                    )
                    m = SettingsLive.withPreferences(
                        m, prefs, i18nState.language, strings,
                        theme = when (themePreference) { ThemePreference.Light -> "light"; ThemePreference.Dark -> "dark"; else -> "auto" },
                    )
                    m = SettingsLive.withFeeTier(m, feeTier, strings)
                    // Spec 102: every page's line is the check's as it stands now.
                    val pageLine = { url: String -> application.container.signerPages.line(url) }
                    signerChecks.size // read: a landed check redraws every line
                    m = SettingsLive.withSigningPages(m, signingPages, pageLine, strings) { url ->
                        application.container.signerPages.versionToTrust(url)
                    }
                    m = SettingsLive.withVenue(m, sessionView.activeRow, signingPages.saved, pageLine, strings) { url ->
                        application.container.signerPages.versionToTrust(url)
                    }
                    // Spec 110: a `getvela.app` account signs on SignThis whatever
                    // venue it once stored (Vela's sheet and sign.getvela.app are
                    // gone), so "Where you review and sign" offers it nothing to
                    // choose; a custom-domain account keeps its page (spec 102).
                    // In its place, Security's switch "Sign in the SignThis
                    // extension on a computer" (spec 110: the phone shows a code).
                    if (sessionView.activeRow?.signingDomain.equals(uniffi.vela_core_uniffi.signthisRpId(), ignoreCase = true)) {
                        m = m.copy(venue = null)
                    }
                    m = SettingsLive.withSignThisExtension(m, sessionView.activeRow, strings)
                    m = m.copy(elume = elumeRow)
                    m = SettingsLive.withRecoveryMode(m, settingsRecoveryRp, strings)
                    storageReport?.let { m = SettingsLive.withStorage(m, it, strings) }
                    m = SettingsLive.withWalletKeys(
                        m, walletKeys, strings, sessionView.activeRow?.signingDomain ?: "getvela.app",
                        // While the registry is asked: the device's own rows, where they will stand.
                        device = deviceKeys?.takeIf { it.first == session.address }?.second,
                    )
                    m = SettingsLive.withAbout(m, BuildConfig.VERSION_NAME, BuildConfig.GIT_COMMIT,
                        // Spec 105: the space in front's networks, as the list counts them.
                        networks.networks.count { it.is_testnet == space.testnet }, strings)
                    m = SettingsLive.withFeedback(m, feedbackFacts, strings)
                    m = SettingsLive.withFeedbackStatus(m, feedbackState.sending, feedbackState.outcome)
                    m = SettingsLive.withFeedbackNotice(m, feedbackState.notice)
                    m = SettingsLive.withRelayer(m, chainNamesNow[100] ?: "Gnosis", 100, "xDAI", treasury, strings)
                    m = SettingsLive.withAccounts(m, sessionView.accounts.map { it.name to it.address }, sessionView.activeIndex,
                        // Spec 105: no account is worth anything in the testnet space.
                        if (space.testnet) balanceView.switcher.copy(balances = emptyList()) else balanceView.switcher, currency, strings,
                        unrecoverable = sessionView.unrecoverable, unreadable = storedUnreadable)
                    // Spec 048: the network detail is THIS network's, not the fixture's.
                    openNetworkId?.let { id ->
                        networks.networks.firstOrNull { it.id == id }?.let { row ->
                            m = m.copy(networkDetail = SettingsLive.networkDetail(m.networkDetail, row, strings, SettingsLive.OwnNodes.of(poolView)))
                        }
                    }
                    // Spec 048: a page another route asked for (the add-token 原生代币 tab). Kept
                    // in state: the flow is consumed once, and the page must hold across the
                    // recompositions that follow (a key that flips back re-initialised the screen).
                    askedPage?.let { requested ->
                        application.container.pendingSettingsPage.value = null
                        VelaLog.event("settings", "page requested", "page" to requested.name)
                        requestedPage = requested
                    }
                    requestedPage?.let { m = m.copy(page = it) }
                    // A partial wipe names what stayed, in the sheet itself (028's rule: the person stays signed in).
                    eraseFailed?.let { left -> m = m.copy(eraseSheet = m.eraseSheet.copy(body = m.eraseSheet.body + "\n\n" + left.joinToString(", "))) }
                    // Spec 111: the wallets an erase would lose before they are activated, named.
                    m = SettingsLive.withEraseUnsynced(m, sessionView.unrecoverable, strings) { names ->
                        android.icu.text.ListFormatter.getInstance(java.util.Locale.forLanguageTag(strings.language)).format(names)
                    }
                    m
                }
                // Spec 081 FR-016: the device lines go in `environment`, by the
                // form's own field id. The `&body=` this used to send is IGNORED
                // whenever `template=` names an issue form, so every report filed
                // this way arrived blank.
                val feedbackUrl = remember(liveModel.feedback.previewLines) {
                    BugReportUrl.build(
                        what = "",
                        environment = liveModel.feedback.previewLines.joinToString("\n"),
                    )
                }
                SettingsRoute(
                    model = liveModel,
                    actions = SettingsActions(
                        onSegment = { group, id ->
                            when (group) {
                                "theme" -> setPreference(
                                    agent,
                                    "theme",
                                    when (id) { "light" -> ThemePreference.Light; "dark" -> ThemePreference.Dark; else -> ThemePreference.Auto }.storageValue,
                                )
                            }
                        },
                        onTextScale = { index -> TextScaleLevel.entries.getOrNull(index)?.let { setPreference(agent, "text_scale", it.wire) } },
                        // Spec 110 I3: Elume's own page — plans are bought there.
                        onElumeManage = {
                            runCatching { context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, elume.accountUrl().toUri())) }
                        },
                        // Forgotten here first, then Elume is asked to remove it.
                        onElumeDisconnect = {
                            scope.launch {
                                elumeBusy = true
                                elume.disconnect(session.address)
                                elumeBusy = false
                                elumeDisconnected = true
                            }
                        },
                        // R22: Security's "Refuse blind signing" — stored in the core's spelling.
                        onSwitch = { id, on ->
                            if (id == SettingsFixtures.REFUSE_BLIND_SWITCH) {
                                settingsHaptic(VelaHaptic.Select)
                                application.container.preferences.setRefuseBlind(on)
                            }
                            // Spec 110: the person's press, and only it, sets the account to the extension.
                            if (id == SettingsLive.SIGNTHIS_EXTENSION_SWITCH) {
                                settingsHaptic(VelaHaptic.Select)
                                application.container.session.chooseSigningVenue(sessionView.address, SettingsLive.signThisVenueJson(on))
                            }
                        },
                        onStorageClear = { itemId -> agent.person(intent("clear_storage_item", "item" to itemId)) },
                        onClearCaches = { agent.person(intent("clear_caches")) },
                        // Erase This Device, through the intents (spec 103 D3): the
                        // container's `eraseDevice`, which the core's rule decides
                        // and main's sweep carries out; what it left is named in
                        // the sheet (`agent.eraseLeft`).
                        onErase = { agent.person(intent("erase_device")) },
                        onFeedbackSend = { what, steps, screenshots ->
                            // Spec 078 round 3: the report is POSTed (getvela.app), the
                            // screenshots with it; any refusal hands back the prefilled
                            // GitHub form, which the sheet offers.
                            if (!feedbackState.sending && what.isNotBlank()) {
                                val labels = SettingsLive.feedbackLabels(strings)
                                val facts = feedbackFacts
                                scope.launch {
                                    val payload = withContext(Dispatchers.Default) {
                                        BugReport.build(what, steps, BugReport.AREA_OTHER, labels, facts, screenshots)
                                    }
                                    feedback.submit(payload)
                                }
                            }
                        },
                        onFeedbackOpened = { feedback.sheetOpened() },
                        onFeedbackClosed = { feedback.sheetClosed() },
                        onFeedbackNoticeShown = { feedback.noticeShown() },
                        onOverrideEdited = { chainId, field, value ->
                            settings.editOverride(chainId, if (field == "explorer") NetOverrideField.Explorer else NetOverrideField.Rpc, value)
                        },
                        onOverrideCommitted = { chainId -> settings.commitOverride(chainId) },
                        onCustomRpc = { settings.editCustomRpc(it) },
                        // Re-run the checks on the chain on screen, keeping the RPC the
                        // person typed (the web's `recheck`) — never the scan path, which
                        // adds without asking.
                        onRecheckNetwork = { networks.wizard.chain_info?.chain_id?.let { settings.selectChain(it, keepCustomRpc = true) } },
                        // The provider keys are retired (the core's `retire_provider_keys`):
                        // no card to test any more.
                        onProviderTest = { _ -> },
                        onFeedbackGithub = { runCatching { context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://github.com/mondaylabsltd/vela-wallet/issues"))) } },
                        onOpenLink = { value ->
                            val url = if (value.startsWith("http")) value else "https://$value"
                            runCatching { context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))) }
                        },
                        onRelayerRetry = { scope.launch { treasury = (application.container.relay.probeTreasury(100) as? SendTreasuryProbe.LowFloat)?.status } },
                        onAccountSelect = { index ->
                            settingsHaptic(VelaHaptic.Select)
                            session.addressAt(index)?.let { agent.person(intent("switch_account", "address" to it)) }
                        },
                        onAccountPrimary = { navController.push(VelaDestinations.CREATE) },
                        onAccountSecondary = { navController.push(VelaDestinations.WELCOME) },
                        onSelectTab = selectFromPushed,
                        // The way out of a signed-in wallet, on the row a person
                        // would look for it.
                        onSignOut = { agent.person(intent("sign_out")) },
                        onSheetSelect = { sheet, id ->
                            val prefsStore = application.container.preferences
                            // Each through the intents (`set_preference`, spec 103 D3), which
                            // do what these did: the core owns the currency and the
                            // default speed; the language and the formats are stored and
                            // take effect now.
                            when (sheet) {
                                SettingsOverlay.Currency -> setPreference(agent, "currency", id)
                                SettingsOverlay.FeeSpeed ->
                                    app.getvela.wallet.feature.send.core.FeeTier.entries
                                        .firstOrNull { it.name.equals(id, ignoreCase = true) && it != app.getvela.wallet.feature.send.core.FeeTier.Rapid }
                                        ?.let { setPreference(agent, "fee_speed", it.name.lowercase()) }
                                SettingsOverlay.Language ->
                                    setPreference(agent, "language", if (id == "system") app.getvela.wallet.core.data.Preferences.AUTO_LANGUAGE else id)
                                // Spec 049: the row id IS the wire key (the web's `formatSheet`).
                                SettingsOverlay.NumberFormat -> setPreference(agent, "number_format", NumberFormatKey.of(id).wire)
                                SettingsOverlay.DateFormat -> setPreference(agent, "date_format", DateFormatKey.of(id).wire)
                                SettingsOverlay.TimeFormat -> setPreference(agent, "time_format", TimeFormatKey.of(id).wire)
                                else -> Unit
                            }
                        },
                        // The field ids are the core's own enum names, put there by
                        // SettingsLive. The screen reports "this box changed"; which
                        // machine event that is stays here, so a new editable field
                        // is a line in one place rather than a callback per box.
                        onFieldEdited = { fieldId, value ->
                            endpointField(fieldId)?.let { settings.editEndpoint(it, value) }
                        },
                        onFieldCommitted = { fieldId ->
                            endpointField(fieldId)?.let { settings.commitEndpoint(it) }
                        },
                        onRemoveNetwork = { id ->
                            settings.networks.value.networks.firstOrNull { it.id == id }
                                ?.let { agent.person(intent("remove_network", "chain_id" to it.chain_id)) }
                        },
                        // The row carries a display id; the machine speaks chain
                        // ids. The network list already holds both, so the lookup
                        // is a read rather than a second identity to keep in sync.
                        onSearchNetwork = { query -> settings.searchNetworks(query) },
                        onConfirmAddNetwork = { addCheckedNetwork(agent, settings) },
                        // Spec 105: the list's switch opens the one switch prompt.
                        onSwitchSpace = { application.container.networkSpace.switcherOpen.value = true },
                        // A network the person added, to the space it is not in now.
                        onMoveNetwork = { id ->
                            settings.networks.value.networks.firstOrNull { it.id == id && it.is_custom }
                                ?.let { row -> settings.moveNetwork(row.id, testnet = !row.is_testnet) }
                        },
                        onAddNetworkSpace = { testnet ->
                            settingsHaptic(VelaHaptic.Select)
                            settings.chooseWizardSpace(testnet)
                        },
                        onPickNetwork = { chainId ->
                            settingsHaptic(VelaHaptic.Select)
                            chainId.toLongOrNull()?.let { settings.selectChain(it) }
                        },
                        // Spec 111 (B3): a network the person described — checked like any pick.
                        onDescribeNetwork = { described ->
                            settingsHaptic(VelaHaptic.Select)
                            settings.describeNetwork(described)
                        },
                        onOpenNetwork = { id ->
                            openNetworkId = id
                            settings.networks.value.networks
                                .firstOrNull { it.id == id }
                                ?.let { settings.expandOverride(it.chain_id) }
                        },
                        onResetEndpoints = { agent.person(intent("reset_service_endpoints")) },
                        // "Only use my node": the switch sends the core's event, as the web's does.
                        onOnlyMine = { chainId, on -> settings.setOnlyMine(chainId, on) },
                        onEndpointsOpened = { settings.openEndpoints() },
                        // Spec 102: the account's venue — by address, refused by the
                        // core (nothing written) when it cannot reach the keys.
                        onVenuePick = { venue ->
                            settingsHaptic(VelaHaptic.Select)
                            application.container.session.chooseSigningVenue(sessionView.address, venue)
                        },
                        onSigningPageAdd = { url, name -> settings.addSigningPage(url, name) },
                        onSigningPageRename = { url, name -> settings.renameSigningPage(url, name) },
                        onSigningPageRemove = { url ->
                            settings.removeSigningPage(url)
                            // Its trust went with it: no held "trusted" for a re-add.
                            application.container.signerPages.forget(url)
                        },
                        onSigningPageTrust = { url, _ ->
                            // The version is the check's own (`versionToTrust`), stored on that page.
                            scope.launch { application.container.signerPages.trust(url) }
                        },
                        // Spec 072: the providers page loads the saved keys and
                        // tests them; the endpoints page probes; the wizard starts
                        // clean — the phone web's own open events.
                        // The account sheet asks the balance core for every account's
                        // total, as the home's switcher does, and lets it go on close.
                        onOverlayShown = { shown ->
                            if (shown == SettingsOverlay.Accounts) {
                                application.container.wallet.switcherOpened(sessionView.accounts.map { it.address })
                            } else {
                                application.container.wallet.switcherClosed()
                            }
                        },
                        onPageShown = { shown ->
                            when (shown) {
                                // Spec 102: every listed page is checked when the list
                                // comes on screen, so each row says what is trusted about it.
                                SettingsPage.SigningPages -> settings.signingPages.value.pages.forEach { row ->
                                    scope.launch { application.container.signerPages.ensure(row.url) }
                                }
                                // …and the venue page's, so "trusted" is backed on every row.
                                SettingsPage.Venue -> liveModel.venue?.choices.orEmpty().mapNotNull { it.page?.url }.forEach { url ->
                                    scope.launch { application.container.signerPages.ensure(url) }
                                }
                                SettingsPage.Endpoints -> settings.openEndpoints()
                                SettingsPage.AddNetwork -> settings.resetWizard()
                                else -> Unit
                            }
                        },
                    ),
                )
            }

            composable(VelaDestinations.SETTINGS_GALLERY) {
                SettingsGalleryScreen(
                    systemDarkTheme = settingsDark ?: darkTheme,
                    initialState = settingsState,
                )
            }

            composable(VelaDestinations.FLOWS_GALLERY) {
                FlowGalleryScreen(systemDarkTheme = darkTheme, initialState = startFlowState)
            }

            composable(VelaDestinations.SIGNING_GALLERY) {
                app.getvela.wallet.feature.signing.gallery.SigningGalleryScreen(
                    systemDarkTheme = darkTheme,
                    initialState = signingState,
                )
            }

            composable(VelaDestinations.SIGNTHIS_GALLERY) {
                app.getvela.wallet.feature.signing.gallery.SignThisGalleryScreen(board = signthisBoard)
            }
        }
    }
    identiconViewer?.let { seed ->
        IdenticonViewerSheet(address = seed, onDismiss = { identiconViewer = null })
    }

    // r18-3 (§33): until the session has read the account store, the root
    // draws the page's own ground over the NavHost: no Welcome with live
    // buttons, no other account's home. Bounded (LaunchFront.HOLD_MS
    // from the session's Wallet); the developer routes are exempt.
    if (startDestination !in DEVELOPER_ROUTES) {
        LaunchGround(navController = navController, route = session.allowedRoute)
    }

    // Hosted OUTSIDE the NavHost, deliberately. A prompt can be raised by either
    // machine, and the login machine runs while Welcome is on screen — so a
    // sheet nested in one route's composable would vanish the moment the route
    // guard moved, taking the question with it and leaving the core waiting for
    // an answer nobody can give.
    // Spec 047 D10: the last run's crash, or a core fault, raised once.
    CrashSheet(strings = LocalVelaStrings.current, version = BuildConfig.VERSION_NAME)
    // Spec 111 (D5): a passkey this device has no account for signed — the
    // wallet's address is asked for, and the same signature is used with it.
    // Hosted here for the reason the flow sheet is: Welcome may move under it.
    if (onboarding.loginView.needsAddress && onboarding.pending == null) {
        app.getvela.wallet.feature.onboarding.flow.AddressSheet(
            reading = onboarding.loginView.readingChain,
            onContinue = onboarding::addressEntered,
            onCancel = onboarding::cancelSignIn,
        )
    }
    onboarding.pending?.let { prompt ->
        FlowSheet(
            kind = prompt.kind,
            confirmable = prompt.confirmable,
            onAnswer = onboarding::answerPrompt,
        )
    }

    // The app-owned CTAP-over-USB path's own ceremony dialogs — the PIN, the
    // which-wallet picker and the touch prompt a system passkey sheet would
    // otherwise draw. Hosted OUTSIDE the NavHost for the same reason the flow
    // sheet is: the login machine can raise them while Welcome is on screen.
    onboarding.pendingPin?.let { pin ->
        UsbPinDialog(
            product = pin.product,
            retries = pin.retries,
            isRetry = pin.isRetry,
            onSubmit = onboarding::answerPin,
        )
    }
    onboarding.pendingWalletPick?.let { pick ->
        UsbWalletPicker(
            choices = pick.choices,
            onPick = onboarding::answerWalletPick,
        )
    }
    onboarding.usbTouchWaiting?.let { touch ->
        UsbTouchIndicator(kind = touch.kind, product = touch.product, onCancel = onboarding::cancelCable)
    }
    onboarding.cableQr?.let { payload ->
        CableQrSheet(
            payload = payload,
            chooser = if (onboarding.cableQrCreates) {
                app.getvela.wallet.feature.onboarding.flow.KeyChooser.Create
            } else {
                app.getvela.wallet.feature.onboarding.flow.KeyChooser.SignIn
            },
            // Issue #459: put away, the phone ceremony ends — sign-in, create,
            // recovery and a send signed with a phone-held key alike.
            onCancel = onboarding::cancelCable,
        )
    }
    // Spec 071/075: every Trusted Signer sheet, hosted OUTSIDE the NavHost for
    // the same reason the flow sheet is — a create, a sign-in, a send and a
    // dApp request can each raise one, and the route under it moves while the
    // page is open. The dApp sheet draws the waiting card itself, so the
    // standalone one is only for a request no signing sheet is showing.
    run {
        val trustedSignerHost = application.container.trustedSigner
        val trustedSignerSheet by trustedSignerHost.state.collectAsStateWithLifecycle()
        val signingUp by application.container.signing.collectAsStateWithLifecycle()
        val csStrings = LocalVelaStrings.current
        // Spec 102 D4: a send on a page venue raises the hand-off card first —
        // where, with which key, what is trusted about the page — and the
        // page opens on its Open. The send confirm draws it in place (above);
        // this sheet is for a hand-off that finds no confirm on screen.
        val handing = trustedSignerSheet as? TrustedSignerChannel.State.Handoff
        if (handing != null && signingUp == null && !sendConfirmUp) {
            val handoffChecks by application.container.signerPages.checks.collectAsStateWithLifecycle()
            handoffChecks.size // read: a landed check redraws the line
            // No send screen under this sheet shows the fee, so the card
            // restates what the send was priced at — its fee session and speed
            // control, through `handoffFeeRow` — drawn with the send screen's
            // own fee line: one quiet row, no control (D-18). A fee is on
            // screen once.
            val handoffSend = application.container.send
            val sendFeeJson by handoffSend.feeJson.collectAsStateWithLifecycle()
            val sendSpeedJson by handoffSend.speedJson.collectAsStateWithLifecycle()
            val sendFee by handoffSend.fee.collectAsStateWithLifecycle()
            val sendView by handoffSend.send.collectAsStateWithLifecycle()
            val handoffNetworks by application.container.settings.networks.collectAsStateWithLifecycle()
            val handoffCurrency by application.container.settings.currency.collectAsStateWithLifecycle()
            val handoffPages by application.container.settings.signingPages.collectAsStateWithLifecycle()
            val handoffScope = rememberCoroutineScope()
            val handoffFee = remember(sendFeeJson, sendSpeedJson, sendFee, sendView, handoffNetworks, handoffCurrency, csStrings) {
                SendLive.handoffFee(
                    sendFeeJson, sendSpeedJson, sendFee, sendView,
                    SendLive.Context(
                        strings = csStrings,
                        chainNames = handoffNetworks.networks.associate { it.chain_id.toInt() to it.display_name },
                        explorers = emptyMap(),
                        money = WalletLive.Money.of(handoffCurrency, strings.language).inSpace(space),
                        fromName = "",
                        fromAddress = "",
                    ),
                )
            }
            app.getvela.wallet.feature.signing.HandoffSheet(
                model = app.getvela.wallet.feature.signing.SigningLive.handoffModel(
                    app.getvela.wallet.feature.signing.SigningLive.Handoff(
                        page = handing.page,
                        key = handing.key,
                        line = application.container.signerPages.line(handing.page),
                        saved = app.getvela.wallet.feature.signing.SigningLive.savedPage(handoffPages.pages, handing.page),
                    ),
                    csStrings,
                    fee = handoffFee,
                ),
                onOpen = trustedSignerHost::open,
                onCancel = trustedSignerHost::cancel,
                cancel = csStrings.t("common.cancel"),
                onTrust = { handoffScope.launch { runCatching { application.container.signerPages.trust(handing.page) } } },
            )
        }
        if (trustedSignerSheet is TrustedSignerChannel.State.Waiting && signingUp == null) {
            app.getvela.wallet.feature.signing.SigningLive.trustedSignerWait(
                app.getvela.wallet.feature.signing.SigningLive.Context(
                    strings = csStrings, chainName = "", chainDot = androidx.compose.ui.graphics.Color.Unspecified,
                    nativeSymbol = "", walletName = "", walletAddress = "", trustedSignerWaiting = true,
                    trustedSignerUnreachable = (trustedSignerSheet as? TrustedSignerChannel.State.Waiting)?.unreachable == true,
                    trustedSignerTitle = (trustedSignerSheet as? TrustedSignerChannel.State.Waiting)?.title,
                    // Spec 102: a ceremony's key row ("New key on | …", "Confirm with | …").
                    trustedSignerKey = (trustedSignerSheet as? TrustedSignerChannel.State.Waiting)?.key,
                ),
            )?.let { waitModel ->
                app.getvela.wallet.feature.signing.TrustedSignerWaitingSheet(
                    model = waitModel,
                    onReopen = trustedSignerHost::reopen,
                    onCancel = trustedSignerHost::cancel,
                )
            }
        }
    }
    // Spec 110: SignThis's own card — a ceremony's short sheet and its wait,
    // the extension's refusal (B18), and a signature's wait when no signing
    // sheet is up to show it (a send) — hosted out here for the reason the
    // Trusted Signer's are: a create, a sign-in and a send can each raise it.
    run {
        val signThisHost = application.container.signThis
        val card by signThisHost.state.collectAsStateWithLifecycle()
        val checksState by app.getvela.wallet.feature.signing.signthis.SignThisChecks.state.collectAsStateWithLifecycle()
        val signingUp by application.container.signing.collectAsStateWithLifecycle()
        val cardStrings = LocalVelaStrings.current
        // Spec 110 I2: what Elume says of a signature's request, beside it —
        // the send's wait (seen on coming back from SignThis's tab) and the
        // code an account that signs on a computer shows.
        val elumeHost = application.container.elume
        val elumeHostState by elumeHost.state.collectAsStateWithLifecycle()
        val elumeHostExplained by elumeHost.explain.state.collectAsStateWithLifecycle()
        val cardElume = remember(card, elumeHostState, elumeHostExplained, cardStrings) {
            card?.takeIf { it.forSignature }?.let { app.getvela.wallet.feature.elume.ElumeBlocks.statusView(elumeHost, it.expect, cardStrings) }
        }
        card?.takeIf { !it.byHand && !(it.forSignature && signingUp != null) }?.let { shown ->
            app.getvela.wallet.feature.signing.signthis.SignThisCardSheet(
                card = shown,
                gate = app.getvela.wallet.feature.signing.signthis.SignThisGateModel.of(checksState, cardStrings),
                strings = cardStrings,
                onAnswer = signThisHost::answer,
                onReopen = signThisHost::reopen,
                onUse = signThisHost::use,
                elume = cardElume,
            )
        }
        // Spec 110, "A phone and the extension": the code, the camera and
        // paste, over everything — the signing sheet that asked included.
        val byHandActivity = LocalContext.current.let { ctx ->
            generateSequence(ctx) { (it as? android.content.ContextWrapper)?.baseContext }.filterIsInstance<app.getvela.wallet.MainActivity>().firstOrNull()
        }
        card?.takeIf { it.byHand }?.let { shown ->
            app.getvela.wallet.feature.signing.signthis.SignThisByHand(
                card = shown,
                strings = cardStrings,
                elume = cardElume,
                actions = remember(signThisHost, byHandActivity) {
                    app.getvela.wallet.feature.signing.signthis.ByHandActions.of(signThisHost) {
                        byHandActivity?.requestCameraPermission() ?: false
                    }
                },
            )
        }
        // Why nothing was signed is said where the Trusted Signer's is: in the
        // dApp sheet, or as a toast over a send (the wallet route's notice).
    }
    // Spec 110 D14, D15: Recovery mode's one screen, over whatever is up.
    run {
        val open by app.getvela.wallet.feature.settings.RecoveryMode.screenOpen.collectAsStateWithLifecycle()
        val rpId by app.getvela.wallet.feature.settings.RecoveryMode.rpId.collectAsStateWithLifecycle()
        if (open) {
            app.getvela.wallet.feature.signing.signthis.RecoveryModeSheet(
                strings = LocalVelaStrings.current,
                rpId = rpId,
                onClose = { app.getvela.wallet.feature.settings.RecoveryMode.close() },
            )
        }
    }
    // The scan method's "Location needs to be on" explainer (API ≤30) — ABOVE
    // the QR sheet, since the ceremony that raised it is the one showing the QR.
    onboarding.pendingLocationAsk?.let {
        LocationAskSheet(onAnswer = onboarding::answerLocationAsk)
    }
    // The USB method's "insert your key" waiter — it dismisses itself the
    // moment a key enumerates; closing it cancels the ceremony.
    onboarding.pendingInsertKey?.let { ask ->
        InsertKeySheet(
            otgLooksOff = ask.otgLooksOff,
            onCancel = onboarding::cancelInsertKey,
        )
    }

    // The way back out of a signed-in wallet.
    //
    // Rendered from `session.signOut`, which carries the machine's own warning
    // (spec 111: a multi-key wallet here not known to be active on Ethereum) —
    // an answer rather than this screen's guess.
    session.signOut?.let { sheet ->
        SignOutSheet(
            unrecoverableWarning = sheet.unrecoverableWarning,
            unrecoverable = session.unrecoverable,
            accountCount = sheet.accountCount,
            onConfirm = {
                ParallelSpaceHook.leave()
                application.container.session.signOutConfirmed()
            },
            onDismiss = { application.container.session.signOutDismissed() },
        )
    }

    // The AI agent (spec 103): its capsule over every route, and its request,
    // asked here in the wallet.
    AgentCapsule(agent)
    AgentApprovalDialog(agent)
    // Spec 105: the switch prompt — the home's label, the testnet bar and
    // Settings → Networks open it; the answer is the person's own
    // `set_network_space`, the road an agent's request takes.
    if (spaceSwitcherOpen) {
        app.getvela.wallet.feature.wallet.components.NetworkSpaceSwitchSheet(to = space.other) { switching ->
            application.container.networkSpace.switcherOpen.value = false
            if (switching) agent.person(intent("set_network_space", "space" to space.other.wire))
        }
    }
    // Spec 043: the parallel space's badge, over every route while active;
    // nothing in release, nothing outside the space.
    ParallelSpaceHook.Badge()
    }
    }
}

/**
 * The tab bar's routes: 钱包 and 设置, and a move between the two must look
 * like an in-place swap.
 */
private val TAB_ROUTES = setOf(VelaDestinations.WALLET, VelaDestinations.SETTINGS)

/** navigation-compose's own default fade, kept for every move that is not a tab. */
private const val ROUTE_FADE_MS = 700

/**
 * What this device may say about itself in a report — five named fields,
 * never an address, a balance or an endpoint URL. One builder for the
 * Settings report and a relay stop's (issue #466), so the two previews agree.
 */
private fun reportFacts(language: String, unreachable: List<String>): BugReport.DeviceFacts = BugReport.DeviceFacts(
    version = BuildConfig.VERSION_NAME,
    commit = BuildConfig.GIT_COMMIT,
    platform = "Android ${android.os.Build.VERSION.RELEASE}",
    language = language,
    unreachable = unreachable,
    failures = VelaLog.recentFailures(),
)

/** Issue 462: how often the hero's "Updated 2m" reads the clock again — at least every 30 s. */
private const val UPDATED_LABEL_TICK_MS = 30_000L

/**
 * A tab to a tab — pushes, swaps and pops alike — cuts instead of fading.
 *
 * The NavHost default is a 700 ms crossfade, which drew both screens at once
 * for most of a second every time 设置 was tapped: the Android tab bar felt
 * sluggish where iOS and the
 * desktop did not (founder-found, 2026-09-26).
 */
private fun AnimatedContentTransitionScope<NavBackStackEntry>.betweenTabs(): Boolean =
    initialState.destination.route in TAB_ROUTES && targetState.destination.route in TAB_ROUTES

/**
 * Move without stacking.
 *
 * The route guard can fire more than once for one decision — a recomposition, a
 * second view from the same dispatch — and each firing must be idempotent, or
 * the back stack fills with copies of the wallet and the system back button
 * walks through them one at a time.
 */
/**
 * Forward navigation INSIDE the app: the screen we came from stays on the
 * stack, so both the screen's own back affordance and the system's return to
 * it. [navigateSingleTop] is the other kind — a swap the session guard makes
 * when the core says a whole different route is allowed now.
 */
private fun NavHostController.push(route: String) {
    if (currentDestination?.route == route) return
    navigate(route) { launchSingleTop = true }
}

private fun NavHostController.navigateSingleTop(route: String) {
    if (currentDestination?.route == route) return
    navigate(route) {
        launchSingleTop = true
        popUpTo(graph.startDestinationId) { inclusive = true }
    }
}

/**
 * Replace whatever sits above the wallet with [route], without stacking one
 * route on another. A no-op on the route itself, like [push].
 */
private fun NavHostController.swapOverWallet(route: String) {
    if (currentDestination?.route == route) return
    navigate(route) {
        launchSingleTop = true
        popUpTo(VelaDestinations.WALLET)
    }
}

/**
 * Pop the route on top, never the last one. A bare `popBackStack()` on the
 * only entry empties the NavHost, and an empty NavHost is a blank app that
 * neither Back (the task moves to the back) nor a relaunch (`singleTop`)
 * recovers — a double-tap on a back affordance during the exit fade is all
 * it takes (spec 047, device-found 2026-09-12).
 */
private fun NavHostController.popUnlessRoot() {
    if (previousBackStackEntry != null) popBackStack()
}

/**
 * `0x14fB1f…D1eA5c` — the phone's short form, matching the wallet header's own
 * truncation so one account never reads as two.
 */
private fun shortenAddress(address: String): String = app.getvela.wallet.core.format.ShortAddress.of(address)

private fun android.content.Context.openUrl(url: String) {
    runCatching {
        startActivity(
            android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url)),
        )
    }
}

/**
 * Which core field a settings box belongs to, by the id its model carries.
 *
 * `null` for a box no machine owns yet — the search fields, the add-network
 * form. Those still render and still accept typing; nothing listens, and that
 * is honest until spec 041 brings the chain index they need.
 */
private fun endpointField(fieldId: String): NetEndpointField? =
    NetEndpointField.entries.firstOrNull { it.name == fieldId }

/** Reached only by the `vela.startDestination` extra; the guard leaves them alone. */
internal val DEVELOPER_ROUTES = setOf(
    VelaDestinations.GALLERY,
    VelaDestinations.FLOWS_GALLERY,
    VelaDestinations.SETTINGS_GALLERY,
    VelaDestinations.SIGNING_GALLERY,
    VelaDestinations.SIGNTHIS_GALLERY,
    VelaDestinations.IMPORT,
)

private const val PRIVACY_URL = "https://getvela.app/privacy"
private const val TERMS_URL = "https://getvela.app/terms"

/** The flow states that show somebody their own address. */
private val RECEIVE_STATES = setOf(FlowState.R1, FlowState.R2)

/**
 * §37: every screen of the receive flow — the list, the code, the request and
 * the share card — none of which shows an address the core says not to.
 */
private val RECEIVE_FLOW_STATES = setOf(FlowState.R1, FlowState.R2, FlowState.R2X, FlowState.R3, FlowState.R4)

/** Spec 043: the drawn send states; the flow stack holds SD1 while the send is live. */
private val SEND_STATES = setOf(
    FlowState.S1,
    FlowState.SD1, FlowState.SD1B, FlowState.SD2, FlowState.SD2B, FlowState.SD2C, FlowState.SD2D,
    FlowState.SD2F, FlowState.SD3, FlowState.SD3B, FlowState.SD3C, FlowState.SD3F,
    FlowState.SD4A, FlowState.SD4B, FlowState.SD4C,
)

/**
 * The core's refusal, in the core's words (spec 043 phase 3; phase 5 gives
 * every kind its own sentence). Never a spinner: the machine already stopped.
 */
@Composable
internal fun SendAlertDialog(kind: SendAlertKind, strings: VelaStrings, chainName: String, onDismiss: () -> Unit) {
    val (title, body) = SendLive.alertText(kind, strings, chainName)
    androidx.compose.material3.AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            androidx.compose.material3.TextButton(onClick = onDismiss) {
                androidx.compose.material3.Text(strings.t(I18nKeys.Common.GOT_IT))
            }
        },
        title = { androidx.compose.material3.Text(title) },
        text = { if (body.isNotEmpty()) androidx.compose.material3.Text(body) },
    )
}

/**
 * Where a pay link points.
 *
 * A phone has no origin to read, so the shell supplies the public one — the
 * core never touches a location.
 */
private const val PAY_LINK_BASE = "https://getvela.app/pay"

/**
 * The drawn flow screens, showing this device's facts.
 *
 * Only the receive screens are live in spec 041; sending is 042, and the rest
 * keep their fixtures rather than pretending. **The address is replaced
 * unconditionally** — a receive screen is the one place in this app where a
 * stale value is unrecoverable, so an empty session renders no address rather
 * than the drawn one.
 */
@Suppress("LongParameterList")
private fun liveFlow(
    drawn: FlowScreenModel,
    address: String,
    name: String,
    networks: NetView,
    request: PaymentRequestView,
    balances: BalanceView,
    feed: FeedView,
    currency: CurrencyView,
    chainNames: Map<Int, String>,
    selected: String?,
    strings: VelaStrings,
    manageTokens: MtokView = MtokView(),
    chainFilter: Int? = null,
    explorers: Map<Int, String> = emptyMap(),
    /** Spec 105: the testnet space is in front — no holding has a worth to show. */
    noValue: Boolean = false,
    /** The history's rows, built off the main thread for [feed] ([HistoryPrebuilt]); used only when they are this feed's. */
    history: HistoryPrebuilt? = null,
): FlowScreenModel = drawn.copy(
    base = when (val base = drawn.base) {
        is FlowBase.Receive -> FlowBase.Receive(
            // The same per-chain colour the wallet's own asset rows use, so a
            // network is the same colour wherever it appears.
            FlowLive.receiveNetworks(base.model, networks, address, WalletLive::badge),
        )
        is FlowBase.History ->
            FlowBase.History(
                FlowLive.history(
                    base.model, feed, strings, chainFilter = chainFilter, chainNames = chainNames,
                    shownAccount = address,
                    prebuilt = history?.takeIf { it.feed === feed && it.strings === strings && it.chainNames == chainNames }?.groups,
                ),
            )
        is FlowBase.Assets ->
            FlowBase.Assets(FlowLive.assets(base.model, balances, chainNames, currency, chainFilter, FlowFixtures.assetsEmpty(strings), strings.language, noValue = noValue, lastSeen = { strings.t(app.getvela.wallet.core.i18n.I18nKeys.SettingsUi.LAST_SEEN, mapOf("amount" to it)) }))
        else -> drawn.base
    },
    sheet = when (val sheet = drawn.sheet) {
        is FlowSheet.ReceiveQr ->
            FlowSheet.ReceiveQr(FlowLive.receiveQr(sheet.model, address, name, request, explorers, strings))
        // **A detail with no target shows nothing, not a fixture.** A screen
        // about the wrong payment and one about the right payment look equally
        // authoritative, and only one of them is wrong.
        is FlowSheet.TxDetail ->
            FlowLive.txDetail(
                sheet.model, feed, selected, strings, chainNames, explorers,
                // r18-9: the testnet space's Activity detail says no "≈ $0.30".
                WalletLive.Money.of(currency, strings.language).let { if (noValue) it.withoutValue() else it },
                nativeSymbols = networks.networks.associate { it.chain_id.toInt() to it.native_symbol },
            )?.let(FlowSheet::TxDetail)
        is FlowSheet.TokenDetail -> FlowLive.tokenDetail(
            fallback = sheet.model,
            view = balances,
            feed = feed,
            id = selected,
            chainNames = chainNames,
            currency = currency,
            strings = strings,
            explorers = explorers,
            noValue = noValue,
        )?.let(FlowSheet::TokenDetail)
        is FlowSheet.AddToken -> FlowSheet.AddToken(FlowLive.addToken(sheet.model, manageTokens, strings))
        else -> drawn.sheet
    },
)

/**
 * The history's day groups for one feed, built on a background thread while
 * the wallet is on screen (perf, r10 follow-up): opening the 200-row history
 * then draws rows that already exist instead of building them in its first
 * frame (an 80 ms frame on a Redmi K40, and the run of stuffed buffers behind
 * it). Matched by identity: rows built for another feed are never shown.
 */
private class HistoryPrebuilt(
    val feed: FeedView,
    val strings: VelaStrings,
    val chainNames: Map<Int, String>,
    val groups: List<app.getvela.wallet.feature.wallet.ActivityGroupModel>,
)

/** Spec 048: the asset a receive code is asked for — a token detail's 收款, or a network row's QR. */
private data class ReceiveAssetPick(val chainId: Int, val tokenAddress: String?, val symbol: String, val decimals: Int, val networkName: String)

/** An intent, as the AI agent's runner takes it (spec 103 D3): its `type` and its fields. */
private fun intent(type: String, vararg fields: Pair<String, Any?>): JSONObject =
    JSONObject().put("type", type).also { json ->
        fields.forEach { (key, value) ->
            json.put(key, when (value) {
                null -> JSONObject.NULL
                is List<*> -> JSONArray(value)
                else -> value
            })
        }
    }

/** The account at a switcher's row, by its address. */
private fun SessionView.addressAt(index: Int): String? =
    (accounts.firstOrNull { it.index == index } ?: accounts.getOrNull(index))?.address

/** The core's settings page names, as this Settings lays them out: a row or a sheet of its home opens the home. */
private fun agentSettingsPage(name: String?): SettingsPage = when (name) {
    "networks" -> SettingsPage.Networks
    "rpc-providers" -> SettingsPage.RpcProviders
    "endpoints" -> SettingsPage.Endpoints
    "storage" -> SettingsPage.Storage
    "about" -> SettingsPage.About
    "agent" -> SettingsPage.Agent
    "signing-pages" -> SettingsPage.SigningPages
    "signing-venue" -> SettingsPage.Venue
    else -> SettingsPage.Home
}

/** One of the preferences, set as Settings sets it — through the intents. */
private fun setPreference(agent: AgentStore, kind: String, value: String) =
    agent.person(intent("set_preference", "preference" to JSONObject().put("kind", kind).put("value", value)))

/** The add wizard's Add, on the chain it checked. */
private fun addCheckedNetwork(agent: AgentStore, settings: app.getvela.wallet.feature.settings.core.SettingsController) {
    val wizard = settings.networksJson.value?.let { runCatching { JSONObject(it).optJSONObject("wizard") }.getOrNull() }
    val chainId = wizard?.optJSONObject("chain_info")?.optLong("chain_id")?.takeIf { it > 0 }
    if (chainId == null) {
        settings.confirmAddNetwork()
        return
    }
    val rpc = wizard.optString("custom_rpc").trim()
    agent.person(intent("add_network", "chain_id" to chainId, "rpc_url" to rpc.ifEmpty { null }))
}

/**
 * The review's confirm: the person's own `submit_transfer`, as an agent's
 * request asks for it — the slide, and the passkey after it — naming the
 * review the tap was drawn on ([review]).
 */
private fun confirmTransfer(agent: AgentStore, send: app.getvela.wallet.feature.send.core.SendController, review: String?) {
    val operation = agent.reviewing() ?: return send.slideConfirm(review)
    agent.person(intent("submit_transfer", "operation" to operation, "review" to review))
}

/** Phase 3: the wallet flow a launcher shortcut or the Scan tile names. */
internal fun launchFlowEntry(flow: app.getvela.wallet.core.platform.LaunchEntry.Flow): WalletFlowEntry = when (flow) {
    app.getvela.wallet.core.platform.LaunchEntry.Flow.Send -> WalletFlowEntry.Send
    app.getvela.wallet.core.platform.LaunchEntry.Flow.Receive -> WalletFlowEntry.Receive
    app.getvela.wallet.core.platform.LaunchEntry.Flow.Scan -> WalletFlowEntry.Scan
}

/** The last signing sheet drawn and its context, kept for the ending's header — not observed. */
private class LastSigning {
    var value: Pair<app.getvela.wallet.feature.signing.SigningScreenModel, app.getvela.wallet.feature.signing.SigningLive.Context>? = null
}
