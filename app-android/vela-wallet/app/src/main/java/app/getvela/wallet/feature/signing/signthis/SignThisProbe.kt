package app.getvela.wallet.feature.signing.signthis

import android.content.Context
import app.getvela.wallet.AppContainer
import app.getvela.wallet.BuildConfig
import app.getvela.wallet.feature.onboarding.core.AccountStore
import app.getvela.wallet.feature.send.core.StoreAccountPort
import app.getvela.wallet.feature.send.core.TrustedSignerIntent
import app.getvela.wallet.feature.send.core.UserOpSpine
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/**
 * DEBUG ONLY. Spec 110's live proof on an emulator: the launch extra
 * `vela.signthisProbe` (`message` | `typed` | `create` | `signin`, optionally
 * `:nobrowser`, or `:camera` for a ceremony given by hand as a code) starts one signature or ceremony through the very functions
 * the app's screens end in — the spine's `signMessage` for a site's message
 * or typed data, the SignThis signer's `ceremony` for creating a passkey or
 * signing in — so a harness can load the address the app opened
 * (`files/signthis-last-url.txt`, and logcat `VelaSignThis`) in a desktop
 * browser with a virtual authenticator and hand the answer link back the way
 * the system would (`am start -a VIEW -d 'signthis-vela://…'`). The outcome
 * is written to `files/signthis-probe.txt`. A release build reads no such
 * extra ([app.getvela.wallet.LaunchExtras]) and does nothing here.
 */
object SignThisProbe {
    @Volatile var mode: SignThisSigner.Probe = SignThisSigner.Probe.None
        private set

    private const val DEFAULT_MESSAGE = "Hello from the Android SignThis proof"
    @Volatile private var messageText: String = DEFAULT_MESSAGE

    fun runIfAsked(context: Context, container: AppContainer, asked: String?) {
        if (!BuildConfig.DEBUG || asked.isNullOrBlank()) return
        val kind = asked.substringBefore(':')
        mode = when {
            asked.endsWith(":nobrowser") -> SignThisSigner.Probe.AutoContinueNoBrowser
            // a ceremony by hand, as a code (spec 110 S3): its card's "Use a computer instead"
            asked.endsWith(":camera") -> SignThisSigner.Probe.Camera
            else -> SignThisSigner.Probe.AutoContinue
        }
        val files = context.applicationContext.filesDir
        File(files, "signthis-probe.txt").delete()
        File(files, "signthis-last-url.txt").delete()
        CoroutineScope(SupervisorJob() + Dispatchers.Main).launch {
            delay(4_000)
            val outcome = runCatching { run(kind, context, container) }.getOrElse { "failed $kind: ${it.javaClass.simpleName} ${it.message}" }
            android.util.Log.i("VelaSignThis", "probe: $outcome")
            runCatching { File(files, "signthis-probe.txt").writeText(outcome + "\n") }
            mode = SignThisSigner.Probe.None
        }
    }

