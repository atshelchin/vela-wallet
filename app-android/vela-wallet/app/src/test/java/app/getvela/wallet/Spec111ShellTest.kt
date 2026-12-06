package app.getvela.wallet

import app.getvela.wallet.core.crux.CoreScript
import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.core.crux.asBridge
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.flows.FlowBase
import app.getvela.wallet.feature.flows.FlowFixtures
import app.getvela.wallet.feature.flows.FlowState
import app.getvela.wallet.feature.onboarding.core.LoginView
import app.getvela.wallet.feature.onboarding.core.PromptKind
import app.getvela.wallet.feature.onboarding.core.SessionView
import app.getvela.wallet.feature.send.SendLive
import app.getvela.wallet.feature.send.core.FeeView
import app.getvela.wallet.feature.send.core.SendAccountRef
import app.getvela.wallet.feature.send.core.SendChainInfo
import app.getvela.wallet.feature.send.core.SendDisplayContext
import app.getvela.wallet.feature.send.core.SendEvent
import app.getvela.wallet.feature.send.core.SendOpenParams
import app.getvela.wallet.feature.send.core.SendShellResult
import app.getvela.wallet.feature.send.core.SendToken
import app.getvela.wallet.feature.send.core.SendView
import app.getvela.wallet.feature.settings.DescribeNetworkForm
import app.getvela.wallet.feature.signing.SigningBlock
import app.getvela.wallet.feature.signing.SigningLive
import app.getvela.wallet.feature.signing.SigningTone
import app.getvela.wallet.feature.signing.core.SignView
import app.getvela.wallet.feature.wallet.WalletLive
import app.getvela.wallet.feature.settings.core.CurrencyView
import java.io.File
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import uniffi.vela_core_uniffi.LoginCore
import uniffi.vela_core_uniffi.SendCore

/**
 * Spec 111 step 6 on Android: the activation gate's refusal in Send and in
 * dApp signing, the activation send, address-first sign-in on the REAL login
 * machine, the session's new view, and the describe-a-network form — each as
 * the core decides it, drawn as this shell draws it.
 */
class Spec111ShellTest {

    private val strings: VelaStrings by lazy {
        val root = System.getProperty("vela.repo.root") ?: error("vela.repo.root not set — run via Gradle")
        I18nRuntime { tag -> File(root, "assets/i18n/$tag.json").readBytes() }.apply { initialize("en") }
    }

    private val me = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"
    private val recipient = "0x76875e38fc6Bc2dEDCaed807cE00782DB5C0D141"
    private val xdai = SendToken(network = "chain-100", chain_id = 100, symbol = "XDAI", balance = "0.71697", decimals = 18, token_address = null, price_usd = 1.0)

    private fun ctx() = SendLive.Context(
        strings = strings,
        chainNames = mapOf(100 to "Gnosis", 1 to "Ethereum"),
        explorers = emptyMap(),
        money = WalletLive.Money.of(CurrencyView(code = "USD", committed = true)),
        fromName = "Me",
        fromAddress = me,
    )

    private fun send(event: SendEvent) = Wire.json.encodeToString(SendEvent.serializer(), event)
    private fun answer(result: SendShellResult) = Wire.json.encodeToString(SendShellResult.serializer(), result)

    /** The real send machine, holding [token]; reads it is not asked about are left out. */
    private fun sendScript(token: SendToken) = CoreScript(SendCore().asBridge()) { op ->
        when (op.optString("type")) {
            "fetch_tokens" -> answer(SendShellResult.TokensLoaded(listOf(token), listOf(SendChainInfo(token.chain_id, token.network, token.symbol))))
            "resolve_identity" -> answer(SendShellResult.IdentityResolved(null))
            "resolve_risk" -> answer(SendShellResult.RiskResolved(null))
            "haptic" -> answer(SendShellResult.HapticPlayed)
            "show_alert" -> answer(SendShellResult.AlertAcknowledged)
            "prewarm_fees" -> answer(SendShellResult.FeesPrewarmed)
            else -> null
        }
    }

