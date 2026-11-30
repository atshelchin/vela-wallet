package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.data.KeyValueStore
import app.getvela.wallet.core.i18n.I18nCatalogs
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.feature.multisig.MsProposalModel
import app.getvela.wallet.feature.multisig.MultisigWords
import app.getvela.wallet.feature.multisig.core.AirKeysAccountsScan
import app.getvela.wallet.feature.multisig.core.AirKeysApproval
import app.getvela.wallet.feature.multisig.core.AirKeysOwners
import app.getvela.wallet.feature.multisig.core.AirKeysSigning
import app.getvela.wallet.feature.multisig.core.MsAccountsView
import app.getvela.wallet.feature.multisig.core.MsProposalsView
import app.getvela.wallet.feature.multisig.core.jo
import java.io.File
import java.math.BigInteger
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import uniffi.vela_core_uniffi.AirKeysAccount
import uniffi.vela_core_uniffi.AirKeysDrop
import uniffi.vela_core_uniffi.LumenSpeed

/**
 * Spec 110 I4 on Android, on the JVM against the host core: an AirKeys owner
 * learned from its accounts code and kept on this device (B41), "Approve with
 * AirKeys" answered by camera only for the press it was for (B42), the
 * request's code and eight digits, what is dropped while filming goes on
 * (B43), the one wait (B46), and the speed remembered (B45). The vectors are
 * the core's own (`airkeys_bridge.rs`): a USDC transfer from a Safe on chain
 * 1, signed by AirKeys' signer for `0xF235…e158`.
 */
class AirKeysTest {

    private val owner = "0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158"
    private val safe = "0x4F2083f5fBede34C2714aFfb3105539775f7FE64"
    private val digest = "0x795ac3d267f0ba3277ca5358234e5942ab5fb7db614cc11b5389c078840cbbb7"
    private val signature = "0x1590776357a2dba9f1187c3dad42bef1e7bd1fe6e74f76c95e7e9e2bfe1e50021e5dbf6061d295a86cf110f96610edc79a8f7e2ad2c3f2faccfaaf0e89d85be91c"
    private val tx: JsonElement = Wire.json.parseToJsonElement(
        """{"to":"0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48","value":"0","data":"0xa9059cbb0000000000000000000000008617e340b3d01fa5f11f306f4090fd50e238070d0000000000000000000000000000000000000000000000000000000005f5e100","operation":0,"safeTxGas":"0","baseGas":"0","gasPrice":"0","gasToken":"0x0000000000000000000000000000000000000000","refundReceiver":"0x0000000000000000000000000000000000000000","nonce":"7"}""",
    )
    private val account = AirKeysAccount(0u, owner)

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    @After
    fun stop() = scope.cancel()

    /** A store in memory, as the app's DataStore answers. */
    private class Memory : KeyValueStore {
        val map = java.util.concurrent.ConcurrentHashMap<String, String>()
        override suspend fun read(key: String): String? = map[key]
        override suspend fun write(key: String, value: String): Boolean = true.also { map[key] = value }
        override suspend fun remove(vararg keys: String): Boolean = true.also { keys.forEach(map::remove) }
    }

    private fun owners(store: Memory = Memory()): AirKeysOwners = AirKeysOwners().apply {
        attach(store, scope)
        learn(listOf(account))
    }

    private fun outsideSign(owners: List<String> = listOf(owner), send: Any? = null, hash: String = digest) = jo(
        "chainId" to 1,
        "safe" to safe,
        "tx" to tx,
        "safeTxHash" to hash,
        "owners" to owners,
        "send" to send,
    )

    private fun reply(id: String, sig: String = signature, address: String = owner, dig: String = digest): ByteArray =
        """{"airkeys":1,"type":"evm-signed","id":"$id","address":"$address","digest":"$dig","signature":"$sig"}""".toByteArray()

    private suspend fun <T> until(what: String, get: () -> T?): T = withTimeout(10_000) {
        while (true) {
            get()?.let { return@withTimeout it }
            delay(10)
        }
        @Suppress("UNREACHABLE_CODE") error(what)
    }

    // -- B41: what this device keeps ----------------------------------------------------

