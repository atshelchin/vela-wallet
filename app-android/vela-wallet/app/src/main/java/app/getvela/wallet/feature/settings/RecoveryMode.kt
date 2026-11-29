package app.getvela.wallet.feature.settings

import app.getvela.wallet.core.data.KeyValueStore
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import uniffi.vela_core_uniffi.recoveryMode
import uniffi.vela_core_uniffi.recoveryModeKey
import uniffi.vela_core_uniffi.recoveryRpId

/**
 * Spec 110 D14, D15: Recovery mode — a setting of this installation, off by
 * default, turned on by hand, with one rpId (`getvela.app` unless the person
 * sets another). While it is on, everything the app does with a passkey for
 * that rpId it does itself, through the core's own authenticator (a phone by
 * hybrid, a security key over USB), never through the system's passkey API,
 * and never through SignThis.
 *
 * What is the core's: what the stored value means (`recoveryMode`: only a
 * domain as the core writes it turns it on), whether a typed rpId is one
 * (`recoveryRpId`), and where each signature goes (`signingRouteNative`,
 * `ceremonyRouteNative`). What is here: the stored value (the app's own
 * DataStore, which nothing but this app can write), and the screen's open
 * state. Nothing but the person's own switch writes it: no count, no
 * failure, no request.
 */
object RecoveryMode {
    @Volatile private var store: KeyValueStore? = null

    /** The value as stored (the core's routes read it as it is). */
    @Volatile var stored: String? = null
        private set

    private val _rpId = MutableStateFlow<String?>(null)

    /** The rpId the mode signs for, or `null` while it is off. */
    val rpId: StateFlow<String?> = _rpId

    /** Whether the setting's own screen is up (Settings, the first screen, a failure's reminder). */
    val screenOpen = MutableStateFlow(false)

    val isOn: Boolean get() = _rpId.value != null

    /** Read what is stored; the app calls this once at start, before any screen asks. */
    suspend fun load(store: KeyValueStore) {
        this.store = store
        set(runCatching { store.read(recoveryModeKey()) }.getOrNull())
    }

    /**
     * Turn it on for [typed] — the core says whether it is a domain. `null`
     * when stored; else the refusal's corpus key.
     */
    suspend fun turnOn(typed: String): String? {
        val read = recoveryRpId(typed)
        val rp = read.rpId ?: return INVALID
        val target = store ?: return INVALID
        if (!target.write(recoveryModeKey(), rp)) return INVALID
        set(rp)
        return null
    }

    suspend fun turnOff() {
        store?.remove(recoveryModeKey())
        set(null)
    }

    /** The setting as a board or a test pins it (memory only). */
    fun setForBoard(value: String?) = set(value)

    private fun set(value: String?) {
        stored = value
        _rpId.value = recoveryMode(value)
    }

    fun open() {
        screenOpen.value = true
    }

    fun close() {
        screenOpen.value = false
    }

    const val INVALID = "componentsUi.signing.signthis.modeRpInvalid"
}