    private fun sendView(script: CoreScript): SendView = Wire.json.decodeFromString(SendView.serializer(), script.viewJson())

    // -- the gate in Send ------------------------------------------------------------

    /**
     * B8: off Ethereum, Continue asks whether the wallet is active there
     * before anything is quoted; "not active" is a refusal the form draws —
     * why, and the way there — and nothing is quoted.
     */
    @Test
    fun `a send off Ethereum from a wallet not active there is refused on the form, with the way forward`() {
        val script = sendScript(xdai)
        script.dispatch(send(SendEvent.Open(account = SendAccountRef("acct", me), display = SendDisplayContext("USD", 1.0, 2))))
        script.dispatch(send(SendEvent.FeeFailedChanged(false)))
        script.dispatch(send(SendEvent.SelectToken(SendLive.tokenId(sendView(script).tokens.single()))))
        script.dispatch(send(SendEvent.SetRecipient(recipient)))
        script.dispatch(send(SendEvent.SetAmount("0.1")))
        script.dispatch(send(SendEvent.Continue))
        val asked = script.waitingOperations().firstOrNull { it.optString("type") == "read_activation" }
        assertNotNull("Continue asks the activation first: ${script.waiting()} ${script.viewJson().take(1500)}", asked)
        assertEquals(me, asked!!.getString("address"))
        assertFalse("nothing is quoted before the gate", script.waiting().contains("estimate_fee"))

        assertTrue(script.resolve("read_activation", answer(SendShellResult.ActivationRead("not_active"))))
        val view = sendView(script)
        val gate = view.gate!!
        assertEquals("not_active", gate.refusal)
        assertEquals("activation.gate.notActiveReason", gate.reason_key)
        assertFalse(gate.retry)
        assertFalse("nothing quoted after a refusal", script.waiting().contains("estimate_fee"))

        val drawn = FlowFixtures.build(FlowState.SD2, strings).base as FlowBase.SendForm
        val form = SendLive.form(drawn.model, view, FeeView(), ctx())
        assertEquals(strings.t("activation.gate.notActiveReason") + "\n" + strings.t("activation.gate.notActiveWay"), form.warning)
    }

    /** "Can't confirm" — Ethereum did not answer: the way forward is to try again, and Continue asks again. */
    @Test
    fun `a send whose activation could not be read says so, and Continue reads again`() {
        val script = sendScript(xdai)
        script.dispatch(send(SendEvent.Open(account = SendAccountRef("acct", me), display = SendDisplayContext("USD", 1.0, 2))))
        script.dispatch(send(SendEvent.FeeFailedChanged(false)))
        script.dispatch(send(SendEvent.SelectToken(SendLive.tokenId(sendView(script).tokens.single()))))
        script.dispatch(send(SendEvent.SetRecipient(recipient)))
        script.dispatch(send(SendEvent.SetAmount("0.1")))
        script.dispatch(send(SendEvent.Continue))
        assertTrue(script.resolve("read_activation", answer(SendShellResult.ActivationRead("unknown"))))
        val gate = sendView(script).gate!!
        assertEquals("unknown", gate.refusal)
        assertTrue("a read that failed may be tried again", gate.retry)
        assertEquals(strings.t("activation.gate.unknownReason") + "\n" + strings.t("activation.gate.unknownWay"), SendLive.gateNotice(sendView(script), ctx()))
        script.dispatch(send(SendEvent.Continue))
        assertTrue("Continue is the retry", script.waiting().contains("read_activation"))
        // Active now: the refusal comes down and the send goes on.
        assertTrue(script.resolve("read_activation", answer(SendShellResult.ActivationRead("active"))))
        assertNull(sendView(script).gate)
    }

