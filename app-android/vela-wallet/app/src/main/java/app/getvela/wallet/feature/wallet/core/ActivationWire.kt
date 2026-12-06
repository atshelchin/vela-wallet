package app.getvela.wallet.feature.wallet.core

import kotlinx.serialization.Serializable

/**
 * Spec 111 (B8): the activation gate's refusal, as a screen draws it — the
 * core's `activation::GateView`, carried by the send and dApp-signing views
 * (`gate`). [refusal] is `not_active` or `unknown`; [reason_key] and
 * [way_forward_key] are the corpus keys (`activation.gate.*`); [retry] says
 * whether "Try again" makes sense (only for a read that failed).
 */
@Serializable
data class GateView(
    val refusal: String,
    val reason_key: String,
    val way_forward_key: String,
    val retry: Boolean = false,
)
