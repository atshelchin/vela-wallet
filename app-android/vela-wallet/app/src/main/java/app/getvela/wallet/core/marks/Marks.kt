package app.getvela.wallet.core.marks

import uniffi.vela_core_uniffi.MarkView

/**
 * Which logo a token or a network wears — asked of the core, which holds the
 * one rule every shell draws by (`vela_core::app::remote_mark`; `MarksTest`
 * replays its vectors, `rust/crates/vela-core/tests/vectors/marks.json`).
 * This object decides nothing.
 *
 * What the core decides: logos ship in the build (spec 111 B3, Appendix B) and
 * are named by their path in the repository's `assets/` folder
 * (`logos/chains/eip155-1.png`), which this app bundles under the same path
 * ([LogoStore] opens it); a native coin wears its own home chain's logo (ETH
 * on Base is Ethereum's); a token wears its logo only as the built-in token
 * it is; the badge is left off where it would repeat the coin; chain 0 asks
 * for nothing. No logo is the glyph.
 *
 * **The kind rule.** Anything that names a NETWORK (a network row or fact, a
 * notice that locks a chain, a receive row, the QR centre, a chip) wears
 * [chainMark] or [chainLogo]; anything that names a COIN wears [tokenMark].
 * The network row of ETH sent on Base wears Base's logo, never Ethereum's.
 */
object Marks {
    /** A network's own bundled logo, as an asset path; `null` when none ships (or chain 0). */
    fun chainLogo(chainId: Int): String? =
        remember(Key.Logo(chainId)) { Answer(asset = uniffi.vela_core_uniffi.chainLogoAsset(chain(chainId))) }.asset

    /** A coin's mark. [tokenAddress] is the contract, `null` for the chain's own coin (never ""). */
    fun tokenMark(chainId: Int, symbol: String, tokenAddress: String?): MarkView =
        remember(Key.Token(chainId, symbol, tokenAddress)) {
            Answer(mark = uniffi.vela_core_uniffi.tokenMark(chain(chainId), symbol, tokenAddress))
        }.mark!!

    /** A network drawn as itself: its own logo, its coin's letters under it, never a badge. */
    fun chainMark(chainId: Int, nativeSymbol: String): MarkView =
        remember(Key.Chain(chainId, nativeSymbol)) {
            Answer(mark = uniffi.vela_core_uniffi.chainMark(chain(chainId), nativeSymbol))
        }.mark!!

    /** A chain id that is not one (negative) is chain 0, which has no logo. */
    private fun chain(chainId: Int): UInt = if (chainId < 0) 0u else chainId.toUInt()

    // The builders ask again on every recomposition of a list; the answer is
    // a pure function of the question, so a recent one is kept rather than
    // crossing the FFI per row per frame.
    private sealed interface Key {
        data class Logo(val chainId: Int) : Key
        data class Token(val chainId: Int, val symbol: String, val tokenAddress: String?) : Key
        data class Chain(val chainId: Int, val nativeSymbol: String) : Key
    }

    /** What the core answered: a logo asset (possibly none) or a mark. */
    private class Answer(val asset: String? = null, val mark: MarkView? = null)

    private const val REMEMBERED = 512

    private val answers = object : LinkedHashMap<Key, Answer>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<Key, Answer>): Boolean = size > REMEMBERED
    }

    private fun remember(key: Key, ask: () -> Answer): Answer =
        synchronized(answers) { answers[key] } ?: ask().also { answer -> synchronized(answers) { answers[key] = answer } }
}
