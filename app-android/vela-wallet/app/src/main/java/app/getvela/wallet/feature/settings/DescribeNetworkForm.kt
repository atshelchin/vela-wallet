package app.getvela.wallet.feature.settings

import androidx.compose.runtime.Immutable
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.settings.core.NetEvent
import org.json.JSONArray
import org.json.JSONObject

/**
 * Spec 111 (B3 "typed"): a network Vela does not ship, described by the person
 * — chain ID, name, the coin's symbol, an RPC URL and, optionally, an explorer
 * — and handed to the network machine as `ChainDescribed`, which checks it like
 * any other pick (the RPC must answer for the chain, the contracts must be
 * there). Nothing about the network is looked up.
 *
 * The words are the core's (`network_describe_form`), and so is what a field
 * still lacks (`network_describe_issues`, keys under
 * `settingsModals.addNetwork.describe.*`). Those errors are advisory — the
 * wizard keeps its own wording for an RPC that does not answer — and they are
 * said only once the person has tried to send the form ([model]'s
 * `attempted`): a half-typed field is not yet a mistake.
 */
object DescribeNetworkForm {

    /** What has been typed, field by field — the screen's own state. */
    @Immutable
    data class Draft(
        val chainId: String = "",
        val name: String = "",
        val symbol: String = "",
        val rpc: String = "",
        val explorer: String = "",
    ) {
        fun with(field: String, value: String): Draft = when (field) {
            CHAIN_ID -> copy(chainId = value)
            NAME -> copy(name = value)
            SYMBOL -> copy(symbol = value)
            RPC -> copy(rpc = value)
            EXPLORER -> copy(explorer = value)
            else -> this
        }

        fun of(field: String): String = when (field) {
            CHAIN_ID -> chainId
            NAME -> name
            SYMBOL -> symbol
            RPC -> rpc
            EXPLORER -> explorer
            else -> ""
        }
    }

    /** One field as drawn: the core's label, what was typed, and its error once the form was tried. */
    @Immutable
    data class Field(val id: String, val label: String, val value: String, val error: String?, val numeric: Boolean = false)

    @Immutable
    data class Model(
        val title: String,
        val body: String,
        val submit: String,
        val fields: List<Field>,
        /** Every field holds what the core asks of it: `ChainDescribed` may be sent. */
        val ready: Boolean,
    )

    /** The core's field names — `network_admin::DescribeField`. */
    const val CHAIN_ID = "chain_id"
    const val NAME = "name"
    const val SYMBOL = "native_symbol"
    const val RPC = "rpc_url"
    const val EXPLORER = "explorer_url"

    /** What [draft] still lacks, `field → corpus key`, the core's verdict. Unreadable: every field, so nothing is sent on a guess. */
    fun issues(draft: Draft): Map<String, String> {
        val json = runCatching {
            uniffi.vela_core_uniffi.networkDescribeIssues(draft.chainId, draft.name, draft.symbol, draft.rpc, draft.explorer)
        }.getOrNull() ?: return mapOf(CHAIN_ID to "", NAME to "", SYMBOL to "", RPC to "")
        val array = runCatching { JSONArray(json) }.getOrNull() ?: return mapOf(CHAIN_ID to "")
        return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
            .associate { it.optString("field") to it.optString("key") }
    }

    /** The form as drawn: the core's words and labels, and — once [attempted] — each field's error. */
    fun model(draft: Draft, attempted: Boolean, strings: VelaStrings): Model {
        val form = runCatching { JSONObject(uniffi.vela_core_uniffi.networkDescribeForm()) }.getOrDefault(JSONObject())
        val labels = form.optJSONArray("labels")?.let { array ->
            (0 until array.length()).mapNotNull { array.optJSONObject(it) }.map { it.optString("field") to it.optString("key") }
        }.orEmpty().ifEmpty { listOf(CHAIN_ID, NAME, SYMBOL, RPC, EXPLORER).map { it to it } }
        val issues = issues(draft)
        return Model(
            title = strings.t(form.optString("title_key")),
            body = strings.t(form.optString("body_key")),
            submit = strings.t(form.optString("submit_key")),
            fields = labels.map { (field, key) ->
                Field(
                    id = field,
                    label = strings.t(key),
                    value = draft.of(field),
                    error = issues[field]?.takeIf { attempted && it.isNotEmpty() }?.let { strings.t(it) },
                    numeric = field == CHAIN_ID,
                )
            },
            ready = issues.isEmpty(),
        )
    }

    /**
     * The event to send for [draft] — `null` while the core says a field
     * still lacks something, or the chain ID does not read as a number.
     */
    fun event(draft: Draft): NetEvent.ChainDescribed? {
        if (issues(draft).isNotEmpty()) return null
        val chainId = chainIdOf(draft.chainId) ?: return null
        return NetEvent.ChainDescribed(
            chain_id = chainId,
            name = draft.name.trim(),
            native_symbol = draft.symbol.trim(),
            rpc_url = draft.rpc.trim(),
            explorer_url = draft.explorer.trim(),
        )
    }

    /** A chain ID as typed — decimal, or `0x` hex — above 0. */
    internal fun chainIdOf(text: String): Long? {
        val t = text.trim()
        val value = if (t.startsWith("0x", ignoreCase = true)) t.drop(2).toLongOrNull(16) else t.toLongOrNull()
        return value?.takeIf { it > 0 }
    }
}