    @Test
    fun an_accounts_code_is_kept_on_this_device_as_a_label(): Unit = runBlocking {
        val store = Memory()
        val kept = AirKeysOwners().apply { attach(store, scope) }
        assertNull("nothing learned: nothing offered", kept.accountOf(owner))
        val scan = AirKeysAccountsScan(kept)
        // one EVM account: taken at once, kept
        val one = """{"airkeys":1,"type":"accounts","accounts":[{"network":"evm","index":0,"address":"$owner"}]}"""
        val taken = scan.filmed(one.toByteArray())
        assertEquals(AirKeysAccountsScan.Filmed.Picked(account), taken)
        assertEquals("any case", account, kept.accountOf(owner.lowercase()))
        until("written under the core's key") { store.map[AirKeysOwners.keptKey] }
        assertEquals("vela.airkeys.owners", AirKeysOwners.keptKey)
        // a new device's start reads it back
        val again = AirKeysOwners().apply { attach(store, scope) }
        assertEquals(account, until("read back") { again.accountOf(owner) })
    }

    @Test
    fun several_accounts_are_picked_and_anything_else_is_said_while_filming_goes_on() {
        val kept = AirKeysOwners()
        val scan = AirKeysAccountsScan(kept)
        assertEquals(AirKeysAccountsScan.Filmed.Dropped, scan.filmed("not json".toByteArray()))
        assertEquals("airkeys.notAccounts", scan.state.value.dropped)
        // an evm-signed is not an accounts code
        assertEquals(AirKeysAccountsScan.Filmed.Dropped, scan.filmed(reply("ab".repeat(16))))
        assertEquals("airkeys.notAccounts", scan.state.value.dropped)
        val bitcoinOnly = """{"airkeys":1,"type":"accounts","accounts":[{"network":"bitcoin","index":0,"address":"bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq"}]}"""
        assertEquals(AirKeysAccountsScan.Filmed.Dropped, scan.filmed(bitcoinOnly.toByteArray()))
        assertEquals("airkeys.noEvm", scan.state.value.dropped)
        // a wrong checksum is not read, whole
        val badCase = """{"airkeys":1,"type":"accounts","accounts":[{"network":"evm","index":0,"address":"${owner.replace('F', 'f')}"}]}"""
        assertEquals(AirKeysAccountsScan.Filmed.Dropped, scan.filmed(badCase.toByteArray()))
        val several = """{"airkeys":1,"type":"accounts","accounts":[{"network":"evm","index":0,"address":"$owner"},{"network":"bitcoin","index":0,"address":"bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq"},{"network":"evm","index":3,"address":"$safe"}]}"""
        assertEquals(AirKeysAccountsScan.Filmed.Pick, scan.filmed(several.toByteArray()))
        assertEquals("only the EVM accounts, in the code's order", listOf(account, AirKeysAccount(3u, safe)), scan.state.value.found)
        assertNotNull("every EVM account the code named is kept", kept.accountOf(safe))
    }

    // -- B42: only the press it was for -------------------------------------------------

    @Test
    fun the_machines_request_is_answered_by_camera_only_for_the_press() {
        val signing = AirKeysSigning(owners())
        val outcomes = mutableListOf<JsonObject>()
        // no press: PeerConnect's, as before
        assertFalse(signing.claim(outsideSign()) { outcomes += it })
        signing.expect(1, digest, owner)
        // another transaction, a send, another network: not this press's
        assertFalse(signing.claim(outsideSign(hash = "0x" + "11".repeat(32))) { outcomes += it })
        assertFalse(signing.claim(outsideSign(send = mapOf("to" to safe))) { outcomes += it })
        assertFalse(signing.claim(JsonObject(outsideSign() + ("chainId" to kotlinx.serialization.json.JsonPrimitive(100)))) { outcomes += it })
        assertTrue(signing.claim(outsideSign()) { outcomes += it })
        val request = signing.request.value
        assertNotNull(request)
        assertEquals(account, request!!.account)
        assertEquals(safe, request.safe)
        // the press is used once
        assertFalse(signing.claim(outsideSign()) { outcomes += it })
        request.settle(jo("kind" to "cancelled"))
        assertNull(signing.request.value)
        assertEquals("cancelled", outcomes.single()["kind"]!!.jsonPrimitive.content)
    }

