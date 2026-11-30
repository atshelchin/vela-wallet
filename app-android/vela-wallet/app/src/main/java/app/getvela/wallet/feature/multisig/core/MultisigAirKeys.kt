package app.getvela.wallet.feature.multisig.core

import app.getvela.wallet.core.data.KeyValueStore
import app.getvela.wallet.core.diagnostics.VelaLog
import java.security.SecureRandom
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import uniffi.vela_core_uniffi.AirKeysAccount
import uniffi.vela_core_uniffi.AirKeysAccounts
import uniffi.vela_core_uniffi.AirKeysAsk
import uniffi.vela_core_uniffi.AirKeysDrop
import uniffi.vela_core_uniffi.AirKeysFilmed
import uniffi.vela_core_uniffi.AirKeysPending
import uniffi.vela_core_uniffi.LumenSender
import uniffi.vela_core_uniffi.LumenSpeed
import uniffi.vela_core_uniffi.airkeysAsk
import uniffi.vela_core_uniffi.airkeysConstants
import uniffi.vela_core_uniffi.airkeysJudge
import uniffi.vela_core_uniffi.airkeysKeep
import uniffi.vela_core_uniffi.airkeysKept
import uniffi.vela_core_uniffi.airkeysKeptFor
import uniffi.vela_core_uniffi.airkeysReadAccounts
import uniffi.vela_core_uniffi.airkeysSender

/*
 * Spec 110 I4 on Android: a multisig owner outside Vela that has no network
 * (an AirKeys phone), added by filming its `accounts` code and asked to
 * approve by Lumen Code. Every rule is the core's (`vela_core::airkeys`, the
 * `airkeys_*` functions); this is the phone's part — what it keeps, the
 * randomness, the clock, the request a press is for — the web's
 * `multisig/airkeys/core.ts` and `signing.svelte.ts`.
 *
 * - [AirKeysOwners]: the accounts this device learned (B41), kept under the
 *   core's key (`vela.airkeys.owners`, so Erase This Device takes it) — a
 *   label that decides what is offered, never authority; and the speed the
 *   person chose last (`vela.lumen.speed`, Fast at first, B45).
 * - [AirKeysSigning]: "Approve with AirKeys" goes the way "Sign with another
 *   wallet" goes (the review's gate, the machine's `approve_outside`); the
 *   machine's request for an outside approval (`outside_sign`) is then
 *   answered by camera when it is the one that press was for and names that
 *   member ([AirKeysSigning.claim]), else by PeerConnect as before.
 * - [AirKeysApproval]: one request on screen — the code, the camera, the
 *   five-minute wait (B46), what is dropped (B43).
 * - [AirKeysAccountsScan]: "Scan AirKeys" in the member entry.
 */

/** The accounts this device learned from AirKeys codes, and the code's speed. */
class AirKeysOwners {
    private val _record = MutableStateFlow<String?>(null)

    /** The core's record (under [keptKey]), as last read or written here. */
    val record: StateFlow<String?> = _record.asStateFlow()

    private val _speed = MutableStateFlow(LumenSpeed.FAST)

    /** The speed the person chose last (B45): Fast at first. */
    val speed: StateFlow<LumenSpeed> = _speed.asStateFlow()

    @Volatile private var store: KeyValueStore? = null
    @Volatile private var scope: CoroutineScope? = null
    private val writes = Mutex()

    /** Reads what this device kept; every later change is written to [store]. */
    fun attach(store: KeyValueStore, scope: CoroutineScope) {
        this.store = store
        this.scope = scope
        scope.launch {
            val kept = runCatching { store.read(keptKey) }.getOrNull()
            // what was learned before the read landed is kept beside it
            _record.update { now -> merged(kept, now) }
            speedOf(runCatching { store.read(SPEED_KEY) }.getOrNull())?.let { _speed.value = it }
        }
    }

    /** The account this device learned for [address] (any case), or `null`: only then is "Approve with AirKeys" offered (B42). */
    fun accountOf(address: String): AirKeysAccount? = accountOf(_record.value, address)

    /** Keep every EVM account a code named (B41). */
    fun learn(accounts: List<AirKeysAccount>) {
        if (accounts.isEmpty()) return
        _record.update { now -> runCatching { airkeysKeep(now, accounts) }.getOrDefault(now) }
        val s = store ?: return
        scope?.launch {
            writes.withLock {
                val next = merged(runCatching { s.read(keptKey) }.getOrNull(), _record.value)
                if (next != null) s.write(keptKey, next)
                _record.value = next
            }
        }
    }

