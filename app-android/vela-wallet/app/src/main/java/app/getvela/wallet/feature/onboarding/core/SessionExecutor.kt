package app.getvela.wallet.feature.onboarding.core

import app.getvela.wallet.core.crux.Wire
import kotlinx.serialization.json.JsonElement
import org.json.JSONArray
import org.json.JSONObject

/**
 * The session machine's seven operations.
 *
 * A separate vocabulary from onboarding's, and a separate executor, because
 * the session machine is **app-resident** — one per process, outliving every
 * screen — while an onboarding core exists only for the length of a flow.
 *
 * Typed ([SessionOperation] → [SessionShellResult], `SessionWire.kt`) and so
 * exhaustive by the compiler: it used to be a `when` over strings, outside
 * `CoreWireDriftTest`, and an operation could reach it that nobody handled.
 *
 * The writes are best effort by contract: the session is already in the state
 * the write was meant to record, and a failed write cannot put it back. That is
 * why so many branches below discard their error — deliberately, and only where
 * the contract says the shell swallows it.
 *
 * Spec 111: the registry outbox and its landing watch are gone with the index
 * — a wallet's keys reach Ethereum with its activation, which is an ordinary
 * send — so there is nothing left here that talks to a network.
 */
class SessionExecutor(
    private val store: AccountStore,
) {

    suspend fun perform(operation: SessionOperation): SessionShellResult = when (operation) {
        SessionOperation.LoadAccounts -> try {
            SessionShellResult.AccountsLoaded(elements(store.loadAccounts()))
        } catch (error: Throwable) {
            if (error is kotlinx.coroutines.CancellationException) throw error
            SessionShellResult.AccountsUnavailable
        }

        SessionOperation.LoadActiveIndex ->
            SessionShellResult.ActiveIndexLoaded(runCatching { store.loadActiveIndex() }.getOrDefault(0))

        // A best-effort write-back (a migration, or spec 111's cached
        // activation). If it fails, the in-memory correction still stands.
        is SessionOperation.SaveAccount -> {
            runCatching { store.saveAccount(JSONObject(operation.account.toString())) }
            SessionShellResult.AccountSaved
        }

        is SessionOperation.SaveActiveIndex -> {
            runCatching { store.saveActiveIndex(operation.index) }
            SessionShellResult.ActiveIndexSaved
        }

        is SessionOperation.RemoveAccount -> {
            runCatching { store.removeAccountAtAddress(operation.address) }
            SessionShellResult.AccountRemoved
        }

        SessionOperation.ClearSignedInWallet -> {
            runCatching { store.clearSignedInWallet() }
            SessionShellResult.SignedInWalletCleared
        }

        // A no-op wherever no extension exists, which is every Android: the
        // account snapshot the Safari extension reads is an iOS artifact.
        // Answered rather than skipped, because the core is waiting for the
        // ack and would otherwise never leave the sign-out.
        SessionOperation.ClearExtensionCache -> SessionShellResult.ExtensionCacheCleared
    }

    companion object {
        /** Every session operation's wire name — the mirror's, by the drift gate. */
        val OPERATIONS: List<String> = listOf(
            "load_accounts",
            "load_active_index",
            "save_account",
            "save_active_index",
            "remove_account",
            "clear_signed_in_wallet",
            "clear_extension_cache",
        )

        private fun elements(array: JSONArray): List<JsonElement> =
            (0 until array.length()).map { index ->
                val value = array.opt(index)
                if (value == null || value == JSONObject.NULL) {
                    kotlinx.serialization.json.JsonNull
                } else {
                    Wire.json.parseToJsonElement(
                        when (value) {
                            is JSONObject, is JSONArray -> value.toString()
                            else -> JSONObject.quote(value.toString())
                        },
                    )
                }
            }

        /**
         * The session's own failure for an operation whose answer the core
         * refused (spec 048) — the web's `sessionFailure`, variant for variant:
         * a list that cannot be read is `accounts_unavailable` (→ onboarding),
         * never an onboarding-shaped `storage_failed` the session machine would
         * refuse a second time and leave the route on `loading`.
         */
        fun failure(operation: SessionOperation, error: Throwable): SessionShellResult = when (operation) {
            SessionOperation.LoadAccounts -> SessionShellResult.AccountsUnavailable
            SessionOperation.LoadActiveIndex -> SessionShellResult.ActiveIndexLoaded(0)
            is SessionOperation.SaveAccount -> SessionShellResult.AccountSaved
            is SessionOperation.SaveActiveIndex -> SessionShellResult.ActiveIndexSaved
            is SessionOperation.RemoveAccount -> SessionShellResult.AccountRemoved
            SessionOperation.ClearSignedInWallet -> SessionShellResult.SignedInWalletCleared
            SessionOperation.ClearExtensionCache -> SessionShellResult.ExtensionCacheCleared
        }

        /** [failure] over the driver's JSON; an operation this build has no name for keeps the route off `loading`. */
        fun escapedFailure(operation: JSONObject, error: Throwable): String {
            val result = runCatching {
                failure(Wire.json.decodeFromString(SessionOperation.serializer(), operation.toString()), error)
            }.getOrDefault(SessionShellResult.AccountsUnavailable)
            return Wire.json.encodeToString(SessionShellResult.serializer(), result)
        }
    }
}
