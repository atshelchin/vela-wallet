package app.getvela.wallet

import app.getvela.wallet.feature.onboarding.core.OnboardingExecutor
import app.getvela.wallet.feature.onboarding.core.PasskeyFailure
import app.getvela.wallet.feature.onboarding.core.ChainReader
import app.getvela.wallet.feature.wallet.core.ChainReads
import app.getvela.wallet.feature.wallet.core.RpcResult
import kotlinx.coroutines.runBlocking
import app.getvela.wallet.feature.onboarding.core.SessionExecutor
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The failure contract, and the exhaustiveness the compiler cannot give us.
 *
 * The bridge is JSON, so `OnboardingExecutor`'s branch is a `when`
 * over strings rather than the desktop's `match` over an enum — the compiler
 * will not notice an operation nobody handled. **This file is that check.** An
 * operation with no failure variant leaves the core waiting forever on an effect
 * nobody answers, which presents as a spinner that never stops, with no error
 * anywhere.
 */
class OnboardingExecutorTest {

    private fun operation(type: String) = JSONObject().put("type", type)

    @Test
    fun everyOperationOwnsAFailureVariant() {
        // Ten since spec 111: no registry, group key, member proof, outbox
        // or health probe; one chain read.
        assertEquals(10, OnboardingExecutor.OPERATIONS.size)
        OnboardingExecutor.OPERATIONS.forEach { type ->
            val answer = OnboardingExecutor.failureFor(operation(type), RuntimeException("boom"))
            assertNotNull("no failure variant for `$type`", answer.optString("type"))
            assertTrue("empty failure variant for `$type`", answer.optString("type").isNotEmpty())
        }
    }

    @Test
    fun anUnknownOperationIsLoudRatherThanSilent() {
        val thrown = runCatching {
            OnboardingExecutor.failureFor(operation("teleport_wallet"), RuntimeException())
        }.exceptionOrNull()
        assertNotNull("an unknown operation must throw, not answer", thrown)
    }

    /**
     * The session machine's operations, all of them — a count, because the
     * failure map below answers by NAME and a new operation that nobody taught
     * it would fall through to `accounts_unavailable` and sign the device out.
     * Seven since spec 111: the registry outbox and its landing watch went.
     */
    @Test
    fun sessionOperationsAreAllSeven() {
        assertEquals(7, SessionExecutor.OPERATIONS.size)
    }

    /**
     * Spec 111: a chain read that threw is a read nobody answered — the core
     * says "can't read the chain" and offers Try again; it is never a storage
     * failure.
     */
    @Test
    fun aChainReadThatThrewIsUnreachable() {
        val answer = OnboardingExecutor.failureFor(operation("read_chain"), RuntimeException("boom"))
        assertEquals("chain_answered", answer.getString("type"))
        assertEquals("unreachable", answer.getJSONObject("answer").getString("type"))
        assertEquals("unreachable", ChainReader.UNREACHABLE.getString("type"))
    }

    /** The pool's answer, said as the core's `ChainAnswer`: a result, a JSON-RPC error, or nobody. */
    @Test
    fun aChainReadIsCarriedAsTheCoreReadsIt() = runBlocking {
        val asked = mutableListOf<Pair<String, List<Any?>>>()
        fun reply(body: String?): suspend (Int, String, List<Any?>) -> RpcResult? = { _, method, params ->
            asked += method to params
            body?.let { RpcResult.Body(JSONObject(it)) } ?: RpcResult.Failed(rateLimited = false)
        }
        val code = ChainReads.read(1, JSONObject().put("type", "get_code").put("address", "0xabc"), reply("""{"result":"0x6080"}"""))
        assertEquals("ok", code.getString("type"))
        assertEquals("0x6080", code.getString("result"))
        assertEquals("eth_getCode" to listOf<Any?>("0xabc", "latest"), asked.last())
        val call = ChainReads.read(100, JSONObject().put("type", "call").put("to", "0xdef").put("data", "0x01"), reply("""{"error":{"message":"execution reverted"}}"""))
        assertEquals("error", call.getString("type"))
        assertEquals("execution reverted", call.getString("message"))
        assertEquals("eth_call", asked.last().first)
        assertEquals("0xdef", (asked.last().second[0] as JSONObject).getString("to"))
        assertEquals("unreachable", ChainReads.read(1, JSONObject().put("type", "get_code").put("address", "0xabc"), reply(null)).getString("type"))
        assertEquals("a read the core did not name is not made", "unreachable", ChainReads.read(1, JSONObject().put("type", "teleport"), reply("""{"result":"0x"}""")).getString("type"))
        assertEquals("a result that is not hex is no answer", "unreachable", ChainReads.read(1, JSONObject().put("type", "get_code").put("address", "0xabc"), reply("""{"result":null}""")).getString("type"))
    }

