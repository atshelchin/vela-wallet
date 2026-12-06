package app.getvela.wallet

import app.getvela.wallet.core.crux.Wire
import app.getvela.wallet.feature.wallet.core.ChainReads
import app.getvela.wallet.feature.wallet.core.GateView
import app.getvela.wallet.feature.wallet.core.RpcResult
import java.io.File
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Spec 111 step 6: the shared activation vectors
 * (`rust/crates/vela-core/tests/vectors/activation.json`, the core's
 * `activation_vectors.rs`) replayed through THIS shell's bindings — the
 * activation from a code read, the submit gate, the refusal a screen draws,
 * the home card's facts and the activation's one call. And the reads this
 * shell feeds them: a code answer goes through [ChainReads] exactly as the
 * vector's `code` does, and a gate view decodes as this shell's [GateView].
 */
class ActivationVectorsTest {

    private val vectors = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"), "rust/crates/vela-core/tests/vectors")

    private fun json(text: String?): Any = text?.let { if (it.trim().startsWith("{")) JSONObject(it).toMap() else it } ?: JSONObject.NULL

    private fun JSONObject.toMap(): Map<String, Any?> = keys().asSequence().associateWith { key -> opt(key).let { if (it == JSONObject.NULL) null else it } }

    private fun expected(value: Any?): Any = when (value) {
        is JSONObject -> value.toMap()
        null -> JSONObject.NULL
        else -> value
    }

    @Test
    fun the_activation_vectors_hold_through_the_kotlin_bindings() {
        val cases = JSONObject(File(vectors, "activation.json").readText()).getJSONArray("cases")
        assertTrue(cases.length() >= 20)
        val seen = mutableSetOf<String>()
        for (i in 0 until cases.length()) {
            val case = cases.getJSONObject(i)
            val input = case.getJSONObject("input")
            val name = case.getString("name")
            fun s(key: String): String? = if (input.isNull(key)) null else input.optString(key).takeIf { input.has(key) }
            val chain = input.optLong("chain_id").toUInt()
            val fn = case.getString("fn")
            seen += fn
            val got: Any = when (fn) {
                "activation_from_code" -> uniffi.vela_core_uniffi.activationFromCode(s("code"))
                "submit_gate" -> json(uniffi.vela_core_uniffi.activationSubmitGate(chain, s("activation").orEmpty()))
                "gate_view" -> json(uniffi.vela_core_uniffi.activationGateView(chain, s("activation").orEmpty()))
                "activate_card" -> json(uniffi.vela_core_uniffi.activateCard(s("activation").orEmpty(), s("address").orEmpty(), s("fee_wei"), s("balance_wei")))
                "activation_call" -> json(uniffi.vela_core_uniffi.activationCall(s("address").orEmpty()))
                else -> error("$name: a function this replay does not know: $fn")
            }
            assertEquals(name, expected(case.opt("expect")), got)
            // A refusal a screen draws reads as this shell's wire type, field for field.
            if (fn == "gate_view" && got is Map<*, *>) {
                val view = Wire.json.decodeFromString(GateView.serializer(), uniffi.vela_core_uniffi.activationGateView(chain, s("activation").orEmpty())!!)
                assertEquals(name, got["reason_key"], view.reason_key)
                assertEquals(name, got["way_forward_key"], view.way_forward_key)
                assertEquals(name, got["retry"], view.retry)
            }
        }
        assertEquals(setOf("activation_from_code", "submit_gate", "gate_view", "activate_card", "activation_call"), seen)
    }

    /** The code read this shell makes answers the core as the vectors' `code` does. */
    @Test
    fun a_code_read_through_this_shell_lands_where_the_vectors_say() = runBlocking {
        val cases = JSONObject(File(vectors, "activation.json").readText()).getJSONArray("cases")
        for (i in 0 until cases.length()) {
            val case = cases.getJSONObject(i)
            if (case.getString("fn") != "activation_from_code") continue
            val input = case.getJSONObject("input")
            val code = if (input.isNull("code")) null else input.getString("code")
            val read = ChainReads.activation("0x762EdA60D3B68755c271D608644650278f88329F", cachedActive = false) { _, _, _ ->
                code?.let { RpcResult.Body(JSONObject().put("result", it)) }
            }
            assertEquals(case.getString("name"), case.getString("expect"), read)
        }
    }
}