    /** The speed chosen on the code's screen, remembered for the next code. */
    fun chooseSpeed(speed: LumenSpeed) {
        _speed.value = speed
        val s = store ?: return
        scope?.launch { s.write(SPEED_KEY, nameOf(speed)) }
    }

    companion object {
        /** The web's key for the same choice. */
        const val SPEED_KEY = "vela.lumen.speed"

        val keptKey: String get() = airkeysConstants().keptKey

        fun accountOf(record: String?, address: String): AirKeysAccount? =
            runCatching { airkeysKeptFor(record, address) }.getOrNull()

        /** Two records as one (the core's `keep` of the second's accounts into the first). */
        fun merged(a: String?, b: String?): String? {
            if (b == null) return a
            if (a == null) return b
            val more = runCatching { airkeysKept(b) }.getOrDefault(emptyList())
            return runCatching { airkeysKeep(a, more) }.getOrDefault(a)
        }

        fun nameOf(speed: LumenSpeed): String = when (speed) {
            LumenSpeed.SLOW -> "slow"
            LumenSpeed.FAST -> "fast"
            LumenSpeed.ULTRA -> "ultra"
        }

        fun speedOf(name: String?): LumenSpeed? = when (name) {
            "slow" -> LumenSpeed.SLOW
            "fast" -> LumenSpeed.FAST
            "ultra" -> LumenSpeed.ULTRA
            else -> null
        }
    }
}

/** An approval asked of an AirKeys phone: what the screens show. */
class AirKeysRequest(
    val chainId: Long,
    val safe: String,
    /** The machine's SafeTx (camelCase), as the core reads it. */
    val tx: JsonElement,
    val safeTxHash: String,
    /** The member asked, as this device learned it. */
    val account: AirKeysAccount,
    private val onSettle: (JsonObject) -> Unit,
) {
    private val settled = AtomicBoolean(false)

    /** How it ended — the approval, or cancelled — said once. */
    fun settle(outcome: JsonObject) {
        if (settled.compareAndSet(false, true)) onSettle(outcome)
    }

    val isSettled: Boolean get() = settled.get()

    companion object {
        val CANCELLED: JsonObject get() = jo("kind" to "cancelled")

        /** The outside session's approval (`ecdsa { owner, signature }`), as `outside_answered` takes it. */
        fun approved(owner: String, signature: String): JsonObject =
            jo("kind" to "approved", "approval" to jo("owner" to owner, "signature" to signature))
    }
}

/**
 * "Approve with AirKeys" between the proposal's sheet and the proposals
 * machine (the web's `AirKeysSigning`).
 */
class AirKeysSigning(val owners: AirKeysOwners = AirKeysOwners()) {
    private data class Expected(val chainId: Long, val safeTxHash: String, val owner: String)

    @Volatile private var expected: Expected? = null

    private val _request = MutableStateFlow<AirKeysRequest?>(null)

    /** The request on screen, or `null`. */
    val request: StateFlow<AirKeysRequest?> = _request.asStateFlow()

    /** The screens' model while they are up (a debug build's camera feed moves its code on to the camera). */
    @Volatile var shown: AirKeysApproval? = null

    /** "Approve with AirKeys" was pressed for [owner] on this proposal: its `approve_outside` follows. */
    fun expect(chainId: Long, safeTxHash: String, owner: String) {
        expected = Expected(chainId, safeTxHash, owner)
    }

    /** The press is over (the machine asked, or refused before asking). */
    fun forget(safeTxHash: String) {
        if (expected?.safeTxHash.equals(safeTxHash, ignoreCase = true)) expected = null
    }