    /** On Ethereum nothing is asked: the first operation there IS the activation. */
    @Test
    fun `a send on Ethereum is never gated`() {
        val eth = SendToken(network = "chain-1", chain_id = 1, symbol = "ETH", balance = "1", decimals = 18, token_address = null, price_usd = 2000.0)
        val script = sendScript(eth)
        script.dispatch(send(SendEvent.Open(account = SendAccountRef("acct", me), display = SendDisplayContext("USD", 1.0, 2))))
        script.dispatch(send(SendEvent.FeeFailedChanged(false)))
        script.dispatch(send(SendEvent.SelectToken(SendLive.tokenId(sendView(script).tokens.single()))))
        script.dispatch(send(SendEvent.SetRecipient(recipient)))
        script.dispatch(send(SendEvent.SetAmount("0.1")))
        script.dispatch(send(SendEvent.Continue))
        assertFalse(script.waiting().contains("read_activation"))
        assertNull(sendView(script).gate)
    }

    /**
     * "Activate": the ordinary send, opened as the activation — the core locks
     * it to the zero-value call to the account itself on Ethereum; the screens
     * title it so and say what it does.
     */
    @Test
    fun `the activation is the ordinary send, titled and explained as itself`() {
        val eth = SendToken(network = "chain-1", chain_id = 1, symbol = "ETH", balance = "0.01", decimals = 18, token_address = null, price_usd = 2000.0)
        val script = sendScript(eth)
        script.dispatch(send(SendEvent.Open(account = SendAccountRef("acct", me), params = SendOpenParams(activate = true), display = SendDisplayContext("USD", 1.0, 2))))
        val view = sendView(script)
        assertTrue("the core says this form is the activation: $view", view.activating)
        assertTrue(view.recipient.equals(me, ignoreCase = true))
        assertNull("no own-address warning on the activation", view.recipient_warning)
        val drawn = FlowFixtures.build(FlowState.SD3, strings).base as FlowBase.SendConfirm
        val confirm = SendLive.confirm(drawn.model, view, ctx())
        assertEquals(strings.t(I18nKeys.Activation.SEND_TITLE), confirm.header.title)
        assertEquals(strings.t(I18nKeys.Activation.SEND_NOTE), confirm.activationNote)
        // An ordinary send carries neither.
        val plain = SendLive.confirm(drawn.model, view.copy(activating = false), ctx())
        assertNull(plain.activationNote)
    }

    // -- the gate in dApp signing ------------------------------------------------------

    @Test
    fun `a dApp transaction the gate refused says why, and offers Try again only for a failed read`() {
        fun sheet(refusal: String, retry: Boolean): SignView = Wire.json.decodeFromString(
            SignView.serializer(),
            """{"surface":"sheet","confirm_gate_open":false,
               "gate":{"refusal":"$refusal","reason_key":"activation.gate.${if (refusal == "unknown") "unknown" else "notActive"}Reason",
                       "way_forward_key":"activation.gate.${if (refusal == "unknown") "unknown" else "notActive"}Way","retry":$retry},
               "error":{"kind":"${if (refusal == "unknown") "activation_unknown" else "not_activated"}"}}""",
        )
        val notActive = SigningLive.statusBlocks(sheet("not_active", false), strings)
        assertEquals(SigningBlock.Intent(strings.t("activation.gate.notActiveReason"), SigningTone.Caution), notActive.first())
        val way = notActive.filterIsInstance<SigningBlock.Warning>().single()
        assertEquals(strings.t("activation.gate.notActiveWay"), way.text)
        assertNull("nothing to try again: activate first", way.recheck)
        assertEquals("the refusal and nothing else", 2, notActive.size)

        val unknown = SigningLive.statusBlocks(sheet("unknown", true), strings)
        val retry = unknown.filterIsInstance<SigningBlock.Warning>().single()
        assertEquals(strings.t("activation.gate.unknownWay"), retry.text)
        assertEquals(strings.t(I18nKeys.Common.TRY_AGAIN), retry.recheck?.label)
        assertTrue("the retry reads the activation again, not the simulation", retry.gateRetry)
    }

    // -- address-first sign-in, on the real login machine -------------------------------

