package app.getvela.wallet.feature.onboarding.core

import app.getvela.wallet.core.diagnostics.VelaLog
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import org.json.JSONArray
import org.json.JSONObject

/**
 * §37 (review 1-7): ask the CHAIN whether the account at an address that a key
 * signs for is the group the legacy registry contract holds for that key
 * (`registry_resolve::confirm_step`, Gnosis only since spec 111 D6). The walk
 * is the core's; this only carries its `eth_call`s to [ethCall] and hands the
 * answers back. Never throws: a walk that could not finish is
 * [IDENTITY_UNCONFIRMED], asked again later.
 *
 * Spec 111: what is left of the registry client — no index, no writes, a
 * read-only walk over the contract.
 */
class IdentityConfirm(
    /** The RAW `result` hex, or `null` when that chain did not answer. */
    private val ethCall: suspend (chainId: Int, to: String, data: String) -> String?,
    private val step: (publicKeyHex: String, address: String, answersJson: String) -> String =
        { key, address, answers -> uniffi.vela_core_uniffi.registryResolveConfirmStep(key, address, answers) },
) {
    suspend fun confirm(publicKeyHex: String, address: String): IdentityCheck {
        val answers = JSONArray()
        repeat(MAX_ROUNDS) {
            val next = runCatching { JSONObject(step(publicKeyHex, address, answers.toString())) }
                .getOrElse { return IdentityCheck(IDENTITY_UNCONFIRMED, VERIFIED_BY_NONE) }
            if (next.optString("type") != "ask") {
                val check = IdentityCheck(
                    identity = next.optString("identity").ifBlank { IDENTITY_UNCONFIRMED },
                    verifiedBy = next.optString("verified_by").ifBlank { VERIFIED_BY_NONE },
                )
                VelaLog.event("registry", "Confirm", "identity" to check.identity, "verified_by" to check.verifiedBy)
                return check
            }
            val requests = next.optJSONArray("requests") ?: JSONArray()
            coroutineScope {
                (0 until requests.length()).map { i ->
                    val request = requests.getJSONObject(i)
                    async {
                        // Only eth_call is asked here; anything else is not read.
                        val body: String? = if (request.optString("type") == "eth_call") {
                            runCatching { ethCall(request.optInt("chain_id"), request.optString("to"), request.optString("data")) }
                                .getOrElse { if (it is kotlinx.coroutines.CancellationException) throw it; null }
                        } else {
                            null
                        }
                        JSONObject().put("id", request.optString("id")).put("outcome", if (body != null) "ok" else "failed").put("body", body ?: JSONObject.NULL)
                    }
                }.awaitAll()
            }.forEach(answers::put)
        }
        return IdentityCheck(IDENTITY_UNCONFIRMED, VERIFIED_BY_NONE)
    }

    private companion object {
        /** A walk is a handful of rounds; this only stops a contract bug from spinning. */
        const val MAX_ROUNDS = 16
    }
}

/** `VerifiedBy::None`: nobody vouched for the answer. */
const val VERIFIED_BY_NONE = "none"

/** `registry_resolve::Identity`, as the core writes it. */
const val IDENTITY_CONFIRMED = "confirmed"
const val IDENTITY_UNCONFIRMED = "unconfirmed"
const val IDENTITY_REFUTED = "refuted"

/** The confirm walk's `Done`: what the chain said of the account, and who said it. */
data class IdentityCheck(val identity: String, val verifiedBy: String)
