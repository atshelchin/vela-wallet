package app.getvela.wallet.feature.onboarding.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

/**
 * The session machine's wire (`vela_core::app::session`), as kotlinx sealed
 * hierarchies — so [SessionExecutor]'s `when` is exhaustive by the compiler,
 * and `CoreWireDriftTest` holds every variant against the generated mirror
 * (`SessionOperation.ts`, `SessionShellResult.ts`, `SessionEvent.ts`).
 *
 * It used to be hand-built `org.json`, outside the gate: an operation could
 * arrive that nobody had a branch for, and the executor threw. A new core
 * variant is now a compile error here or a failing test, not a sign-in that
 * never finishes.
 *
 * The account records cross VERBATIM ([JsonObject] / [JsonElement]): the core
 * owns their shape (`Account`), and a field-by-field copy here is exactly how a
 * wallet's `keys` were once dropped.
 */
@Serializable
sealed class SessionOperation {
    @Serializable
    @SerialName("load_accounts")
    data object LoadAccounts : SessionOperation()

    @Serializable
    @SerialName("load_active_index")
    data object LoadActiveIndex : SessionOperation()

    @Serializable
    @SerialName("save_account")
    data class SaveAccount(val account: JsonObject) : SessionOperation()

    @Serializable
    @SerialName("save_active_index")
    data class SaveActiveIndex(val index: Int) : SessionOperation()

    @Serializable
    @SerialName("clear_signed_in_wallet")
    data object ClearSignedInWallet : SessionOperation()

    @Serializable
    @SerialName("remove_account")
    data class RemoveAccount(val address: String) : SessionOperation()

    @Serializable
    @SerialName("clear_extension_cache")
    data object ClearExtensionCache : SessionOperation()

}

@Serializable
sealed class SessionShellResult {
    @Serializable
    @SerialName("accounts_loaded")
    data class AccountsLoaded(val accounts: List<JsonElement> = emptyList()) : SessionShellResult()

    @Serializable
    @SerialName("accounts_unavailable")
    data object AccountsUnavailable : SessionShellResult()

    @Serializable
    @SerialName("active_index_loaded")
    data class ActiveIndexLoaded(val index: Int) : SessionShellResult()

    @Serializable
    @SerialName("account_saved")
    data object AccountSaved : SessionShellResult()

    @Serializable
    @SerialName("account_removed")
    data object AccountRemoved : SessionShellResult()

    @Serializable
    @SerialName("active_index_saved")
    data object ActiveIndexSaved : SessionShellResult()

    @Serializable
    @SerialName("signed_in_wallet_cleared")
    data object SignedInWalletCleared : SessionShellResult()

    @Serializable
    @SerialName("extension_cache_cleared")
    data object ExtensionCacheCleared : SessionShellResult()

}

/** What the shell tells the session. `mode` / `venue` are the core's own objects, forwarded untouched. */
@Serializable
sealed class SessionEvent {
    @Serializable
    @SerialName("boot")
    data object Boot : SessionEvent()

    @Serializable
    @SerialName("switch_account")
    data class SwitchAccount(val index: Int) : SessionEvent()

    @Serializable
    @SerialName("account_established")
    data class AccountEstablished(val mode: JsonObject) : SessionEvent()

    @Serializable
    @SerialName("remove_account")
    data class RemoveAccount(val index: Int) : SessionEvent()

    @Serializable
    @SerialName("signing_venue_chosen")
    data class SigningVenueChosen(val address: String, val venue: JsonObject) : SessionEvent()

    @Serializable
    @SerialName("sign_out")
    data object SignOut : SessionEvent()

    @Serializable
    @SerialName("sign_out_confirmed")
    data object SignOutConfirmed : SessionEvent()

    @Serializable
    @SerialName("sign_out_dismissed")
    data object SignOutDismissed : SessionEvent()

    /**
     * Spec 111: what this shell learned of the account at [address]'s
     * activation on Ethereum (`active` | `not_active` | `unknown`, the core's
     * wire names). `active` is cached on the account record for good — the
     * core re-saves it; anything else changes nothing.
     */
    @Serializable
    @SerialName("activation_known")
    data class ActivationKnown(val address: String, val activation: String) : SessionEvent()

}

/**
 * `SessionUnrecoverable` — spec 111: a multi-key wallet on this device not
 * known to be active on Ethereum. No other device can add it until it is
 * activated, so a screen that could lose it names it.
 */
@Serializable
data class SessionUnrecoverable(
    val name: String = "",
    val address: String = "",
)