    private fun loginScript(prompts: MutableList<JSONObject>) = CoreScript(LoginCore().asBridge()) { op ->
        when (op.optString("type")) {
            "check_passkey_support" -> """{"type":"passkey_support","supported":true}"""
            "load_accounts" -> """{"type":"accounts_loaded","accounts":[]}"""
            "prompt" -> {
                prompts += op.getJSONObject("kind")
                """{"type":"prompt_answered","accepted":false}"""
            }
            else -> null
        }
    }

    @Test
    fun `an address that is not one is refused before any passkey is asked`() {
        val prompts = mutableListOf<JSONObject>()
        val script = loginScript(prompts)
        script.dispatch("""{"type":"start"}""")
        script.dispatch("""{"type":"sign_in","method":"platform","page":null,"address":"0x1234"}""")
        assertFalse("no passkey for an address that is not one: ${script.waiting()}", script.waiting().contains("authenticate_passkey"))
        val refused = prompts.single { it.optString("type") == "sign_in_refused" }
        val kind = PromptKind.from(refused)
        assertEquals("invalid_address", kind.refusal)
        assertEquals("onboarding.login.refused.invalidAddressTitle", kind.titleKey)
        assertEquals("onboarding.login.refused.invalidAddressBody", kind.bodyKey)
    }

    /** D5: an address entered first is read on Ethereum BEFORE the passkey; no answer is "can't read the chain". */
    @Test
    fun `an address entered first is read on Ethereum before the passkey, and silence is said as such`() {
        val prompts = mutableListOf<JSONObject>()
        val script = loginScript(prompts)
        script.dispatch("""{"type":"start"}""")
        script.dispatch("""{"type":"sign_in","method":"platform","page":null,"address":"$me"}""")
        val read = script.waitingOperations().single { it.optString("type") == "read_chain" }
        assertEquals(1, read.getInt("chain_id"))
        assertEquals("get_code", read.getJSONObject("read").getString("type"))
        assertFalse(script.waiting().contains("authenticate_passkey"))
        assertTrue(LoginView.from(JSONObject(script.viewJson())).readingChain)
        assertTrue(script.resolve("read_chain", """{"type":"chain_answered","answer":{"type":"unreachable"}}"""))
        assertTrue("said, with a free retry: $prompts", prompts.any { it.optString("type") == "chain_unreachable" })
    }

    /** A passkey first, with no account here: the address is asked for, and the same signature is used. */
    @Test
    fun `a passkey first with no account here asks for the address`() {
        val script = loginScript(mutableListOf())
        script.dispatch("""{"type":"start"}""")
        script.dispatch("""{"type":"sign_in","method":"platform","page":null,"address":null}""")
        // A Safe-compatible shape (`webauthn.get` first, UV set): what reaches the account lookup.
        val clientData = """{"type":"webauthn.get","challenge":"AAAA","origin":"https://getvela.app"}""".toByteArray().joinToString("") { "%02x".format(it) }
        val authData = "00".repeat(32) + "05" + "00000001"
        val assertion = JSONObject()
            .put("credential_id", "aa").put("signature_der_hex", "3006020101020101").put("authenticator_data_hex", authData)
            .put("client_data_json_hex", clientData).put("user_id_hex", JSONObject.NULL).put("authenticator_attachment", "platform")
        assertTrue(script.resolve("authenticate_passkey", JSONObject().put("type", "passkey_authenticated").put("assertion", assertion).put("now_iso", "2026-12-06T00:00:00Z").toString()))
        val view = LoginView.from(JSONObject(script.viewJson()))
        assertTrue("the address is asked for: ${script.viewJson()}", view.needsAddress)
        script.dispatch("""{"type":"address_entered","address":"$me"}""")
        assertFalse("no second passkey prompt", script.waiting().contains("authenticate_passkey"))
        assertTrue(script.waiting().contains("read_chain"))
        // Backing out saves nothing.
        script.dispatch("""{"type":"cancel"}""")
        assertFalse(LoginView.from(JSONObject(script.viewJson())).needsAddress)
    }

