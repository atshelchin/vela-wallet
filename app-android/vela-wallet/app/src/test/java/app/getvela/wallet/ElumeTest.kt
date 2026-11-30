package app.getvela.wallet

import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.agent.MemoryTokenVault
import app.getvela.wallet.feature.elume.ElumeAnswer
import app.getvela.wallet.feature.elume.ElumeBlockView
import app.getvela.wallet.feature.elume.ElumeBlocks
import app.getvela.wallet.feature.elume.ElumeExplain
import app.getvela.wallet.feature.elume.ElumeHttp
import app.getvela.wallet.feature.elume.ElumeLink
import app.getvela.wallet.feature.elume.ElumeOutcome
import app.getvela.wallet.feature.elume.ElumeRequest
import app.getvela.wallet.feature.elume.ElumeSigned
import app.getvela.wallet.feature.elume.ElumeSigner
import app.getvela.wallet.feature.signing.signthis.SignThisChecks
import app.getvela.wallet.feature.signing.signthis.SignThisSigner
import java.math.BigInteger
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.util.Base64
import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.BeforeClass
import org.junit.Test
import uniffi.vela_core_uniffi.TrustedSignerInput
import uniffi.vela_core_uniffi.WalletKeyRecord
import uniffi.vela_core_uniffi.computeSafeAddress
import uniffi.vela_core_uniffi.elumeKept
import uniffi.vela_core_uniffi.elumeLabelOk
import uniffi.vela_core_uniffi.safeMessageHash
import uniffi.vela_core_uniffi.signMessageHash

/**
 * Spec 110 I2, I3 on Android, on the JVM against the host core: the sign-in
 * (the nonce, the core's message signed through the signer port, the
 * exchange, the credential kept in the vault and nowhere else), the
 * explained block (asked only for the request the press armed, shown only
 * when Elume's answer is over the core's own challenge, the two offers, every
 * other ending quiet, never holding the hand-off), Disconnect (forgotten
 * first), and the block's folding. Elume is a stand-in function, never a
 * network.
 */
class ElumeTest {
    companion object {
        const val SITE = "http://localhost:5199"
        const val NOW = 1_796_040_000_000L
        val EXPECT = "0x" + "ab".repeat(32)
        val ID = "0x" + "01".repeat(16)
        val ACCOUNT = "0x72b29e75ff34751c9c5e50e0090ef2065b2675e2"

        /** A SignThis request as the core writes one: claims, credentials, route. */
        val REQUEST: String = JSONObject()
            .put("claims", JSONObject().put("account", "Savings").put("site", "https://app.example"))
            .put("id", ID)
            .put("method", "get")
            .put(
                "params",
                JSONObject()
                    .put("challenge", JSONObject().put("eip712", JSONObject()))
                    .put("credentials", JSONArray().put(JSONObject().put("id", "0xa1b2c3")))
                    .put("expect", EXPECT)
                    .put("route", JSONObject().put("hints", JSONArray().put("client-device"))),
            )
            .put("rpId", "getvela.app")
            .put("v", 1)
            .toString()

        lateinit var strings: I18nRuntime

        @BeforeClass
        @JvmStatic
        fun setUp() {
            SignThisChecks.fetch = SignThisChecks.Fetch { null to true }
            val repoRoot = generateSequence(java.io.File("").absoluteFile) { it.parentFile }.first { java.io.File(it, "assets/i18n/en.json").exists() }
            strings = I18nRuntime { tag -> java.io.File(repoRoot, "assets/i18n/$tag.json").readBytes() }.apply { initialize("en") }
        }

        fun credential(address: String = ACCOUNT, expires: Long = NOW + 1_000_000) = JSONObject()
            .put("site", SITE)
            .put("address", address)
            .put("client_id", "cl_0123456789abcdef0123456789abcdef")
            .put("client_token", "elume_ct_AbC")
            .put("installation", "AAECAwQFBgcICQoLDA0ODw")
            .put("expires_at_ms", expires)
            .toString()

        fun sha256(bytes: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(bytes)
        fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it.toInt() and 0xff) }
        fun b64url(bytes: ByteArray): String = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

