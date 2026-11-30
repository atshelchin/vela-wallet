package app.getvela.wallet.feature.elume

import androidx.compose.runtime.Immutable
import app.getvela.wallet.core.i18n.VelaStrings
import uniffi.vela_core_uniffi.elumeExplainedRisk

/** One of Elume's lines as drawn: Elume's text, Elume's grade in Elume's word for it. */
@Immutable
data class ElumeViewLine(val text: String, val grade: String, val gradeLabel: String)

/** "Read it on Elume": the hand-off link, which runs in the browser and costs nothing. */
@Immutable
data class ElumeReadLink(val label: String, val url: String)

/**
 * Spec 110 I2 — what the explained block draws, from where it stands.
 *
 * **Folded so the short sheet stays short** (B34). On the form the block is
 * at most one quiet line: the offer to sign in ("Explain with Elume", with
 * the one-line notice of what Elume will see), or, once, that Elume explains
 * the request when SignThis opens. Its words appear where the person sees
 * them beside SignThis — on Android the wait the sheet gives way to (seen when
 * the person comes back from SignThis's tab) and the code screen of an account
 * that signs on a computer: Elume's plain paragraph open, its other lines (at
 * most three) behind one closed "More from Elume", each with its grade, and
 * "Read it on Elume". What Elume says to watch is a line of its own, Elume's,
 * which holds nothing.
 */
@Immutable
sealed interface ElumeBlockView {
    /** The form, signed out: the one offer, and what Elume will see. */
    data class Offer(val action: String, val note: String, val busy: Boolean, val failed: String?) : ElumeBlockView

    /** One quiet line: just signed in (the form), or signing in (the wait). */
    data class Note(val text: String) : ElumeBlockView

    /** The wait: asked, not answered. */
    data class Waiting(val text: String) : ElumeBlockView

    /** Elume's words, Elume's grades. */
    data class Shown(
        val says: String,
        val plain: ElumeViewLine?,
        val lines: List<ElumeViewLine>,
        val more: String,
        val warning: String?,
        val caution: Boolean,
        val read: ElumeReadLink,
    ) : ElumeBlockView

    /** No words: a line, and the free link out. */
    data class Link(val text: String?, val read: ElumeReadLink) : ElumeBlockView
}

object ElumeBlocks {
    /** The corpus's own words for the block and the settings row (`componentsUi.signing.elume.*`). */
    const val KEYS = "componentsUi.signing.elume"

    fun key(leaf: String) = "$KEYS.$leaf"

    enum class Surface {
        /** The sheet's form, or the send's confirm, before the press. */
        Form,

        /** While SignThis has the request: the wait, or the code screen. */
        Status,
    }

    data class Input(
        val surface: Surface,
        val signedIn: Boolean,
        val signingIn: Boolean,
        val failed: Boolean = false,
        val justSignedIn: Boolean = false,
        val waiting: Boolean = false,
        val outcome: ElumeOutcome? = null,
    )

    private fun gradeKey(grade: String) = when (grade) {
        "fact" -> "gradeFact"
        "simulation" -> "gradeSimulation"
        "inference" -> "gradeInference"
        "claim" -> "gradeClaim"
        else -> "gradeInconclusive"
    }

    private fun line(l: ElumeLine, s: VelaStrings) = ElumeViewLine(l.text, l.grade, s.t(key(gradeKey(l.grade))))

