package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.flows.FlowLive
import app.getvela.wallet.feature.onboarding.core.AccountStore
import app.getvela.wallet.feature.onboarding.core.IdentityCheck
import app.getvela.wallet.feature.onboarding.core.IdentityConfirm
import app.getvela.wallet.feature.onboarding.core.SessionView
import app.getvela.wallet.feature.send.core.FeeView
import app.getvela.wallet.feature.signing.SigningBlock
import app.getvela.wallet.feature.signing.SigningLive
import app.getvela.wallet.feature.signing.SigningTone
import app.getvela.wallet.feature.signing.core.ClearSigningView
import app.getvela.wallet.feature.signing.core.GuardView
import app.getvela.wallet.feature.signing.core.SignErrorKind
import app.getvela.wallet.feature.signing.core.SignView
import app.getvela.wallet.feature.signing.core.SigningController
import app.getvela.wallet.feature.wallet.core.AccountIdentityCheck
import app.getvela.wallet.feature.wallet.core.ReceiveStanding
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Round 22 (§37) on Android: what the core decided about identity, approvals,
 * sign-in and the multisig mailbox reaches this shell's screens as the core
 * wrote it.
 *
 * - review 1-7: the unit walk's `verified_by` passes through to the core
 *   untouched, the confirm walk is answered with this shell's chain reader,
 *   the stored record
 *   keeps its `identity`, and Receive shows no address the core says not to;
 * - review 1-12: a batch's kept-unlimited legs and the core's warning key;
 * - review 1-11: a refused sign-in in its own words;
 * - review 1-13: the non-members' proposals behind their disclosure.
 */
class R22IdentityShellTest {
    private val root: String = System.getProperty("vela.repo.root") ?: error("vela.repo.root not set — run via Gradle")
    private val strings: VelaStrings = I18nRuntime { tag -> File(root, "assets/i18n/$tag.json").readBytes() }.apply {
        initialize("en")
    }
    private val chains: JSONObject by lazy {
        JSONObject(File(root, "app-web/vela-wallet/src/lib/onboarding/core/__fixtures__/registry-chain.json").readText())
    }
    private fun reader(down: Set<Int>): suspend (Int, String, String) -> String? = { chainId, _, data ->
        if (chainId in down) null else chains.getJSONObject("answers").optJSONObject(chainId.toString())?.optString(data)?.takeIf { it.isNotEmpty() }
    }

    // -- A. identity ----------------------------------------------------------

    /**
     * Spec 111: the confirm walk is all that is left of the registry client —
     * the legacy registry CONTRACT, read through this shell's loop
     * ([IdentityConfirm]); there is no index to ask. (It used to replay the
     * shared `rules/lying-index.json`; that vector goes with the index.)
     */
    @Test
    fun `the confirm walk reads the registry contract through this shell's loop`() = runBlocking {
        val honest = IdentityConfirm(reader(emptySet())).confirm(PUBLIC_KEY, HONEST_ADDRESS)
        assertEquals(IdentityCheck("confirmed", "gnosis"), honest)
        // No chain answers: nothing can vouch — unconfirmed, never confirmed.
        assertEquals(IdentityCheck("unconfirmed", "none"), IdentityConfirm(reader(setOf(1, 100))).confirm(PUBLIC_KEY, OTHER_ADDRESS))
        assertEquals(IdentityCheck("unconfirmed", "none"), IdentityConfirm({ _, _, _ -> throw java.io.IOException("down") }).confirm(PUBLIC_KEY, HONEST_ADDRESS))
    }

    @Test
    fun `the confirm walk asks only the chain`() = runBlocking {
        val asked = mutableListOf<Int>()
        IdentityConfirm({ chainId, to, data -> asked += chainId; reader(emptySet())(chainId, to, data) }).confirm(PUBLIC_KEY, HONEST_ADDRESS)
        assertTrue(asked.isNotEmpty())
    }

    /** A record the core reads, with [identity] (absent = confirmed). */
    private fun record(identity: String? = null, address: String = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"): JSONObject {
        val key = PUBLIC_KEY
        return JSONObject()
            .put("id", "76656c612d666978747572652d3031").put("name", "Parallel space").put("address", address)
            .put("public_key_hex", key).put("created_at_iso", "2026-11-08T00:00:00Z")
            .put("keys", JSONArray().put(JSONObject().put("credential_id", "76656c612d666978747572652d3031").put("public_key_hex", key)))
            .apply { if (identity != null) put("identity", identity) }
    }