        /** Elume's 200 for exactly the bytes it was sent; [challenge] what it says it computed. */
        fun answerFor(request: ElumeRequest, explanation: JSONObject?, watch: JSONArray = JSONArray(), challenge: String = EXPECT): String {
            val sent = JSONObject(request.body!!).getString("signthis")
            return JSONObject()
                .put("overview", JSONObject())
                .put("brief", JSONObject().put("watch", watch))
                .put("explanation", explanation ?: JSONObject.NULL)
                .put(
                    "signthis",
                    JSONObject()
                        .put("requestHash", "0x" + hex(sha256(sent.toByteArray())))
                        .put("id", ID)
                        .put("challenge", challenge)
                        .put("fingerprint", EXPECT.substring(2, 10))
                        .put("fingerprintOf", "challenge")
                        .put("expect", EXPECT)
                        .put("matches", true),
                )
                .toString()
        }

        val WORDS: JSONObject = JSONObject()
            .put("plain", JSONObject().put("text", "You send 0.02 ETH to 0x2222…2222.").put("basis", "Inference"))
            .put("lines", JSONArray().put(JSONObject().put("text", "The run moves 0.02 ETH.").put("basis", "Simulated")))
    }

    /** A stand-in Elume: every request it was sent, and its answer to each. */
    private class Stand(val answer: suspend (ElumeRequest) -> ElumeAnswer) : ElumeHttp {
        val sent = CopyOnWriteArrayList<ElumeRequest>()
        override suspend fun send(request: ElumeRequest): ElumeAnswer {
            sent += request
            return answer(request)
        }
    }

    private fun link(
        http: ElumeHttp,
        vault: MemoryTokenVault = MemoryTokenVault(),
        store: FakeStore = FakeStore(),
        signer: ElumeSigner = ElumeSigner { _, _ -> ElumeSigned.Declined },
        record: String? = null,
    ): ElumeLink {
        record?.let { runBlocking { vault.write(it) } }
        return ElumeLink(
            store = store,
            vault = vault,
            http = http,
            signer = signer,
            scope = CoroutineScope(SupervisorJob() + Dispatchers.Default),
            site = SITE,
            clock = { NOW },
            locale = { "zh" },
        ).also { runBlocking { it.load() } }
    }

    private suspend fun until(what: String, test: () -> Boolean) {
        withTimeout(10_000) { while (!test()) delay(10) }
        assertTrue(what, test())
    }

    // -- the sign-in (I3) -------------------------------------------------------------

    @Test
    fun the_label_is_the_kind_of_client_and_elume_takes_it() {
        assertEquals("Android", ElumeLink.LABEL)
        assertTrue(elumeLabelOk(ElumeLink.LABEL))
    }

    @Test
    fun signing_in_signs_the_cores_message_through_the_port_and_keeps_the_credential_sealed() = runBlocking {
        val pair = keyPair()
        val (x, y) = coordinates(pair)
        val account = computeSafeAddress(x, y).address
        val credentialId = "4f6142353cdb6e803e5643a81f95eca9"
        val asked = CopyOnWriteArrayList<JSONObject>()
        val signer = ElumeSigner { who, pending ->
            asked += pending
            assertEquals(account.lowercase(), who.lowercase())
            val digest = hexBytes(pending.getString("digest_hex"))
            val authenticatorData = sha256("getvela.app".toByteArray()) + byteArrayOf(0x05, 0, 0, 0, 7)
            val client = """{"type":"webauthn.get","challenge":"${b64url(digest)}","origin":"https://signthis.getvela.app","crossOrigin":false}"""
            val der = Signature.getInstance("SHA256withECDSA").run {
                initSign(pair.private)
                update(authenticatorData + sha256(client.toByteArray()))
                sign()
            }
            ElumeSigned.Done(
                assertionJson = JSONObject().put("credentialId", credentialId).put("signatureHex", hex(der))
                    .put("authenticatorDataHex", hex(authenticatorData)).put("clientDataJSONHex", hex(client.toByteArray())).toString(),
                keysJson = JSONArray().put(JSONObject().put("credentialId", credentialId).put("publicKeyHex", "04" + hex(x) + hex(y))).toString(),
            )
        }
        val stand = Stand { request ->
            when {
                request.url.endsWith("/api/v1/clients/nonce") -> ElumeAnswer(
                    200,
                    JSONObject().put("nonce", "3f9c" + "0".repeat(28)).put("issuedAt", "2026-11-30T12:00:00.000Z")
                        .put("expiresAt", "2026-11-30T12:10:00.000Z").put("domain", "localhost:5199").put("uri", SITE)
                        .put("chainId", 5042002).put("version", "1").toString(),
                )
                request.url.endsWith("/api/v1/clients") -> {
                    val body = JSONObject(request.body!!)
                    assertEquals("Android", body.getString("label"))
                    assertTrue(body.getString("signature").startsWith("0x"))
                    val message = body.getString("message")
                    assertTrue(message, message.startsWith("localhost:5199 wants you to sign in with your Ethereum account:\n$account\n"))
                    assertTrue(message.contains("Let this Vela Wallet use your Elume account."))
                    assertTrue(message.contains("Chain ID: 5042002"))
                    assertTrue(message.endsWith("- urn:elume:label:Android"))
                    ElumeAnswer(
                        200,
                        JSONObject().put("client_token", "elume_ct_" + "Q".repeat(43)).put("client_id", "cl_" + "a".repeat(32))
                            .put("address", account.lowercase()).put("expires_at", "2027-02-28T12:00:00.000Z").toString(),
                    )
                }
                else -> error("unexpected ${request.url}")
            }
        }
        val vault = MemoryTokenVault()
        val store = FakeStore()
        // Elume's clock: the nonce must not have run out.
        val link = ElumeLink(
            store = store, vault = vault, http = stand, signer = signer,
            scope = CoroutineScope(SupervisorJob() + Dispatchers.Default), site = SITE,
            clock = { isoMs("2026-11-30T12:05:00.000Z") },
        )
        link.load()
        assertFalse(link.signedIn(account))
        val done = kotlinx.coroutines.CompletableDeferred<ElumeLink.Outcome>()
        assertTrue(link.signIn(account) { done.complete(it) })
        // one sign-in at a time
        assertFalse(link.signIn(account))
        assertEquals(ElumeLink.Outcome.SignedIn, withTimeout(20_000) { done.await() })
        assertEquals(listOf("POST $SITE/api/v1/clients/nonce", "POST $SITE/api/v1/clients"), stand.sent.map { "${it.method} ${it.url}" })
        // the personal_sign the core gave, on Elume's chain
        assertEquals("personal_sign", asked.single().getString("method"))
        assertEquals(5042002, asked.single().getInt("chain_id"))
        assertTrue(link.signedIn(account))
        assertEquals(account.lowercase(), link.state.value.justSignedIn?.lowercase())
        // The token is in the vault, and nowhere in the plain store (only the installation id is).
        assertTrue(vault.read().orEmpty().contains("elume_ct_"))
        assertTrue(store.values.keys.toString(), store.values.keys == setOf("vela.elume.installation"))
        assertFalse(store.values.values.any { "elume_ct_" in it })
    }

    @Test
    fun a_declined_sign_in_sends_no_exchange_and_says_nothing() = runBlocking {
        val stand = Stand { _ ->
            ElumeAnswer(
                200,
                JSONObject().put("nonce", "3f9c" + "0".repeat(28)).put("issuedAt", "2026-11-30T12:00:00.000Z")
                    .put("expiresAt", "2026-11-30T12:10:00.000Z").put("domain", "localhost:5199").put("uri", SITE)
                    .put("chainId", 5042002).put("version", "1").toString(),
            )
        }
        val link = ElumeLink(
            store = FakeStore(), vault = MemoryTokenVault(), http = stand, signer = { _, _ -> ElumeSigned.Declined },
            scope = CoroutineScope(SupervisorJob() + Dispatchers.Default), site = SITE, clock = { isoMs("2026-11-30T12:05:00.000Z") },
        )
        val done = kotlinx.coroutines.CompletableDeferred<ElumeLink.Outcome>()
        link.signIn(ACCOUNT) { done.complete(it) }
        assertEquals(ElumeLink.Outcome.Declined, withTimeout(10_000) { done.await() })
        assertEquals(1, stand.sent.size)
        assertNull(link.state.value.failedFor)
        assertNull(link.state.value.signingIn)
    }

    @Test
    fun a_nonce_for_another_elume_is_not_signed() = runBlocking {
        var signed = false
        val stand = Stand { _ ->
            ElumeAnswer(
                200,
                JSONObject().put("nonce", "3f9c" + "0".repeat(28)).put("issuedAt", "2026-11-30T12:00:00.000Z")
                    .put("expiresAt", "2026-11-30T12:10:00.000Z").put("domain", "elume.example").put("uri", "https://elume.example")
                    .put("chainId", 5042002).put("version", "1").toString(),
            )
        }
        val link = ElumeLink(
            store = FakeStore(), vault = MemoryTokenVault(), http = stand, signer = { _, _ -> signed = true; ElumeSigned.Declined },
            scope = CoroutineScope(SupervisorJob() + Dispatchers.Default), site = SITE, clock = { isoMs("2026-11-30T12:05:00.000Z") },
        )
        val done = kotlinx.coroutines.CompletableDeferred<ElumeLink.Outcome>()
        link.signIn(ACCOUNT) { done.complete(it) }
        assertEquals(ElumeLink.Outcome.Failed, withTimeout(10_000) { done.await() })
        assertFalse("nothing is signed for another site", signed)
        assertEquals(ACCOUNT, link.state.value.failedFor)
    }

    // -- the explanation (I2) -----------------------------------------------------------

    @Test
    fun nothing_is_asked_unless_the_press_armed_this_account() = runBlocking {
        val stand = Stand { error("nothing may be sent") }
        val link = link(stand, record = elumeKept("", credential()))
        link.explain.handed(ACCOUNT, REQUEST)
        link.arm("0x" + "9".repeat(40))
        link.explain.handed(ACCOUNT, REQUEST)
        delay(100)
        assertTrue(stand.sent.isEmpty())
        assertNull(link.explain.state.value)
    }

    @Test
    fun the_request_handed_over_is_explained_and_shown_with_elumes_grades() = runBlocking {
        val stand = Stand { request -> ElumeAnswer(200, answerFor(request, WORDS)) }
        val link = link(stand, record = elumeKept("", credential()))
        link.arm(ACCOUNT)
        link.explain.handed(ACCOUNT, REQUEST)
        // armed once: a second hand-over (another way, another id) is not asked again
        link.explain.handed(ACCOUNT, REQUEST)
        until("answered") { link.explain.state.value?.waiting == false }
        assertEquals(1, stand.sent.size)
        val sent = stand.sent.single()
        assertEquals("$SITE/api/v1/inspect", sent.url)
        assertEquals("elume_ct_AbC", sent.bearer)
        val body = JSONObject(sent.body!!)
        assertEquals("gist", body.getString("fields"))
        assertTrue(body.getBoolean("explain"))
        assertEquals("zh", body.getString("locale"))
        // the claims, the passkeys' ids and the route hints are not sent (B31)
        val signthis = JSONObject(body.getString("signthis"))
        assertFalse(signthis.has("claims"))
        assertFalse(signthis.getJSONObject("params").has("credentials"))
        assertFalse(signthis.getJSONObject("params").has("route"))
        val outcome = link.explain.state.value?.outcome as ElumeOutcome.Shown
        assertEquals("inference", outcome.plain?.grade)
        assertEquals(listOf("simulation"), outcome.lines.map { it.grade })
        val view = ElumeBlocks.statusView(link, EXPECT, strings) as ElumeBlockView.Shown
        assertEquals("Elume says", view.says)
        assertEquals("Inference", view.plain?.gradeLabel)
        assertEquals("Simulation", view.lines.single().gradeLabel)
        assertEquals("More from Elume", view.more)
        assertEquals("Read it on Elume", view.read.label)
        assertTrue(view.read.url.startsWith("$SITE/inspect#r="))
        assertNull(view.warning)
        assertFalse(view.caution)
        // drawn only beside the request it explains
        assertNull(ElumeBlocks.statusView(link, "0x" + "cd".repeat(32), strings))
    }

    @Test
    fun an_answer_over_another_challenge_shows_nothing() = runBlocking {
        val stand = Stand { request -> ElumeAnswer(200, answerFor(request, WORDS, challenge = "0x" + "11".repeat(32))) }
        val link = link(stand, record = elumeKept("", credential()))
        link.arm(ACCOUNT)
        link.explain.handed(ACCOUNT, REQUEST)
        until("answered") { link.explain.state.value?.waiting == false }
        assertEquals(ElumeOutcome.Mismatch, link.explain.state.value?.outcome)
        assertNull(ElumeBlocks.statusView(link, EXPECT, strings))
    }

    @Test
    fun what_elume_says_to_watch_is_its_own_caution_and_holds_nothing() = runBlocking {
        val watch = JSONArray().put(JSONObject().put("id", "w.unlimited").put("generic", false))
        val stand = Stand { request -> ElumeAnswer(200, answerFor(request, WORDS, watch)) }
        val link = link(stand, record = elumeKept("", credential()))
        link.arm(ACCOUNT)
        link.explain.handed(ACCOUNT, REQUEST)
        until("answered") { link.explain.state.value?.waiting == false }
        val view = ElumeBlocks.statusView(link, EXPECT, strings) as ElumeBlockView.Shown
        assertEquals("Elume flags something to check.", view.warning)
        assertTrue(view.caution)
    }

    @Test
    fun sign_in_forgets_the_credential_and_payment_offers_the_free_link() = runBlocking {
        val stand = Stand { _ -> ElumeAnswer(401, """{"code":"sign_in","reason":"client_unknown"}""") }
        val link = link(stand, record = elumeKept("", credential()))
        assertTrue(link.signedIn(ACCOUNT))
        link.arm(ACCOUNT)
        link.explain.handed(ACCOUNT, REQUEST)
        until("forgotten") { !link.signedIn(ACCOUNT) }
        val signedOut = ElumeBlocks.statusView(link, EXPECT, strings) as ElumeBlockView.Link
        assertEquals("Signed out of Elume.", signedOut.text)

        val paying = Stand { _ -> ElumeAnswer(402, """{"code":"payment_required","reason":"no_plan"}""") }
        val other = link(paying, record = elumeKept("", credential()))
        other.arm(ACCOUNT)
        other.explain.handed(ACCOUNT, REQUEST)
        until("answered") { other.explain.state.value?.waiting == false }
        val noPlan = ElumeBlocks.statusView(other, EXPECT, strings) as ElumeBlockView.Link
        assertEquals("No Elume plan.", noPlan.text)
        assertEquals("Read it on Elume", noPlan.read.label)
        assertTrue("a payment answer keeps the credential", other.signedIn(ACCOUNT))
    }

    @Test
    fun every_other_ending_is_quiet() = runBlocking {
        for (answer in listOf<suspend (ElumeRequest) -> ElumeAnswer>(
            { ElumeAnswer(429, """{"code":"rate_limited"}""") },
            { ElumeAnswer(503, """{"code":"upstream"}""") },
            { ElumeAnswer(200, "not json") },
            { throw java.io.IOException("unreachable") },
        )) {
            val link = link(Stand(answer), record = elumeKept("", credential()))
            link.arm(ACCOUNT)
            link.explain.handed(ACCOUNT, REQUEST)
            until("answered") { link.explain.state.value?.waiting == false }
            // a 200 that is no report is not bound to the challenge (Mismatch); the rest end quietly
            val outcome = link.explain.state.value?.outcome
            assertTrue("$outcome", outcome == ElumeOutcome.Quiet || outcome == ElumeOutcome.Mismatch)
            assertNull(ElumeBlocks.statusView(link, EXPECT, strings))
            assertTrue("the credential stays", link.signedIn(ACCOUNT))
        }
    }

    @Test
    fun signed_out_the_wait_offers_read_it_on_elume_and_nothing_is_sent() = runBlocking {
        val stand = Stand { error("nothing may be sent") }
        val link = link(stand)
        link.arm(ACCOUNT)
        link.explain.handed(ACCOUNT, REQUEST)
        val view = ElumeBlocks.statusView(link, EXPECT, strings) as ElumeBlockView.Link
        assertNull(view.text)
        assertTrue(view.read.url.startsWith("$SITE/inspect#r="))
        assertTrue(stand.sent.isEmpty())
    }

    @Test
    fun the_hand_off_is_never_held_back() = runBlocking {
        val stand = Stand { _ -> awaitCancellation() }
        val link = link(stand, record = elumeKept("", credential()))
        link.arm(ACCOUNT)
        val took = kotlin.system.measureTimeMillis { link.explain.handed(ACCOUNT, REQUEST) }
        assertTrue("handed returned in ${took}ms", took < 1_000)
        assertEquals(true, link.explain.state.value?.waiting)
        assertEquals("Elume is reading this…", (ElumeBlocks.statusView(link, EXPECT, strings) as ElumeBlockView.Waiting).text)
    }

    // -- Disconnect, the account ---------------------------------------------------------

    @Test
    fun disconnect_forgets_first_then_asks_elume() = runBlocking {
        val unreachable = Stand { throw java.io.IOException("unreachable") }
        val vault = MemoryTokenVault()
        val link = link(unreachable, vault = vault, record = elumeKept("", credential()))
        assertFalse("Elume could not be told", link.disconnect(ACCOUNT))
        assertFalse(link.signedIn(ACCOUNT))
        assertFalse(vault.read().orEmpty().contains("elume_ct_"))
        assertEquals("DELETE", unreachable.sent.single().method)
        assertEquals("$SITE/api/v1/clients/cl_0123456789abcdef0123456789abcdef", unreachable.sent.single().url)

        val removing = Stand { _ -> ElumeAnswer(200, """{"client_id":"cl_0123456789abcdef0123456789abcdef","removed":true}""") }
        val other = link(removing, record = elumeKept("", credential()))
        assertTrue(other.disconnect(ACCOUNT))
        assertFalse(other.signedIn(ACCOUNT))
    }

    @Test
    fun the_plan_is_read_at_most_once_a_minute_and_said_in_the_row() = runBlocking {
        val stand = Stand { _ ->
            ElumeAnswer(200, """{"billing":"sandbox","membership":{"active":true,"tier":"pro","end":1800000000},"points":{"left":299}}""")
        }
        val link = link(stand, record = elumeKept("", credential()))
        val first = link.accountOf(ACCOUNT)
        val second = link.accountOf(ACCOUNT)
        assertEquals(1, stand.sent.size)
        assertEquals("pro", first?.plan)
        assertEquals(299L, second?.pointsLeft)
        assertEquals("Plan: pro · Points left: 299", ElumeBlocks.summary(signedIn = true, disconnected = false, account = first, s = strings))
        assertEquals("Disconnected", ElumeBlocks.summary(signedIn = false, disconnected = true, account = null, s = strings))
    }

    // -- the form (B34) -------------------------------------------------------------------

    @Test
    fun the_form_carries_one_quiet_line_at_most() {
        fun form(signedIn: Boolean, signingIn: Boolean = false, failed: Boolean = false, just: Boolean = false) =
            ElumeBlocks.view(ElumeBlocks.Input(ElumeBlocks.Surface.Form, signedIn, signingIn, failed, just), strings)
        val offer = form(signedIn = false) as ElumeBlockView.Offer
        assertEquals("Explain with Elume", offer.action)
        assertEquals("Elume sees each request it explains.", offer.note)
        assertNull(offer.failed)
        assertEquals("Couldn't sign in to Elume.", (form(signedIn = false, failed = true) as ElumeBlockView.Offer).failed)
        assertTrue((form(signedIn = false, signingIn = true) as ElumeBlockView.Offer).busy)
        assertEquals("Elume explains it when SignThis opens.", (form(signedIn = true, just = true) as ElumeBlockView.Note).text)
        // signed in, and not just now: nothing at all
        assertNull(form(signedIn = true))
        // the sign-in's own wait says what it signs
        val waiting = ElumeBlocks.view(ElumeBlocks.Input(ElumeBlocks.Surface.Status, signedIn = false, signingIn = true), strings)
        assertEquals("Signing in to Elume…", (waiting as ElumeBlockView.Note).text)
    }

    @Test
    fun the_offer_waits_for_signthis_to_be_openable() = runBlocking {
        val link = link(Stand { error("unused") })
        assertNull(ElumeBlocks.formView(link, ACCOUNT, opens = false, s = strings))
        assertNotNull(ElumeBlocks.formView(link, ACCOUNT, opens = true, s = strings))
    }

    // -- the hand-off hook ------------------------------------------------------------------

    @Test
    fun the_signer_tells_the_exact_request_and_its_card_carries_its_expect() = runBlocking {
        val told = CopyOnWriteArrayList<Pair<String?, String>>()
        val signer = SignThisSigner(openPage = { false }, words = { it }, handed = { account, request -> told += account to request })
        val account = "0xd6D9f0252714a4B2b76c148c9B7a46fF1D5504DF"
        val params = JSONArray().put("0x" + hex("Hello, Elume".toByteArray())).put(account).toString()
        val digest = safeMessageHash(signMessageHash("personal_sign", params)!!, 1uL, account)
        val input = TrustedSignerInput(
            method = "personal_sign", paramsJson = params, origin = "https://app.example", originSeenByBrowser = true,
            chainId = 1u, chainName = null, nativeSymbol = null, account = account, accountName = "Mine",
            credentialIdsHex = listOf("4f6142353cdb6e803e5643a81f95eca9"), keyRouteJson = null, calls = emptyList(),
        )
        val keys = listOf(WalletKeyRecord("4f6142353cdb6e803e5643a81f95eca9", "04" + "11".repeat(64)))
        // an account set to the extension: the request shown as a code
        val signing = CoroutineScope(Dispatchers.Default).async { signer.sign(input, null, digest, keys, "extension") }
        val card = withTimeout(20_000) {
            while (signer.state.value?.stage != SignThisSigner.Card.Stage.ShowCode) delay(20)
            signer.state.value!!
        }
        val (who, request) = told.single()
        assertEquals(account, who)
        assertEquals(ElumeExplain.expectOf(request), card.expect)
        assertEquals("0x" + hex(digest), card.expect)
        signer.cancel()
        withTimeout(10_000) { signing.await() }
        Unit
    }

    // -- helpers ------------------------------------------------------------------------------

    private fun keyPair(): KeyPair = KeyPairGenerator.getInstance("EC").run {
        initialize(ECGenParameterSpec("secp256r1"))
        generateKeyPair()
    }

    private fun coordinates(pair: KeyPair): Pair<ByteArray, ByteArray> {
        val point = (pair.public as ECPublicKey).w
        fun coordinate(value: BigInteger) = value.toByteArray().let { bytes ->
            val trimmed = if (bytes.size > 32) bytes.copyOfRange(bytes.size - 32, bytes.size) else bytes
            ByteArray(32 - trimmed.size) + trimmed
        }
        return coordinate(point.affineX) to coordinate(point.affineY)
    }

    private fun hexBytes(text: String): ByteArray = text.removePrefix("0x").chunked(2).map { it.toInt(16).toByte() }.toByteArray()

    private fun isoMs(text: String): Long = java.time.Instant.parse(text).toEpochMilli()
}