    /** The activation: cached `active` is believed without a read; otherwise the code on chain 1 decides, through the core. */
    @Test
    fun theActivationIsTheCoresReadingOfTheCode() = runBlocking {
        var reads = 0
        fun pool(body: String?): suspend (Int, String, List<Any?>) -> RpcResult? = { chain, _, _ ->
            reads++
            assertEquals("the activation is read on Ethereum", 1, chain)
            body?.let { RpcResult.Body(JSONObject(it)) }
        }
        assertEquals("active", ChainReads.activation("0xabc", cachedActive = true, pool("""{"result":"0x"}""")))
        assertEquals("no read for a cached activation", 0, reads)
        assertEquals("active", ChainReads.activation("0xabc", cachedActive = false, pool("""{"result":"0x6080604052"}""")))
        assertEquals("not_active", ChainReads.activation("0xabc", cachedActive = false, pool("""{"result":"0x"}""")))
        assertEquals("unknown", ChainReads.activation("0xabc", cachedActive = false, pool(null)))
        assertEquals("unknown", ChainReads.activation("0xabc", cachedActive = false, pool("""{"error":{"message":"no"}}""")))
        assertTrue(ChainReads.cachedActive("""{"address":"0xabc","activated":true}"""))
        assertFalse(ChainReads.cachedActive("""{"address":"0xabc"}"""))
        assertFalse(ChainReads.cachedActive("not json"))
        assertFalse(ChainReads.cachedActive(null))
    }

    /**
     * A cancellation carries no message; everything else carries the platform's
     * own words. Prettifying them would lose the only detail a bug report has.
     */
    @Test
    fun onlyClassifiedFailuresDropTheirMessage() {
        val cancelled = OnboardingExecutor.failureFor(
            operation("register_passkey"),
            PasskeyFailure(
                app.getvela.wallet.feature.onboarding.core.FailureKind.Cancelled,
                "User cancelled the operation",
            ),
        )
        assertTrue(cancelled.isNull("message"))

        val other = OnboardingExecutor.failureFor(
            operation("register_passkey"),
            PasskeyFailure(
                app.getvela.wallet.feature.onboarding.core.FailureKind.Other,
                "provider exploded",
            ),
        )
        assertEquals("provider exploded", other.getString("message"))
    }

    /** Best-effort operations degrade rather than fail; the core must never see an error. */
    @Test
    fun bestEffortOperationsDegradeQuietly() {
        // A dismissed dialog is a refusal, not an error.
        val prompt = OnboardingExecutor.failureFor(operation("prompt"), RuntimeException())
        assertFalse(prompt.getBoolean("accepted"))
    }

    /**
     * `check_passkey_support` never fails outward — the contract says report
     * `supported: false`. A thrown support check would abort a create before the
     * form is even on screen.
     */
    @Test
    fun supportCheckFailsAsUnsupported() {
        val answer = OnboardingExecutor.failureFor(
            operation("check_passkey_support"),
            RuntimeException(),
        )
        assertEquals("passkey_support", answer.getString("type"))
        assertFalse(answer.getBoolean("supported"))
    }

    /** The last-resort net still produces parseable JSON for every operation. */
    @Test
    fun escapedFailuresAreStillAnswers() {
        OnboardingExecutor.OPERATIONS.forEach { type ->
            val json = JSONObject(OnboardingExecutor.escapedFailure(operation(type), Error("fatal")))
            assertTrue(json.optString("type").isNotEmpty())
        }
        // Even for an operation the mapping does not know — the core has to be
        // unblocked whatever happened.
        val unknown = JSONObject(
            OnboardingExecutor.escapedFailure(operation("teleport_wallet"), Error("fatal")),
        )
        assertEquals("storage_failed", unknown.getString("type"))
    }

    /** UTC, always: a local offset in `created_at_iso` means something else abroad. */
    @Test
    fun timestampsAreUtcIso() {
        assertTrue(OnboardingExecutor.nowIso().endsWith("Z"))
        assertTrue(OnboardingExecutor.nowIso().matches(Regex("""\d{4}-\d{2}-\d{2}T[\d:.]+Z""")))
    }

}