    /** The block, or nothing. */
    fun view(input: Input, s: VelaStrings): ElumeBlockView? {
        val t = { leaf: String -> s.t(key(leaf)) }
        if (input.surface == Surface.Form) {
            if (input.signingIn) return ElumeBlockView.Offer(t("signingIn"), t("privacy"), busy = true, failed = null)
            if (input.signedIn) return if (input.justSignedIn) ElumeBlockView.Note(t("armed")) else null
            return ElumeBlockView.Offer(t("explain"), t("privacy"), busy = false, failed = if (input.failed) t("signInFailed") else null)
        }
        // On Android the sign-in's own signature goes through the same wait:
        // it says which signature this is.
        if (input.signingIn) return ElumeBlockView.Note(t("signingIn"))
        if (input.waiting) return ElumeBlockView.Waiting(t("waiting"))
        val read = { url: String -> ElumeReadLink(t("read"), url) }
        return when (val outcome = input.outcome ?: return null) {
            is ElumeOutcome.Shown -> {
                val risk = elumeExplainedRisk("normal", outcome.warnings.coerceAtLeast(0).toUInt())
                ElumeBlockView.Shown(
                    says = t("says"),
                    plain = outcome.plain?.let { line(it, s) },
                    lines = outcome.lines.map { line(it, s) },
                    more = t("more"),
                    warning = if (outcome.warnings > 0) t("watch") else null,
                    caution = risk == "caution" || risk == "danger",
                    read = read(outcome.handoff),
                )
            }
            is ElumeOutcome.Nothing -> ElumeBlockView.Link(t("nothing"), read(outcome.handoff))
            is ElumeOutcome.Payment -> ElumeBlockView.Link(t(if (outcome.reason == "no_points") "noPoints" else "noPlan"), read(outcome.handoff))
            is ElumeOutcome.SignIn -> ElumeBlockView.Link(t("signedOut"), read(outcome.handoff))
            is ElumeOutcome.SignedOut -> ElumeBlockView.Link(null, read(outcome.handoff))
            // A fingerprint that does not match, and every quiet ending: nothing.
            ElumeOutcome.Mismatch, ElumeOutcome.Quiet -> null
        }
    }

    /**
     * The form's line for [account] (the sheet's or the send's): the offer
     * only once SignThis can be opened ([opens]: the sign-in is a SignThis
     * signature), or while that account's sign-in runs.
     */
    fun formView(link: ElumeLink, account: String, opens: Boolean, s: VelaStrings): ElumeBlockView? {
        val now = link.state.value
        val same = { who: String? -> who != null && who.equals(account, ignoreCase = true) }
        if (account.isBlank() || (!opens && !same(now.signingIn))) return null
        return view(
            Input(
                surface = Surface.Form,
                signedIn = link.signedIn(account),
                signingIn = same(now.signingIn),
                failed = same(now.failedFor),
                justSignedIn = same(now.justSignedIn),
            ),
            s,
        )
    }

    /**
     * The wait's (or the code screen's) block for the SignThis card whose
     * request's `expect` is [expect]: Elume's explanation of exactly that
     * request, or — the card being the sign-in's own — that it signs in.
     */
    fun statusView(link: ElumeLink, expect: String?, s: VelaStrings): ElumeBlockView? {
        val signing = link.state.value.signingIn != null
        val explained = link.explain.of(expect)
        if (!signing && explained == null) return null
        return view(
            Input(
                surface = Surface.Status,
                signedIn = false,
                signingIn = signing,
                waiting = explained?.waiting == true,
                outcome = explained?.outcome,
            ),
            s,
        )
    }

    /** The settings row's summary: the plan and points Elume reports. */
    fun summary(signedIn: Boolean, disconnected: Boolean, account: ElumeAccountView?, s: VelaStrings): String {
        val t = { leaf: String -> s.t(key(leaf)) }
        if (!signedIn) return if (disconnected) t("settingsDisconnected") else t("settingsOff")
        if (account == null) return t("settingsOn")
        val plan = account.plan?.let { s.t(key("settingsPlan"), mapOf("plan" to it)) } ?: t("settingsNoPlan")
        return account.pointsLeft?.let { "$plan · ${s.t(key("settingsPoints"), mapOf("points" to it.toString()))}" } ?: plan
    }
}

/** The account's Elume row in Settings (B39): shown once it is signed in, or just disconnected. */
@Immutable
data class ElumeRowModel(
    val title: String,
    val summary: String,
    /** "Manage on Elume" and "Disconnect" — only while signed in. */
    val manage: String?,
    val disconnect: String?,
    val busy: Boolean = false,
    val manageUrl: String = "",
)
