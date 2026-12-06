package app.getvela.wallet.feature.signing.core

import app.getvela.wallet.core.net.VelaHttp
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject

/**
 * The `clear_signing` machine's arms (spec 044 T030; the desktop's
 * `executor/clear_signing.rs`): selector candidates from openchain then 4byte
 * (cached), a routed `eth_call` with the one distinction the core cannot
 * re-derive (answered / REVERTED / could not ask), the clock, a timer.
 *
 * A published descriptor (`/erc7730/...`) is answered "none" at once: the
 * chain-data service that served them is gone (spec 111), and the core falls
 * back to its built-in and standard decoding.
 */
class ClearExecutor(
    /** `eth_call` through the pool: `(result, reverted)` — `(null, true)` is a revert, `(null, false)` no answer. */
    private val ethCall: suspend (chainId: Int, to: String, data: String) -> Pair<String?, Boolean>,
    /** `eth_getCode` through the pool, the raw code; `null` = no answer (cs-13). */
    private val getCode: suspend (chainId: Int, address: String) -> String? = { _, _ -> null },
) {
    private val selectorCache = HashMap<String, List<String>>()

    suspend fun perform(operation: ClearOperation): ClearShellResult = when (operation) {
        is ClearOperation.HttpGet -> ClearShellResult.DescriptorFetched(operation.path, null)
        is ClearOperation.RpcEthCall -> {
            val (result, reverted) = ethCall(operation.chain_id, operation.to, operation.data)
            ClearShellResult.RpcAnswer(operation.probe, operation.chain_id, operation.to, result, rpc_error = result == null && reverted)
        }
        is ClearOperation.SelectorDbLookup -> ClearShellResult.SelectorCandidates(lookupSelector(operation.selector))
        is ClearOperation.Timer -> {
            delay(operation.ms.toLong())
            ClearShellResult.TimedOut(operation.token)
        }
        ClearOperation.Now -> ClearShellResult.Clock(System.currentTimeMillis().toDouble())
        // cs-13: the raw code, judged by the core; `null` is "could not ask", never "no code".
        is ClearOperation.RpcGetCode -> ClearShellResult.RpcAnswer(
            probe = ClearProbe.Code,
            chain_id = operation.chain_id,
            to = operation.address,
            result = getCode(operation.chain_id, operation.address),
            rpc_error = false,
        )
    }

    fun neutralAnswer(operation: ClearOperation): ClearShellResult = when (operation) {
        is ClearOperation.HttpGet -> ClearShellResult.DescriptorFetched(operation.path, null)
        is ClearOperation.RpcEthCall -> ClearShellResult.RpcAnswer(operation.probe, operation.chain_id, operation.to, null, false)
        is ClearOperation.SelectorDbLookup -> ClearShellResult.SelectorCandidates()
        is ClearOperation.Timer -> ClearShellResult.TimedOut(operation.token)
        ClearOperation.Now -> ClearShellResult.Clock(System.currentTimeMillis().toDouble())
        is ClearOperation.RpcGetCode -> ClearShellResult.RpcAnswer(ClearProbe.Code, operation.chain_id, operation.address, null, false)
    }

    /** Eight hex digits, or nothing is worth asking about. */
    private fun normaliseSelector(raw: String): String? {
        val hex = raw.removePrefix("0x").lowercase()
        return hex.takeIf { it.length == 8 && it.all { c -> c in '0'..'9' || c in 'a'..'f' } }
    }

    private suspend fun lookupSelector(raw: String): List<String> {
        val selector = normaliseSelector(raw) ?: return emptyList()
        selectorCache[selector]?.let { return it }
        val found = withContext(Dispatchers.IO) {
            fromOpenchain("https://api.openchain.xyz", selector).ifEmpty { fromFourByte(selector) }
        }
        if (found.isNotEmpty()) selectorCache[selector] = found
        return found
    }

    private fun getJson(url: String): String? = runCatching {
        VelaHttp.client.newBuilder().callTimeout(SELECTOR_TIMEOUT_MS, TimeUnit.MILLISECONDS).build()
            .newCall(Request.Builder().url(url).header("accept", "application/json").get().build())
            .execute()
            .use { response -> if (response.isSuccessful) response.body?.string() else null }
    }.getOrNull()

    private fun fromOpenchain(host: String, selector: String): List<String> {
        val body = getJson("$host/signature-database/v1/lookup?function=0x$selector&filter=true") ?: return emptyList()
        val list = runCatching { JSONObject(body).optJSONObject("result")?.optJSONObject("function")?.optJSONArray("0x$selector") }.getOrNull() ?: return emptyList()
        return (0 until list.length()).mapNotNull { list.optJSONObject(it)?.optString("name")?.ifBlank { null } }
    }

    private fun fromFourByte(selector: String): List<String> {
        val body = getJson("https://www.4byte.directory/api/v1/signatures/?hex_signature=0x$selector") ?: return emptyList()
        val results = runCatching { JSONObject(body).optJSONArray("results") }.getOrNull() ?: return emptyList()
        return (0 until results.length()).mapNotNull { results.optJSONObject(it)?.optString("text_signature")?.ifBlank { null } }
            .sortedBy { it.length }
    }

    companion object {
        const val SELECTOR_TIMEOUT_MS = 5_000L
    }
}
