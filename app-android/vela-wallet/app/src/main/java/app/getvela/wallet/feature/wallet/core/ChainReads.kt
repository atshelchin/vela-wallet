package app.getvela.wallet.feature.wallet.core

import org.json.JSONObject

/**
 * Spec 111: the reads the Ethereum-first wallet makes, carried — never judged.
 *
 * Two callers. The sign-in machine asks for one `ChainRead` at a time (the
 * wallet's key set on Ethereum, a legacy wallet's record in the registry
 * contract on Gnosis) and is handed the core's `ChainAnswer` back. And every
 * submit path asks for the account's activation — `eth_getCode` on chain 1 —
 * whose meaning is the core's (`activationFromCode`), never decided here.
 *
 * ```text
 *   ChainRead{get_code|call} ─► pool.call(chain, eth_getCode|eth_call, latest)
 *        Body{result}  ─► {type:"ok", result}
 *        Body{error}   ─► {type:"error", message}
 *        anything else ─► {type:"unreachable"}
 * ```
 */
object ChainReads {
    /** Ethereum mainnet — where a wallet is activated, and whose state is its configuration (D3). */
    const val ACTIVATION_CHAIN_ID = 1

    /** One `ChainRead` through [call] (the pool's), as the core's `ChainAnswer`. Never throws. */
    suspend fun read(
        chainId: Int,
        read: JSONObject,
        call: suspend (chainId: Int, method: String, params: List<Any?>) -> RpcResult?,
    ): JSONObject {
        val (method, params) = when (read.optString("type")) {
            "get_code" -> "eth_getCode" to listOf<Any?>(read.optString("address"), "latest")
            "call" -> "eth_call" to listOf<Any?>(
                JSONObject().put("to", read.optString("to")).put("data", read.optString("data")),
                "latest",
            )
            else -> return unreachable()
        }
        val answer = try {
            call(chainId, method, params)
        } catch (error: Throwable) {
            if (error is kotlinx.coroutines.CancellationException) throw error
            null
        }
        return answerOf(answer)
    }

    /** What the pool came back with, said as the core's `ChainAnswer`. */
    fun answerOf(answer: RpcResult?): JSONObject {
        val body = (answer as? RpcResult.Body)?.json ?: return unreachable()
        body.optJSONObject("error")?.let { error ->
            return JSONObject().put("type", "error").put("message", error.optString("message"))
        }
        if (!body.has("result") || body.isNull("result")) return unreachable()
        val result = body.optString("result")
        if (!result.startsWith("0x") && !result.startsWith("0X")) return unreachable()
        return JSONObject().put("type", "ok").put("result", result)
    }

    /**
     * The account's activation, the core's wire name (`active` |
     * `not_active` | `unknown`): `active` straight from the record when it is
     * cached there ([cachedActive]), otherwise `eth_getCode` on Ethereum
     * through [call], mapped by the core (`activationFromCode`).
     */
    suspend fun activation(
        address: String,
        cachedActive: Boolean,
        call: suspend (chainId: Int, method: String, params: List<Any?>) -> RpcResult?,
    ): String {
        if (cachedActive) return ACTIVE
        val answer = read(ACTIVATION_CHAIN_ID, JSONObject().put("type", "get_code").put("address", address), call)
        val code = answer.takeIf { it.optString("type") == "ok" }?.optString("result")
        return runCatching { uniffi.vela_core_uniffi.activationFromCode(code) }.getOrDefault(UNKNOWN)
    }

    /** Is this stored account record cached as active (`"activated": true`)? Anything else is "not known". */
    fun cachedActive(accountJson: String?): Boolean =
        accountJson?.let { runCatching { JSONObject(it).optBoolean("activated", false) }.getOrDefault(false) } ?: false

    const val ACTIVE = "active"
    const val NOT_ACTIVE = "not_active"
    const val UNKNOWN = "unknown"

    private fun unreachable(): JSONObject = JSONObject().put("type", "unreachable")
}
