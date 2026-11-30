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
                JSONArray().put("0x" + "Hello from the Android SignThis proof".toByteArray().joinToString("") { "%02x".format(it) }).put(account)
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
        else -> "unknown probe $kind"
      }
    }
}