    /**
     * The machine's request for an outside approval (`outside_sign`):
     * answered here — `true`, its outcome through [settle] — when it is the
     * one the press was for and it names that member; `false` otherwise (the
     * outside wallet's session answers it, as before). A press for a member
     * this device no longer keeps, or whom the request does not name, ends
     * the ask as cancelled: nothing is shown and nothing is asked.
     */
    fun claim(request: JsonObject, settle: (JsonObject) -> Unit): Boolean {
        val e = expected ?: return false
        val chainId = (request["chainId"] ?: request["chain_id"]).long
        val hash = (request["safeTxHash"] ?: request["safe_tx_hash"]).str
        if (!request["send"].isNullish || chainId != e.chainId || !hash.equals(e.safeTxHash, ignoreCase = true)) return false
        expected = null
        val account = owners.accountOf(e.owner)
        val named = request["owners"].arr.any { it.str.equals(e.owner, ignoreCase = true) }
        val tx = request["tx"]
        val safe = request["safe"].str
        if (account == null || !named || tx == null || tx is JsonNull || safe == null) {
            VelaLog.event("multisig.airkeys", "a press for a member this request does not name: cancelled", "named" to named, "kept" to (account != null))
            settle(AirKeysRequest.CANCELLED)
            return true
        }
        _request.value?.settle(AirKeysRequest.CANCELLED)
        lateinit var mine: AirKeysRequest
        mine = AirKeysRequest(e.chainId, safe, tx, hash.orEmpty(), account) { outcome ->
            _request.compareAndSet(mine, null)
            settle(outcome)
        }
        _request.value = mine
        VelaLog.event("multisig.airkeys", "asked", "account" to account.index.toLong(), "hash" to hash.orEmpty().take(10))
        return true
    }
}

/**
 * One request asked of an AirKeys phone, while its screens are up (the web's
 * `AirKeysApprove.svelte`): the code (who is asked, the eight digits the
 * phone shows, the three speeds), the camera for the answer, and one wait of
 * five minutes from the first time the code is shown (B46). The answer the
 * core takes goes back as the outside session's approval; anything else
 * filmed is dropped with one line and filming goes on (B43).
 */
class AirKeysApproval(
    val request: AirKeysRequest,
    private val owners: AirKeysOwners,
    private val scope: CoroutineScope,
    private val waitMs: Long = airkeysConstants().waitMs.toLong(),
    private val random: java.util.Random = SecureRandom(),
) {
    enum class Stage { Code, Film, TimedOut, TooLarge, Cannot }

    data class State(
        val stage: Stage,
        val pending: AirKeysPending? = null,
        /** The request as a code, while it is shown or filmed against. */
        val code: LumenSender? = null,
        /** Why the last file filmed was not taken, while filming. */
        val dropped: AirKeysDrop? = null,
        val speed: LumenSpeed = LumenSpeed.FAST,
    ) {
        val ended: Boolean get() = stage == Stage.TimedOut || stage == Stage.TooLarge || stage == Stage.Cannot
    }

    private val _state = MutableStateFlow(State(Stage.Code, speed = owners.speed.value))
    val state: StateFlow<State> = _state.asStateFlow()

    private var timer: Job? = null

    /** The request made (a new `id` each time) and shown; the wait starts again. */
    fun begin() {
        if (request.isSettled) return
        val random16 = ByteArray(16).also(random::nextBytes)
        val made = runCatching {
            airkeysAsk(random16, request.account, request.chainId.toULong(), request.safe, request.tx.toString())
        }.getOrElse { AirKeysAsk.Refused(it.message ?: "core") }
        timer?.cancel()
        when (made) {
            is AirKeysAsk.Shown -> {
                val speed = owners.speed.value
                val code = runCatching { airkeysSender(made.pending, speed, random.nextInt().toUInt()) }.getOrNull()
                if (code == null) {
                    _state.value = State(Stage.Cannot, speed = speed)
                    return
                }
                _state.value = State(Stage.Code, made.pending, code, speed = speed)
                VelaLog.event("multisig.airkeys", "shown as a code", "digits" to made.pending.digits, "id" to made.pending.id, "bytes" to made.pending.request.length.toLong())
                timer = scope.launch {
                    delay(waitMs)
                    _state.update { s -> if (s.ended) s else State(Stage.TimedOut, speed = s.speed) }
                    VelaLog.event("multisig.airkeys", "the wait ended: nothing taken")
                }
            }
            is AirKeysAsk.TooLarge -> {
                VelaLog.event("multisig.airkeys", "too large to show", "bytes" to made.bytes.toLong())
                _state.value = State(Stage.TooLarge, speed = _state.value.speed)
            }
            is AirKeysAsk.Refused -> {
                VelaLog.event("multisig.airkeys", "not shown", "detail" to made.detail)
                _state.value = State(Stage.Cannot, speed = _state.value.speed)
            }
        }
    }

    /** "Start again", after the wait: a new request with a new `id`. */
    fun startAgain() = begin()

    /** "Scan the answer": the camera's screen. */
    fun scanAnswer() = _state.update { s -> if (s.stage == Stage.Code) s.copy(stage = Stage.Film, dropped = null) else s }

    /** "Show the code again". */
    fun showCodeAgain() = _state.update { s -> if (s.stage == Stage.Film) s.copy(stage = Stage.Code, dropped = null) else s }

    /** One of the three speeds: the same code, another frame rate; remembered. */
    fun chooseSpeed(speed: LumenSpeed) {
        _state.value.code?.let { runCatching { it.setSpeed(speed) } }
        _state.update { it.copy(speed = speed) }
        owners.chooseSpeed(speed)
    }

    /**
     * A file the camera read whole, judged by the core against the request on
     * screen: `true` when it is the answer (taken; the camera closes).
     */
    fun filmed(bytes: ByteArray): Boolean {
        val s = _state.value
        val pending = s.pending ?: return false
        if (s.ended || request.isSettled) return false
        return when (val filmed = runCatching { airkeysJudge(pending, bytes) }.getOrElse { AirKeysFilmed.Dropped(AirKeysDrop.NOT_AN_ANSWER) }) {
            is AirKeysFilmed.Approved -> {
                timer?.cancel()
                VelaLog.event("multisig.airkeys", "approved by its answer", "owner" to filmed.owner.take(10))
                request.settle(AirKeysRequest.approved(filmed.owner, filmed.signature))
                true
            }
            is AirKeysFilmed.Dropped -> {
                VelaLog.event("multisig.airkeys", "dropped", "why" to filmed.why.name)
                _state.update { it.copy(dropped = filmed.why) }
                false
            }
        }
    }

    /** Cancel, Close, ✕: nothing taken. */
    fun cancel() {
        timer?.cancel()
        request.settle(AirKeysRequest.CANCELLED)
    }

    /** The screen went: the wait with it. */
    fun dispose() {
        timer?.cancel()
    }

    companion object {
        /** The one line a dropped file is said in (B43). */
        fun dropKey(why: AirKeysDrop): String = when (why) {
            AirKeysDrop.NOT_AN_ANSWER -> "airkeys.notAnswer"
            AirKeysDrop.OTHER_REQUEST -> "airkeys.otherRequest"
            AirKeysDrop.NO_MATCH -> "airkeys.noMatch"
        }
    }
}

