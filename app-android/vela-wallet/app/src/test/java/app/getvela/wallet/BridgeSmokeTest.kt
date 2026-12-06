package app.getvela.wallet

import app.getvela.wallet.core.crux.CoreHost
import app.getvela.wallet.core.crux.JsonShell
import app.getvela.wallet.core.crux.asBridge
import app.getvela.wallet.feature.send.core.BatchEvent
import app.getvela.wallet.feature.send.core.BatchOperation
import app.getvela.wallet.feature.send.core.BatchShellResult
import app.getvela.wallet.feature.send.core.BatchToken
import app.getvela.wallet.feature.send.core.BatchUnit
import app.getvela.wallet.feature.send.core.BatchView
import uniffi.vela_core_uniffi.BatchImportCore
import app.getvela.wallet.feature.signing.core.ClearOperation
import app.getvela.wallet.feature.signing.core.ClearProbe
import app.getvela.wallet.feature.signing.core.ClearShellResult
import app.getvela.wallet.feature.signing.core.ClearSigningEvent
import app.getvela.wallet.feature.signing.core.ClearSigningView
import app.getvela.wallet.feature.signing.core.GuardEvent
import app.getvela.wallet.feature.signing.core.GuardOperation
import app.getvela.wallet.feature.signing.core.GuardShellResult
import app.getvela.wallet.feature.signing.core.GuardView
import app.getvela.wallet.feature.signing.core.SignEvent
import app.getvela.wallet.feature.signing.core.SignOperation
import app.getvela.wallet.feature.signing.core.SignShellResult
import app.getvela.wallet.feature.signing.core.SignView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.KSerializer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import uniffi.vela_core_uniffi.ApprovalGuardCore
import uniffi.vela_core_uniffi.ClearSigningCore
import uniffi.vela_core_uniffi.SignRequestCore

/**
 * Spec 044 T009: each of the signing machines (and the batch importer) is
 * created, receives its first event, answers a view, and faults on nothing. The
 * executors are stubs that answer the neutral shape; the point is the
 * bridge and the wire, not the arms.
 */
class BridgeSmokeTest {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val faults = ArrayList<String>()

    @After
    fun stop() = scope.cancel()

    private fun <V : Any, O : Any, R : Any> host(
        bridge: app.getvela.wallet.core.crux.CoreBridge,
        initial: V,
        view: KSerializer<V>,
        op: KSerializer<O>,
        res: KSerializer<R>,
        answer: (O) -> R,
    ): CoreHost<V> = CoreHost(
        bridge = bridge,
        scope = scope,
        initial = initial,
        serializer = view,
        perform = JsonShell.perform(op, res) { operation -> answer(operation) },
        escapedFailure = JsonShell.escapedFailure(op, res, fallback = answer(dummyOf(op)), answer = answer),
        onFault = { error -> faults += error.toString() },
    )

    @Suppress("UNCHECKED_CAST")
    private fun <O : Any> dummyOf(op: KSerializer<O>): O = when (op.descriptor.serialName) {
        SignOperation.serializer().descriptor.serialName -> SignOperation.SwitchActiveAccount(0) as O
        ClearOperation.serializer().descriptor.serialName -> ClearOperation.Now as O
        GuardOperation.serializer().descriptor.serialName -> GuardOperation.ReadTokenMetadata(1, emptyList()) as O
        BatchOperation.serializer().descriptor.serialName -> BatchOperation.PickFile as O
        else -> error("no dummy for ${op.descriptor.serialName}")
    }

