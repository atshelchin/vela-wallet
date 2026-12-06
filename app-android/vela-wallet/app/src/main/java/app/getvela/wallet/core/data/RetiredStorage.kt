package app.getvela.wallet.core.data

import app.getvela.wallet.core.diagnostics.VelaLog
import uniffi.vela_core_uniffi.storageIsRetiredKey

/**
 * The stored keys of features Vela no longer has — the address book, the
 * dApp browser's history and explore list (spec 111) — deleted on sight.
 * Which keys those are is the core's (`storage_is_retired_key`); this only
 * finds them and removes them. Nothing reads them any more, so keeping them
 * would be keeping a person's data for no purpose.
 */
object RetiredStorage {
    /** Delete every retired key [store] holds; how many went. Best effort: a failure is retried next launch. */
    suspend fun sweep(store: KeyValueStore): Int {
        val retired = runCatching { store.allKeys() }.getOrDefault(emptyList())
            .filter { key -> runCatching { storageIsRetiredKey(key) }.getOrDefault(false) }
        if (retired.isEmpty()) return 0
        val removed = runCatching { store.remove(*retired.toTypedArray()) }.getOrDefault(false)
        VelaLog.event("storage.retired", "swept", "keys" to retired.size, "removed" to removed)
        return if (removed) retired.size else 0
    }
}