    @Test
    fun a_press_for_a_member_the_request_does_not_name_asks_nothing() {
        val signing = AirKeysSigning(owners())
        val outcomes = mutableListOf<JsonObject>()
        signing.expect(1, digest, owner)
        assertTrue(signing.claim(outsideSign(owners = listOf(safe))) { outcomes += it })
        assertNull("nothing shown", signing.request.value)
        assertEquals("cancelled", outcomes.single()["kind"]!!.jsonPrimitive.content)
        // a member this device never learned
        val fresh = AirKeysSigning(AirKeysOwners())
        fresh.expect(1, digest, owner)
        assertTrue(fresh.claim(outsideSign()) { outcomes += it })
        assertNull(fresh.request.value)
    }

    // -- the code, the answer, what is dropped (B43, B44) -------------------------------

    private fun approval(waitMs: Long = 300_000, store: Memory = Memory()): Pair<AirKeysApproval, MutableList<JsonObject>> {
        val signing = AirKeysSigning(owners(store))
        val outcomes = mutableListOf<JsonObject>()
        signing.expect(1, digest, owner)
        assertTrue(signing.claim(outsideSign()) { outcomes += it })
        return AirKeysApproval(signing.request.value!!, signing.owners, scope, waitMs = waitMs) to outcomes
    }

    @Test
    fun the_request_is_a_code_with_the_phones_digits_and_only_its_answer_is_taken() {
        val (model, outcomes) = approval()
        model.begin()
        val shown = model.state.value
        assertEquals(AirKeysApproval.Stage.Code, shown.stage)
        val pending = shown.pending!!
        assertEquals("the first four bytes of the safeTxHash", "795ac3d2", pending.digits)
        assertEquals(digest, pending.safeTxHash)
        assertTrue(pending.id.matches(Regex("[0-9a-f]{32}")))
        assertTrue(pending.request.startsWith("""{"airkeys":1,"type":"evm-sign","id":"${pending.id}","from":{"index":0,"address":"$owner"}"""))
        assertNotNull("the code", shown.code)
        assertEquals("Fast at first", LumenSpeed.FAST, shown.speed)
        model.scanAnswer()
        assertEquals(AirKeysApproval.Stage.Film, model.state.value.stage)

        // anything else filmed: one line, and filming goes on
        assertFalse(model.filmed("{}".toByteArray()))
        assertEquals(AirKeysDrop.NOT_AN_ANSWER, model.state.value.dropped)
        assertFalse(model.filmed("""{"v":1,"id":"0x01"}""".toByteArray()))
        assertEquals(AirKeysDrop.NOT_AN_ANSWER, model.state.value.dropped)
        assertFalse("another request's answer", model.filmed(reply("f".repeat(32))))
        assertEquals(AirKeysDrop.OTHER_REQUEST, model.state.value.dropped)
        // a high s: the same signature, malleated (s' = n − s, v flipped) — it still recovers, and is refused
        val n = BigInteger("fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141", 16)
        val s = BigInteger(signature.substring(66, 130), 16)
        val high = signature.substring(0, 66) + n.subtract(s).toString(16).padStart(64, '0') + "1b"
        assertFalse(model.filmed(reply(pending.id, sig = high)))
        assertEquals(AirKeysDrop.NO_MATCH, model.state.value.dropped)
        assertFalse("another owner", model.filmed(reply(pending.id, address = safe)))
        assertEquals(AirKeysDrop.NO_MATCH, model.state.value.dropped)
        assertFalse("another digest", model.filmed(reply(pending.id, dig = "0x" + "22".repeat(32))))
        assertEquals(AirKeysDrop.NO_MATCH, model.state.value.dropped)
        assertEquals("still filming", AirKeysApproval.Stage.Film, model.state.value.stage)
        assertTrue(outcomes.isEmpty())

        // "Show the code again" clears the line
        model.showCodeAgain()
        assertNull(model.state.value.dropped)
        model.scanAnswer()

        // the answer: the outside session's approval, as `outside_answered` takes it (B8)
        assertTrue(model.filmed(reply(pending.id)))
        val outcome = outcomes.single()
        assertEquals("approved", outcome["kind"]!!.jsonPrimitive.content)
        val approval = outcome["approval"]!!.jsonObject
        assertEquals(owner, approval["owner"]!!.jsonPrimitive.content)
        assertEquals(signature, approval["signature"]!!.jsonPrimitive.content)
        assertTrue(model.request.isSettled)
        // nothing more is taken
        assertFalse(model.filmed(reply(pending.id)))
        assertEquals(1, outcomes.size)
    }