    private suspend fun run(kind: String, context: Context, container: AppContainer): String {
      return when (kind) {
        "message", "typed" -> {
            val store = AccountStore(context.applicationContext)
            val account = store.loadAccounts().optJSONObject(0)?.optString("address").orEmpty()
            if (account.isEmpty()) return "no account"
            val method = if (kind == "message") "personal_sign" else "eth_signTypedData_v4"
            val params = if (kind == "message") {
                JSONArray().put("0x" + messageText.toByteArray().joinToString("") { "%02x".format(it) }).put(account)
            } else {
                JSONArray().put(account).put(
                    JSONObject()
                        .put(
                            "types",
                            JSONObject()
                                .put(
                                    "EIP712Domain",
                                    JSONArray()
                                        .put(JSONObject().put("name", "name").put("type", "string"))
                                        .put(JSONObject().put("name", "version").put("type", "string"))
                                        .put(JSONObject().put("name", "chainId").put("type", "uint256")),
                                )
                                .put(
                                    "Mail",
                                    JSONArray()
                                        .put(JSONObject().put("name", "from").put("type", "string"))
                                        .put(JSONObject().put("name", "contents").put("type", "string")),
                                ),
                        )
                        .put("primaryType", "Mail")
                        .put("domain", JSONObject().put("name", "Android proof").put("version", "1").put("chainId", 1))
                        .put("message", JSONObject().put("from", "the Android SignThis proof").put("contents", "Hello, typed data"))
                        .toString(),
                )
            }.toString()
            val original = uniffi.vela_core_uniffi.signMessageHash(method, params) ?: return "no hash"
            val spine = UserOpSpine(
                relay = container.relay,
                accounts = StoreAccountPort(store),
                signer = { container.passkeySigner ?: error("no signer") },
                trustedSigner = { container.trustedSigner },
                handoffShown = true,
                signThis = { container.signThis },
            )
            try {
                val signature = spine.signMessage(
                    chainId = 1, account = account, originalHash = original,
                    intent = TrustedSignerIntent(method, params, "https://proof.example", seenByBrowser = true),
                )
                "signed $kind: ${signature.take(18)}… (${(signature.length - 2) / 2} bytes)"
            } catch (refused: UserOpSpine.Refused) {
                "refused $kind: ${refused.failure}"
            }
        }
        "create", "signin" -> {
            val operation = if (kind == "create") {
                JSONObject().put("type", "register_passkey").put("name", "Android SignThis E2E").put("method", "platform")
                    .put("exclude_credential_ids", JSONArray())
            } else {
                JSONObject().put("type", "authenticate_passkey").put("method", "platform")
            }
            when (
                val step = container.signThis.ceremony(
                    operationJson = operation.toString(),
                    walletName = if (kind == "create") "Android SignThis E2E" else "",
                    registry = "", deployment = null, memberChallenge = null, memberKey = null,
                )
            ) {
                is SignThisCeremonyStep.Registered -> "registered: ${step.json.take(160)}…"
                is SignThisCeremonyStep.Asserted -> "asserted: ${step.json.take(160)}…"
                is SignThisCeremonyStep.Failed -> "failed $kind: ${step.kind} ${step.message.orEmpty()}"
            }
        }
        // Spec 110 step 7: Elume, through the functions the screens end in —
        // the offer's press (`ElumeLink.signIn`), the sheet's press (`arm`, then
        // the spine's `signMessage`, whose hand-off asks Elume), Disconnect.
        // What Elume's block came to is written to `files/elume-probe.txt`
        // while SignThis still has the request (the harness photographs the
        // wait then, and hands the answer back after).
        "elume-signin" -> {
            val account = AccountStore(context.applicationContext).loadAccounts().optJSONObject(0)?.optString("address").orEmpty()
            if (account.isEmpty()) return "no account"
            container.elume.load()
            val done = kotlinx.coroutines.CompletableDeferred<app.getvela.wallet.feature.elume.ElumeLink.Outcome>()
            if (!container.elume.signIn(account) { done.complete(it) }) return "elume sign-in not started"
            val outcome = kotlinx.coroutines.withTimeoutOrNull(6 * 60_000L) { done.await() }
            "elume sign-in: $outcome; signed in: ${container.elume.signedIn(account)}"
        }
        "elume-message" -> {
            val account = AccountStore(context.applicationContext).loadAccounts().optJSONObject(0)?.optString("address").orEmpty()
            if (account.isEmpty()) return "no account"
            container.elume.load()
            container.elume.newSheet()
            container.elume.arm(account)
            val files = context.applicationContext.filesDir
            File(files, "elume-probe.txt").delete()
            val watch = CoroutineScope(SupervisorJob() + Dispatchers.Default).launch {
                // the block's state, once Elume has answered (or there was nothing to ask)
                var settled: app.getvela.wallet.feature.elume.ElumeExplain.State? = null
                for (i in 0 until 300) {
                    val now = container.elume.explain.state.value
                    if (now != null && !now.waiting) { settled = now; break }
                    delay(500)
                }
                val shown = settled?.let { app.getvela.wallet.feature.elume.ElumeBlocks.statusView(container.elume, it.expect, container.i18nRuntime) }
                val line = "explained: ${settled?.outcome?.let(::describe) ?: "none"}; block: ${shown?.let(::describeView) ?: "nothing shown"}"
                android.util.Log.i("VelaSignThis", "probe: $line")
                runCatching { File(files, "elume-probe.txt").writeText(line + "\n") }
            }
            // A message of its own each run: Elume answers the same call within a day from what it
            // already wrote (free), which would hide a plan's or the points' answer.
            messageText = "Hello from the Android Elume proof, ${System.currentTimeMillis()}"
            try {
                run("message", context, container)
            } finally {
                watch.cancel()
                messageText = DEFAULT_MESSAGE
            }
        }
        "elume-disconnect" -> {
            val account = AccountStore(context.applicationContext).loadAccounts().optJSONObject(0)?.optString("address").orEmpty()
            if (account.isEmpty()) return "no account"
            container.elume.load()
            val credential = container.elume.credential(account) ?: return "elume disconnect: not signed in"
            val removed = container.elume.disconnect(account)
            // The token the phone held, asked once more: Elume must refuse it now.
            val request = (app.getvela.wallet.feature.elume.ElumeLink.answer(uniffi.vela_core_uniffi.elumeAccountRequest(credential)) as? JSONObject)
                ?.let(app.getvela.wallet.feature.elume.ElumeRequest::of) ?: return "elume disconnect: removed=$removed; no request"
            val after = runCatching { app.getvela.wallet.feature.elume.ElumeOkHttp.send(request) }.getOrNull()
            val code = after?.body?.let { runCatching { JSONObject(it).optString("code") + "/" + JSONObject(it).optString("reason") }.getOrNull() }
            "elume disconnect: removed by Elume=$removed; signed in here: ${container.elume.signedIn(account)}; the old token now answers ${after?.status} $code"
        }
        "elume-account" -> {
            val account = AccountStore(context.applicationContext).loadAccounts().optJSONObject(0)?.optString("address").orEmpty()
            container.elume.load()
            "elume account: ${container.elume.accountOf(account)}"
        }
        else -> "unknown probe $kind"
      }
    }

    private fun describe(outcome: app.getvela.wallet.feature.elume.ElumeOutcome): String = when (outcome) {
        is app.getvela.wallet.feature.elume.ElumeOutcome.Shown ->
            "shown (plain ${outcome.plain?.grade}: ${outcome.plain?.text?.take(140)}; ${outcome.lines.size} more lines ${outcome.lines.map { it.grade }}; ${outcome.warnings} to watch)"
        is app.getvela.wallet.feature.elume.ElumeOutcome.Payment -> "payment_required (${outcome.reason})"
        is app.getvela.wallet.feature.elume.ElumeOutcome.SignIn -> "sign_in (${outcome.reason})"
        else -> outcome.javaClass.simpleName
    }

    private fun describeView(view: app.getvela.wallet.feature.elume.ElumeBlockView): String = when (view) {
        is app.getvela.wallet.feature.elume.ElumeBlockView.Shown -> "Elume's words (${view.says})"
        is app.getvela.wallet.feature.elume.ElumeBlockView.Link -> "\"${view.text.orEmpty()}\" + ${view.read.label}"
        else -> view.javaClass.simpleName
    }
}