    @Test
    fun `the stored record keeps its identity through every write, and confirmed is never written`() = runBlocking {
        val store = AccountStore(FakeStore())
        store.saveAccount(record("unconfirmed"))
        val stored = store.loadAccounts().getJSONObject(0)
        assertEquals("unconfirmed", stored.optString("identity"))
        // The session's row carries the record whole, identity included.
        val view = SessionView.from(
            JSONObject().put("loading", false).put("has_wallet", true).put("address", stored.getString("address")).put("active_index", 0)
                .put("allowed_route", "wallet").put("accounts", JSONArray().put(JSONObject().put("index", 0).put("account", stored))),
        )
        assertEquals("unconfirmed", JSONObject(view.activeRow!!.accountJson).optString("identity"))
        // The core's re-save with what the chain found: confirmed drops the field.
        val confirmed = JSONObject(uniffi.vela_core_uniffi.accountWithIdentity(stored.toString(), "confirmed")!!)
        assertFalse("confirmed is not written", confirmed.has("identity"))
        store.saveAccount(confirmed)
        assertFalse(store.loadAccounts().getJSONObject(0).has("identity"))
        store.saveAccount(JSONObject(uniffi.vela_core_uniffi.accountWithIdentity(confirmed.toString(), "refuted")!!))
        assertEquals("refuted", store.loadAccounts().getJSONObject(0).optString("identity"))
    }

    @Test
    fun `Receive stands where the core says`() {
        val confirmed = ReceiveStanding.of(record().toString())!!
        assertTrue(confirmed.receivable)
        assertNull(FlowLive.receiveStanding(confirmed, checking = false, strings))

        val unconfirmed = ReceiveStanding.of(record("unconfirmed").toString())!!
        assertFalse(unconfirmed.receivable)
        assertTrue(unconfirmed.check_first)
        val shown = FlowLive.receiveStanding(unconfirmed, checking = false, strings)!!
        assertEquals(strings.t(I18nKeys.Flows.RECEIVE_UNCONFIRMED_TITLE), shown.title)
        assertEquals(strings.t(I18nKeys.Flows.RECEIVE_UNCONFIRMED_BODY), shown.body)
        assertEquals(strings.t(I18nKeys.Flows.RECEIVE_UNCONFIRMED_CHECK_AGAIN), shown.checkAgain)
        assertNull(shown.checking)
        assertFalse(shown.refuted)
        assertEquals(strings.t(I18nKeys.Flows.RECEIVE_UNCONFIRMED_CHECKING), FlowLive.receiveStanding(unconfirmed, checking = true, strings)!!.checking)

        val refuted = FlowLive.receiveStanding(ReceiveStanding.of(record("refuted").toString()), checking = false, strings)!!
        assertEquals(strings.t(I18nKeys.Flows.RECEIVE_REFUTED_TITLE), refuted.title)
        assertEquals(strings.t(I18nKeys.Flows.RECEIVE_REFUTED_BODY), refuted.body)
        assertTrue(refuted.refuted)
        assertNull("nothing to ask again", refuted.checkAgain)

        // No record to judge (a drawn screen, a multisig in front): nothing said.
        assertNull(ReceiveStanding.of(""))
        // A record the core cannot read shows no address either.
        assertFalse(ReceiveStanding.of("{\"not\":\"an account\"}")!!.receivable)
        // Every word is in the corpus.
        listOf(
            I18nKeys.Flows.RECEIVE_UNCONFIRMED_TITLE, I18nKeys.Flows.RECEIVE_UNCONFIRMED_BODY, I18nKeys.Flows.RECEIVE_UNCONFIRMED_CHECK_AGAIN,
            I18nKeys.Flows.RECEIVE_UNCONFIRMED_CHECKING, I18nKeys.Flows.RECEIVE_REFUTED_TITLE, I18nKeys.Flows.RECEIVE_REFUTED_BODY,
        ).forEach { assertTrue(it, strings.t(it) != it) }
    }

    @Test
    fun `a re-check saves what the chain found, through the core, and says it is checking meanwhile`() = runBlocking {
        val saved = mutableListOf<JSONObject>()
        val gate = CompletableDeferred<Unit>()
        val check = AccountIdentityCheck(
            confirm = { key, address ->
                assertEquals(PUBLIC_KEY, key)
                assertEquals("0x88cCA0EeDbF2C4426110bbFc998F048689266894", address)
                gate.await()
                IdentityCheck("confirmed", "gnosis")
            },
            save = { saved += it },
        )
        val unconfirmed = record("unconfirmed").toString()
        val running = async(Dispatchers.Default) { check.check(unconfirmed) }
        while (!check.isChecking("0x88cCA0EeDbF2C4426110bbFc998F048689266894")) Thread.sleep(5)
        assertNull("one walk at a time per account", check.check(unconfirmed))
        gate.complete(Unit)
        assertEquals("confirmed", running.await())
        assertFalse(check.isChecking("0x88cCA0EeDbF2C4426110bbFc998F048689266894"))
        assertTrue(ReceiveStanding.of(saved.single().toString())!!.receivable)
        assertFalse(saved.single().has("identity"))

        // The chain still silent: nothing new, nothing written.
        val quiet = AccountIdentityCheck(confirm = { _, _ -> IdentityCheck("unconfirmed", "none") }, save = { saved += it })
        assertEquals("unconfirmed", quiet.check(unconfirmed))
        assertEquals(1, saved.size)
    }