    @Test
    fun one_wait_then_start_again_with_a_new_id(): Unit = runBlocking {
        val (model, outcomes) = approval(waitMs = 150)
        model.begin()
        val first = model.state.value.pending!!.id
        until("the wait ends") { model.state.value.takeIf { it.stage == AirKeysApproval.Stage.TimedOut } }
        assertNull("the code closes", model.state.value.code)
        assertNull(model.state.value.pending)
        assertFalse("nothing taken after it", model.filmed(reply(first)))
        assertTrue(outcomes.isEmpty())
        model.startAgain()
        val second = model.state.value.pending!!.id
        assertEquals(AirKeysApproval.Stage.Code, model.state.value.stage)
        assertNotEquals("a new request, a new id", first, second)
        model.cancel()
        assertEquals("cancelled", outcomes.single()["kind"]!!.jsonPrimitive.content)
    }

    @Test
    fun the_speed_is_remembered_for_the_next_code(): Unit = runBlocking {
        val store = Memory()
        val (model, _) = approval(store = store)
        model.begin()
        model.chooseSpeed(LumenSpeed.SLOW)
        assertEquals(LumenSpeed.SLOW, model.state.value.speed)
        until("written") { store.map[AirKeysOwners.SPEED_KEY] }
        assertEquals("slow", store.map[AirKeysOwners.SPEED_KEY])
        val next = AirKeysOwners().apply { attach(store, scope) }
        assertEquals(LumenSpeed.SLOW, until("read back") { next.speed.value.takeIf { it == LumenSpeed.SLOW } })
    }

    @Test
    fun a_request_past_the_phones_limit_is_not_shown_and_nothing_is_cut() {
        val signing = AirKeysSigning(owners())
        val outcomes = mutableListOf<JsonObject>()
        val big = JsonObject(tx.jsonObject + ("data" to kotlinx.serialization.json.JsonPrimitive("0x" + "ab".repeat(600_000))))
        val hash = "0x" + "33".repeat(32)
        signing.expect(1, hash, owner)
        assertTrue(signing.claim(JsonObject(outsideSign(hash = hash) + ("tx" to big))) { outcomes += it })
        val model = AirKeysApproval(signing.request.value!!, signing.owners, scope)
        model.begin()
        assertEquals(AirKeysApproval.Stage.TooLarge, model.state.value.stage)
        assertNull(model.state.value.code)
        // a transaction the core cannot read: not shown either
        val odd = AirKeysSigning(owners())
        odd.expect(1, digest, owner)
        assertTrue(odd.claim(JsonObject(outsideSign() + ("tx" to jo("to" to safe)))) { outcomes += it })
        val cannot = AirKeysApproval(odd.request.value!!, odd.owners, scope)
        cannot.begin()
        assertEquals(AirKeysApproval.Stage.Cannot, cannot.state.value.stage)
    }

    // -- B42 on the proposal's sheet ----------------------------------------------------

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")

    private fun words(lang: String = "en") = MultisigWords(
        strings = I18nRuntime(
            readOnDemand = { namespace, tag -> File(assets, I18nCatalogs.assetPath(tag, namespace).removePrefix("i18n/")).takeIf { it.isFile }?.readBytes() },
        ) { tag -> File(assets, "$tag.json").readBytes() }.apply {
            initialize(lang)
            include(I18nCatalogs.MULTISIG)
        },
        accounts = MsAccountsView(),
    )

