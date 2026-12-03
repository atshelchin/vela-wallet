package app.getvela.wallet

import app.getvela.wallet.core.i18n.I18nRuntime
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.onboarding.core.CreateView
import app.getvela.wallet.feature.onboarding.core.KeyBackup
import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * Spec 110 ("The other way to use AirKeys"): a passkey AirKeys made is shown
 * as what it is. The core says how a key survives a lost device
 * (`CreateKeyRow.backup`: synced, device-bound, or recovered from its
 * provider's recovery phrase) and, for a wallet whose only key is of the last
 * kind, the one sentence the key list carries (`CreateView.sole_key_note`).
 * This shell decodes both and draws the words for them — never "Cloud-synced"
 * for a key that is synced nowhere.
 */
class AirKeysKeyBackupTest {
    private val strings: VelaStrings by lazy { stringsIn("en") }

    private fun stringsIn(tag: String): VelaStrings {
        val root = System.getProperty("vela.repo.root") ?: error("vela.repo.root not set — run via Gradle (testOptions wires it)")
        return I18nRuntime { t -> File(root, "assets/i18n/$t.json").readBytes() }.apply { initialize(tag) }
    }

    private fun key(synced: Boolean, syncedKnown: Boolean, backup: String?): JSONObject = JSONObject()
        .put("name", "Everyday wallet")
        .put("authenticator_attachment", "cross-platform")
        .put("transports", "")
        .put("confirmed", true)
        .put("synced", synced)
        .put("synced_known", syncedKnown)
        .put("aaguid", "64f0777a-f0b6-4091-890c-dfa2058e27b6")
        .put("provider_name", "AirKeys")
        .put("method", "security_key")
        .put("kind", "security_key")
        .apply { if (backup != null) put("backup", backup) }

    private fun view(vararg keys: JSONObject, note: String? = null): CreateView = CreateView.from(
        JSONObject()
            .put("stage", "add_keys")
            .put("submit_label", "create")
            .put("keys", org.json.JSONArray().apply { keys.forEach { put(it) } })
            .apply { if (note != null) put("sole_key_note", note) },
    )

    @Test
    fun `the row's badge is the core's backup, in three words`() {
        val airkeys = view(key(true, true, "recovery_phrase"), note = "onboarding.create.solePhraseKeyNote")
        val row = airkeys.keys.single()
        assertEquals(KeyBackup.RecoveryPhrase, row.shownBackup)
        assertEquals("Recoverable by phrase", strings.t(row.shownBackup!!.badgeKey))
        assertEquals("可用助记词恢复", stringsIn("zh").t(row.shownBackup!!.badgeKey))
        assertEquals(KeyBackup.Synced, view(key(true, true, "synced")).keys.single().shownBackup)
        assertEquals(KeyBackup.DeviceBound, view(key(false, true, "device_bound")).keys.single().shownBackup)
        assertEquals("Cloud-synced", strings.t(KeyBackup.Synced.badgeKey))
        assertEquals("Device-bound", strings.t(KeyBackup.DeviceBound.badgeKey))
    }

    @Test
    fun `nobody can vouch for an answer - no badge, and a core without backup keeps its two words`() {
        assertNull(view(key(true, false, null)).keys.single().shownBackup)
        assertEquals(KeyBackup.Synced, view(key(true, true, null)).keys.single().shownBackup)
        assertEquals(KeyBackup.DeviceBound, view(key(false, true, null)).keys.single().shownBackup)
    }

    @Test
    fun `the sole key's sentence is the core's, with its provider`() {
        val airkeys = view(key(true, true, "recovery_phrase"), note = "onboarding.create.solePhraseKeyNote")
        assertEquals("onboarding.create.solePhraseKeyNote", airkeys.soleKeyNote)
        assertEquals(
            "This key is restored from its AirKeys recovery phrase, so keep that phrase safe.",
            strings.t(airkeys.soleKeyNote!!, mapOf("provider" to airkeys.keys[0].providerName)),
        )
        assertNull(view(key(true, true, "synced")).soleKeyNote)
    }
}