    // -- B. approvals ---------------------------------------------------------

    @Test
    fun `a batch's kept-unlimited legs ride the approve, and the warning is the core's key`() {
        val guard = Wire.json.decodeFromString(
            GuardView.serializer(),
            """{"surface":"approval_editor","confirm_allowed":true,"unlimited_consented":false,"unlimited_consented_legs":[1,3],
               "unlimited_warning":true,"unlimited_warning_key":"componentsUi.signing.farAboveBalanceWarning",
               "detected":{"kind":"erc20_approve","spender":"0x1111111111111111111111111111111111111111","locus":{"type":"calldata_word","word_index":1},"nested_at":2}}""",
        )
        assertEquals(listOf(1, 3), guard.unlimited_consented_legs)
        assertEquals(2, guard.detected?.nested_at)
        val opts = SigningController.approveOpts(FeeView(), ClearSigningView(), guard)
        assertEquals(listOf(1, 3), opts.unlimited_approved_legs)
        assertFalse(opts.unlimited_approved)
        assertTrue(Wire.json.encodeToString(app.getvela.wallet.feature.signing.core.SignApproveOpts.serializer(), opts).contains("\"unlimited_approved_legs\":[1,3]"))
        val warnings = SigningLive.guardBlocks(guard, strings).filterIsInstance<SigningBlock.Warning>().map { it.text }
        assertTrue(warnings.toString(), strings.t("componentsUi.signing.farAboveBalanceWarning") in warnings)
        assertFalse(strings.t("componentsUi.signing.unlimitedWarning") in warnings)
        // A view from before §37 names no key: the unlimited sentence, as before.
        val old = Wire.json.decodeFromString(GuardView.serializer(), """{"surface":"permit_sign","unlimited_warning":true}""")
        assertTrue(strings.t("componentsUi.signing.unlimitedWarning") in SigningLive.guardBlocks(old, strings).filterIsInstance<SigningBlock.Warning>().map { it.text })
        assertTrue(old.unlimited_consented_legs.isEmpty())
    }

    // -- C. sign-in -----------------------------------------------------------

    @Test
    fun `a refused sign-in says why in its own words, never the self-call text`() {
        assertEquals(SignErrorKind.SignInRefused, Wire.json.decodeFromString(SignErrorKind.serializer(), "\"sign_in_refused\""))
        val sign = Wire.json.decodeFromString(
            SignView.serializer(),
            """{"surface":"sheet","confirm_gate_open":false,
               "blocked":{"function":"signIn","selector":"","leg_index":null,"nested":false,"parent":null,"reason":null,
                 "sign_in":{"reason":"domain","key":"componentsUi.signing.signIn.wrongDomain","params":{"domain":"bank.example","origin":"https://evil.example"}}}}""",
        )
        val blocks = SigningLive.statusBlocks(sign, strings)
        val title = blocks.filterIsInstance<SigningBlock.Intent>().single()
        assertEquals(strings.t("componentsUi.signing.signIn.refusedTitle"), title.text)
        assertEquals(SigningTone.Danger, title.tone)
        val body = blocks.filterIsInstance<SigningBlock.Warning>().single().text
        assertEquals(strings.t("componentsUi.signing.signIn.wrongDomain", mapOf("domain" to "bank.example", "origin" to "https://evil.example")), body)
        assertTrue(body, body.contains("bank.example") && body.contains("https://evil.example"))
        assertFalse(blocks.any { it is SigningBlock.Intent && it.text == strings.t("componentsUi.signing.selfCallBlockedTitle") })
        // The self-call refusal is untouched.
        val selfCall = SigningLive.statusBlocks(sign.copy(blocked = sign.blocked!!.copy(function = "enableModule", sign_in = null)), strings)
        assertEquals(strings.t("componentsUi.signing.selfCallBlockedTitle"), selfCall.filterIsInstance<SigningBlock.Intent>().single().text)
    }

    private companion object {
        const val PUBLIC_KEY = "04197db9030a1e166bec2cee05e0ddb94b26ee0b6d6f429f1748cda4eedac36f04fe546861a9c9dfaf75719b53c75e0b933d4aad6d325f18c75776a260d507647b"
        const val HONEST_ADDRESS = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"
        const val OTHER_ADDRESS = "0xdF101E6e9982daAB0d98fc2F79E220C4cb19D693"
    }
}