    @Test
    fun `the signing machines and the batch importer answer their first event without a fault`() = runBlocking {
        val sign = host(SignRequestCore().asBridge(), SignView(), SignView.serializer(), SignOperation.serializer(), SignShellResult.serializer()) { op ->
            when (op) {
                is SignOperation.SendResponse -> SignShellResult.Responded
                is SignOperation.CheckBundlerFunding -> SignShellResult.PreCheck(null)
                is SignOperation.AttemptSponsorship -> SignShellResult.Sponsorship(app.getvela.wallet.feature.signing.core.SignSponsorship.Denied(null))
                is SignOperation.SignAndSubmit -> SignShellResult.Submit(app.getvela.wallet.feature.signing.core.SignSubmitOutcome.Failed("stub"), 0.0)
                is SignOperation.PersistRecord -> SignShellResult.RecordPersisted
                is SignOperation.UpdateRecord -> SignShellResult.RecordUpdated
                is SignOperation.ClearToPost -> SignShellResult.Responded
                is SignOperation.DeleteRecord -> SignShellResult.RecordUpdated
                is SignOperation.SwitchActiveAccount -> SignShellResult.AccountSwitched
                is SignOperation.SimVerdictTimer -> SignShellResult.SimVerdictTimerFired(op.id, op.round)
                is SignOperation.ReadSafeOwner -> SignShellResult.SafeOwnerRead(op.id, op.chain_id, op.safe, app.getvela.wallet.feature.signing.core.SafeOwnerAnswer.Unreachable("stub"))
            }
        }
        sign.dispatch(SignEvent.NetworksChanged(listOf(1, 100)), SignEvent.serializer())
        val networks = withTimeout(10_000) { sign.view.first { true } }
        assertEquals(SignView().surface, networks.surface)

        val clear = host(ClearSigningCore().asBridge(), ClearSigningView(), ClearSigningView.serializer(), ClearOperation.serializer(), ClearShellResult.serializer()) { op ->
            when (op) {
                is ClearOperation.HttpGet -> ClearShellResult.DescriptorFetched(op.path, null)
                is ClearOperation.RpcEthCall -> ClearShellResult.RpcAnswer(op.probe, op.chain_id, op.to, null, true)
                is ClearOperation.SelectorDbLookup -> ClearShellResult.SelectorCandidates()
                is ClearOperation.Timer -> ClearShellResult.TimedOut(op.token)
                ClearOperation.Now -> ClearShellResult.Clock(1.0e12)
                is ClearOperation.RpcGetCode -> ClearShellResult.RpcAnswer(ClearProbe.Code, op.chain_id, op.address, null, false)
            }
        }
        clear.dispatch(ClearSigningEvent.Cleared, ClearSigningEvent.serializer())
        assertEquals(ClearSigningView().surface, withTimeout(10_000) { clear.view.first { true } }.surface)

        val guard = host(ApprovalGuardCore().asBridge(), GuardView(), GuardView.serializer(), GuardOperation.serializer(), GuardShellResult.serializer()) { op ->
            when (op) {
                is GuardOperation.ReadTokenMetadata -> GuardShellResult.MetaResolved(null)
                is GuardOperation.ReadErc20Allowance -> GuardShellResult.AllowanceRead(null)
                is GuardOperation.ReadErc20Balance -> GuardShellResult.BalanceRead(null)
            }
        }
        guard.dispatch(GuardEvent.RevokeChosen, GuardEvent.serializer())
        withTimeout(10_000) { guard.view.first { true } }

        // The payroll batch (spec 045): open with a token, paste two rows,
        // the core parses and (rate resolved) prices them.
        val batch = host(BatchImportCore().asBridge(), BatchView(), BatchView.serializer(), BatchOperation.serializer(), BatchShellResult.serializer()) { op ->
            when (op) {
                is BatchOperation.FetchUsdFiatRate -> BatchShellResult.RateResolved(op.code, 1.0)
                BatchOperation.PickFile -> BatchShellResult.FilePickCancelled
                is BatchOperation.SaveTemplateFile -> BatchShellResult.TemplateSaved
            }
        }
        batch.dispatch(
            BatchEvent.Open(BatchToken("USDT", 6, "100", 1.0), "USD", 60),
            BatchEvent.serializer(),
        )
        batch.dispatch(BatchEvent.SetUnit(BatchUnit.Token), BatchEvent.serializer())
        batch.dispatch(
            BatchEvent.SetRawText("0x76875e38fc6Bc2dEDCaed807cE00782DB5C0D141, 1\n0x88cCA0EeDbF2C4426110bbFc998F048689266894, 2"),
            BatchEvent.serializer(),
        )
        val parsed = withTimeout(10_000) { batch.view.first { it.recipient_count == 2 } }
        assertTrue(parsed.can_apply)
        assertEquals("3", parsed.total_token)

        assertTrue("no core faults: $faults", faults.isEmpty())
    }
}