/**
 * "Scan AirKeys" (spec 110 I4, "Add an AirKeys owner"): the phone's
 * `accounts` code filmed (AirKeys §4). Every EVM account it names is kept on
 * this device (B41); one is taken at once, several are offered to pick.
 */
class AirKeysAccountsScan(private val owners: AirKeysOwners) {
    data class State(
        /** Several accounts: the pick screen. */
        val found: List<AirKeysAccount>? = null,
        /** Why the last file was not read (a corpus key under `home.multisig`), while filming. */
        val dropped: String? = null,
    )

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state.asStateFlow()

    /**
     * A file the camera read whole: the account it gives at once (one EVM
     * account), or `null` — several are offered to pick, anything else is
     * said in one line and filming goes on.
     */
    fun filmed(bytes: ByteArray): Filmed = when (val read = runCatching { airkeysReadAccounts(bytes) }.getOrElse { AirKeysAccounts.NotAccounts }) {
        is AirKeysAccounts.Read -> {
            owners.learn(read.accounts)
            VelaLog.event("multisig.airkeys", "an accounts code read", "evm" to read.accounts.size.toLong())
            if (read.accounts.size == 1) {
                Filmed.Picked(read.accounts.first())
            } else {
                _state.value = State(found = read.accounts)
                Filmed.Pick
            }
        }
        AirKeysAccounts.NoEvm -> {
            _state.update { it.copy(dropped = "airkeys.noEvm") }
            Filmed.Dropped
        }
        AirKeysAccounts.NotAccounts -> {
            _state.update { it.copy(dropped = "airkeys.notAccounts") }
            Filmed.Dropped
        }
    }

    sealed interface Filmed {
        data class Picked(val account: AirKeysAccount) : Filmed
        data object Pick : Filmed
        data object Dropped : Filmed
    }
}