    // -- the session ---------------------------------------------------------------------

    @Test
    fun `the sign-out sheet warns of, and the view names, the wallets only this device can open`() {
        val view = SessionView.from(
            JSONObject().put("loading", false).put("has_wallet", true).put("address", me).put("active_index", 0)
                .put("allowed_route", "wallet").put("accounts", JSONArray())
                .put("sign_out", JSONObject().put("unrecoverable_warning", true).put("account_count", 2))
                .put("unrecoverable", JSONArray().put(JSONObject().put("name", "Daily").put("address", me))),
        )
        assertTrue(view.signOut!!.unrecoverableWarning)
        assertEquals(2, view.signOut!!.accountCount)
        assertEquals(listOf("Daily" to me), view.unrecoverable.map { it.name to it.address })
    }

    // -- describe a network ----------------------------------------------------------------

    @Test
    fun `the describe form is the core's words, and says what each field lacks only once tried`() {
        val empty = DescribeNetworkForm.model(DescribeNetworkForm.Draft(), attempted = false, strings)
        assertEquals(strings.t("settingsModals.addNetwork.describe.title"), empty.title)
        assertEquals(strings.t("settingsModals.addNetwork.compatibilityCheck"), empty.submit)
        assertEquals(
            listOf("chain_id", "name", "native_symbol", "rpc_url", "explorer_url"),
            empty.fields.map { it.id },
        )
        assertEquals(strings.t("settingsModals.addNetwork.describe.explorerOptional"), empty.fields.last().label)
        assertTrue("nothing is a mistake before a try", empty.fields.all { it.error == null })
        assertFalse(empty.ready)
        assertNull(DescribeNetworkForm.event(DescribeNetworkForm.Draft()))

        val tried = DescribeNetworkForm.model(DescribeNetworkForm.Draft(chainId = "abc", symbol = "TOO-LONG-SYMBOL", rpc = "ftp://x"), attempted = true, strings)
        val errors = tried.fields.associate { it.id to it.error }
        assertEquals(strings.t("settingsModals.addNetwork.describe.chainIdInvalid"), errors["chain_id"])
        assertEquals(strings.t("settingsModals.addNetwork.describe.nameRequired"), errors["name"])
        assertEquals(strings.t("settingsModals.addNetwork.describe.symbolInvalid"), errors["native_symbol"])
        assertEquals(strings.t("settingsModals.addNetwork.describe.rpcInvalid"), errors["rpc_url"])
        assertNull("the explorer is optional", errors["explorer_url"])
    }

    @Test
    fun `a whole description becomes the core's ChainDescribed, as typed`() {
        val draft = DescribeNetworkForm.Draft(chainId = " 777 ", name = " My Chain ", symbol = "MYC", rpc = "https://rpc.my.example", explorer = "")
        assertTrue(DescribeNetworkForm.model(draft, attempted = true, strings).ready)
        val event = DescribeNetworkForm.event(draft)!!
        assertEquals(777L, event.chain_id)
        assertEquals("My Chain", event.name)
        assertEquals("MYC", event.native_symbol)
        assertEquals("https://rpc.my.example", event.rpc_url)
        assertEquals("", event.explorer_url)
        assertEquals(
            """{"type":"chain_described","chain_id":777,"name":"My Chain","native_symbol":"MYC","rpc_url":"https://rpc.my.example","explorer_url":""}""",
            Wire.json.encodeToString(app.getvela.wallet.feature.settings.core.NetEvent.serializer(), event),
        )
        assertEquals(255L, DescribeNetworkForm.chainIdOf("0xff"))
        assertNull(DescribeNetworkForm.chainIdOf("0"))
        val badExplorer = DescribeNetworkForm.model(draft.copy(explorer = "ftp://e"), attempted = true, strings)
        assertEquals(strings.t("settingsModals.addNetwork.describe.explorerInvalid"), badExplorer.fields.last().error)
        assertNull(DescribeNetworkForm.event(draft.copy(explorer = "ftp://e")))
    }
}
