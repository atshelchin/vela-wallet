package app.getvela.wallet.core.format

import uniffi.vela_core_uniffi.shortAddress

/**
 * THE short form of an address, on every surface of this app — the header,
 * Settings, Activity, the confirm screen, a sheet, a list: the core's
 * `short_address` (`primitives::short_address`, r11-6, r12-7), its EIP-55
 * case, `0x` and six, `…`, six (`0x88cCA0…266894`).
 *
 * Six and six is the core's decision, not this shell's: a 4+4 look-alike is a
 * 2^32 search for an address-poisoning sender, 6+6 a 2^48 one, and the short
 * form is what a person compares. Every Android place that shortens an
 * address calls this; none keeps its own `take(6)…takeLast(4)` (round 12: the
 * header, Settings, Activity and the confirm still said `0x88cC…6894`, and
 * Activity a lowercase `0x3e9b…692d` beside the sheet's EIP-55 one).
 */
object ShortAddress {
    /** `address` shortened by the core. */
    fun of(address: String): String = shortAddress(address)
}