    private fun model(split: String, approved: Int = 1): MsProposalModel {
        val alice = "0xD400866e00B055B20752a826CD5C89b811de130b"
        val bob = "0x031d7D57c99CAF891e1C250554691Fd12D84772b"
        val hash = "0x" + "ab".repeat(32)
        val view = MsProposalsView.of(
            Wire.json.parseToJsonElement(
                """
                {"followed":"$safe","reviews":{"100:$hash":{}},"review_states":{"100:$hash":{"kind":"ready"}},"signers":{"100:$hash":$split},
                 "items":[{"chainId":100,"safeTxHash":"$hash","nonce":"3",
                  "proposer":"$alice","approvals":[{"owner":"$alice"}],"approved":$approved,"threshold":2,"status":"${if (approved >= 2) "ready" else "pending"}",
                  "canApprove":[],"canExecute":["$alice"],"sameNonce":[],"executing":false,"createdMs":1,"unsent":false,"renameUndeployed":false,
                  "review":{"action":{"kind":"transfer","to":"$bob","amount":"1","token":null},"sign":{"allowed":true,"anyway":false}}}],
                 "chains":[{"chainId":100,"members":{"deployed":true,"owners":["$alice","$bob","$owner"],"threshold":2,"nonce":"3"},"items":[],"mailbox":true}]}
                """.trimIndent(),
            ),
        )
        return MsProposalModel(view.items.single(), view, words(), null, "https://wallet.getvela.app", "en")
    }

    @Test
    fun approve_with_airkeys_takes_the_place_of_another_wallet_for_a_learned_member_only() {
        val bob = "0x031d7D57c99CAF891e1C250554691Fd12D84772b"
        val kept: (String) -> Boolean = { it.equals(owner, ignoreCase = true) }
        // the AirKeys member is the only outside one: its row offers AirKeys, and no "another wallet"
        val only = model("""{"rows":[{"owner":"$bob","kind":"vela"},{"owner":"$owner","kind":"wallet"}],"in_vela":["$bob"],"outside":["$owner"],"either":[],"contract":[],"enough":false}""")
        assertEquals(listOf(owner), only.airkeysMembers(kept))
        assertFalse(only.outsideWalletOffered(kept))
        // another outside member beside it keeps "Sign with another wallet"
        val both = model("""{"rows":[{"owner":"$bob","kind":"wallet"},{"owner":"$owner","kind":"wallet"}],"in_vela":[],"outside":["$bob","$owner"],"either":[],"contract":[],"enough":false}""")
        assertEquals(listOf(owner), both.airkeysMembers(kept))
        assertTrue(both.outsideWalletOffered(kept))
        // "either" counts as outside (the web's `unsure`)
        val either = model("""{"rows":[{"owner":"$owner","kind":null}],"in_vela":[],"outside":[],"either":["$owner"],"contract":[],"enough":false}""")
        assertEquals(listOf(owner), either.airkeysMembers(kept))
        // a device that learned nothing: nothing new
        assertTrue(only.airkeysMembers { false }.isEmpty())
        assertTrue(only.outsideWalletOffered { false })
        // enough approved: nobody is asked
        assertTrue(model("""{"rows":[],"in_vela":[],"outside":["$owner"],"either":[],"contract":[],"enough":true}""", approved = 2).airkeysMembers(kept).isEmpty())
    }

    @Test
    fun every_word_the_screens_use_is_in_the_catalogs() {
        val keys = listOf(
            "scan", "scanTitle", "scanLine", "pickTitle", "account", "notAccounts", "noEvm", "approve", "askLine", "codeLabel",
            "digitsLabel", "speed", "slow", "fast", "ultra", "scanAnswer", "showCode", "filmLine", "reading", "notAnswer",
            "otherRequest", "noMatch", "timedOut", "startAgain", "tooLarge", "cannot", "cameraAnswer", "cameraCode",
            "cameraFailed", "cancel", "close",
        )
        for (lang in listOf("en", "zh")) {
            val w = words(lang)
            for (k in keys) {
                val said = w.t("airkeys.$k", "index" to "0", "account" to "AirKeys #0", "percent" to "40")
                assertFalse("$lang airkeys.$k", said.isBlank() || said.contains("home.multisig"))
            }
            assertEquals(if (lang == "en") "Scan with AirKeys #0" else "用 AirKeys #0 扫描", w.t("airkeys.askLine", "account" to w.t("airkeys.account", "index" to "0")))
        }
        for (why in AirKeysDrop.values()) assertTrue(AirKeysApproval.dropKey(why).startsWith("airkeys."))
    }
}
