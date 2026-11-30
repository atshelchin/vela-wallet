//
//  AirKeysSigning.swift
//  VelaWallet
//
//  Spec 110 I4: a multisig owner outside Vela that has no network — an
//  AirKeys phone — added by filming its `accounts` code and asked to approve
//  by Lumen Code (AirKeys PROTOCOL §4, §10). The web's `lib/multisig/airkeys/`
//  (`core.ts`, `signing.svelte.ts`, `AirKeysApprove`, `AirKeysAdd`).
//
//  Every rule is the core's (`airkeys_*`): what an `accounts` code names,
//  the request's bytes and its digits, whether a filmed file is the answer.
//  This holds what the screens follow:
//
//  - **The accounts this device learned** (B41): kept under the core's key
//    (`airkeysConstants().keptKey`), a label that decides what is offered,
//    never authority.
//  - **The press** (B42): "Approve with AirKeys" goes the way "Sign with
//    another wallet" goes — the review's gate, the proposals machine's
//    `approve_outside` — and says first which member it is for (`expect`).
//    The machine's request for an outside approval (`outside_sign`) is then
//    answered by camera instead of PeerConnect when it names that member
//    (`claim`); the approval goes back as the outside session's
//    (`outside_answered`), which the machine checks again (B8).
//  - **The screen up** (`screen`): the code and the camera for an approval,
//    or the camera and the pick for an `accounts` code — over everything,
//    presented by the multisig overlays.
//

import Foundation
import Observation
import Security
import VelaCore

/// The AirKeys accounts this device learned (B41): read and written through
/// the core (`airkeysKeep`, `airkeysKeptFor`), kept in the app's defaults
/// under the core's key — the web keeps them in `localStorage`.
nonisolated struct AirKeysKept {
    let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    private var key: String { AirKeysKept.constants.keptKey }
    private var stored: String? { defaults.string(forKey: key) }

    /// The core's constants, read once.
    static let constants = airkeysConstants()

    /// The account this device learned for `address` (ignoring case), or
    /// `nil`: only then is "Approve with AirKeys" offered for that member.
    func account(of address: String) -> AirKeysAccount? {
        airkeysKeptFor(stored: stored, address: address)
    }

    /// Every account kept, oldest first.
    var all: [AirKeysAccount] { airkeysKept(stored: stored) }

    /// Keep what a filmed `accounts` code named.
    func keep(_ learned: [AirKeysAccount]) {
        defaults.set(airkeysKeep(stored: stored, learned: learned), forKey: key)
    }
}

/// The speed the code plays at, as the person chose it last on this device
/// (Fast at first: B45) — the web's `vela.lumen.speed`.
nonisolated struct AirKeysSpeedChoice {
    static let key = "vela.lumen.speed"
    let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    static let all: [LumenSpeed] = [.slow, .fast, .ultra]

    static func word(_ speed: LumenSpeed) -> String {
        switch speed {
        case .slow: "slow"
        case .fast: "fast"
        case .ultra: "ultra"
        }
    }

    var current: LumenSpeed {
        get { Self.all.first { Self.word($0) == defaults.string(forKey: Self.key) } ?? .fast }
        nonmutating set { defaults.set(Self.word(newValue), forKey: Self.key) }
    }
}

/// Fresh random bytes from the system's generator: a request's id (16) and a
/// code's seed.
nonisolated enum AirKeysRandom {
    static func bytes(_ count: Int) -> Data {
        var out = Data(count: count)
        let status = out.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault, count, $0.baseAddress!) }
        // The system refused: the core refuses an id that is not 16 bytes,
        // so nothing is shown on bytes that are not random.
        return status == errSecSuccess ? out : Data()
    }

    static func seed() -> UInt32 {
        let b = bytes(4)
        guard b.count == 4 else { return UInt32.random(in: .min ... .max) }
        return b.withUnsafeBytes { $0.loadUnaligned(as: UInt32.self) }
    }
}

/// An approval asked of an AirKeys phone (the machine's `outside_sign`,
/// claimed): what the code is built from, and how it ends.
@MainActor
final class AirKeysRequest {
    let chainId: Int
    let safe: String
    /// The machine's SafeTx (camelCase), as JSON text.
    let txJson: String
    let safeTxHash: String
    /// The member asked, as this device learned it.
    let account: AirKeysAccount
    private var answer: (([String: Any]) -> Void)?

    init(chainId: Int, safe: String, txJson: String, safeTxHash: String, account: AirKeysAccount,
         answer: @escaping ([String: Any]) -> Void) {
        self.chainId = chainId
        self.safe = safe
        self.txJson = txJson
        self.safeTxHash = safeTxHash
        self.account = account
        self.answer = answer
    }

    /// How it ended — `{"kind":"approved","approval":{owner,signature}}` or
    /// `{"kind":"cancelled"}` — said once.
    func settle(_ outcome: [String: Any]) {
        guard let answer else { return }
        self.answer = nil
        answer(outcome)
    }

    var settled: Bool { answer == nil }

    static let cancelled: [String: Any] = ["kind": "cancelled"]

    static func approved(owner: String, signature: String) -> [String: Any] {
        ["kind": "approved", "approval": ["owner": owner, "signature": signature]]
    }
}

/// What the AirKeys screens show: one of two flows, over everything.
@MainActor
enum AirKeysScreen: Identifiable {
    case approve(AirKeysApproval)
    case scan(AirKeysScan)

    var id: ObjectIdentifier {
        switch self {
        case .approve(let flow): ObjectIdentifier(flow)
        case .scan(let flow): ObjectIdentifier(flow)
        }
    }
}

/// The hub's AirKeys side: the accounts learned, the press, the screen up.
@MainActor
@Observable
final class AirKeysSigning {
    /// The screen up, or `nil`.
    private(set) var screen: AirKeysScreen?
    /// The account an `accounts` code gave the member entry, until it is read.
    private(set) var picked: AirKeysPick?
    /// Bumped when an account is learned: who is an AirKeys member is read again.
    private(set) var learned = 0

    /// The app's one camera owner (`AppGraph.camera`); `nil`: the filming
    /// screen says the camera cannot be used.
    @ObservationIgnored var camera: CameraScanner?
    @ObservationIgnored let kept: AirKeysKept
    @ObservationIgnored let speeds: AirKeysSpeedChoice
    /// The press waiting for the machine's request: which proposal, which member.
    @ObservationIgnored private(set) var expected: (chainId: Int, safeTxHash: String, owner: String)?

    init(kept: AirKeysKept = AirKeysKept(), speeds: AirKeysSpeedChoice = AirKeysSpeedChoice()) {
        self.kept = kept
        self.speeds = speeds
    }

    // MARK: The accounts this device learned (B41)

    /// The account this device learned for `address`, or `nil` (B42).
    func account(of address: String) -> AirKeysAccount? {
        _ = learned
        return kept.account(of: address)
    }

    /// Keep what a filmed `accounts` code named.
    func learn(_ accounts: [AirKeysAccount]) {
        kept.keep(accounts)
        learned += 1
    }

    // MARK: Adding an AirKeys owner

    /// "Scan AirKeys": the camera for the phone's `accounts` code.
    func openScan() {
        cancelScreen()
        let flow = AirKeysScan(learn: { [weak self] in self?.learn($0) })
        flow.onPick = { [weak self, weak flow] account in
            guard let self, let flow, case .scan(let up)? = self.screen, up === flow else { return }
            self.picked = AirKeysPick(account: account)
            self.screen = nil
        }
        flow.onClose = { [weak self, weak flow] in
            guard let self, let flow, case .scan(let up)? = self.screen, up === flow else { return }
            self.screen = nil
        }
        screen = .scan(flow)
    }

    /// The member entry read the pick.
    func took(_ pick: AirKeysPick) {
        if picked == pick { picked = nil }
    }

    // MARK: Approving

    /// "Approve with AirKeys" was pressed for `owner` on this proposal.
    func expect(chainId: Int, safeTxHash: String, owner: String) {
        expected = (chainId, safeTxHash, owner)
    }

    /// The press is over (the machine answered, or refused before asking).
    func forget(_ safeTxHash: String) {
        if let expected, expected.safeTxHash.caseInsensitiveCompare(safeTxHash) == .orderedSame {
            self.expected = nil
        }
    }

    /// The machine's request for an outside approval: answered here when it
    /// is the one the press was for and it names that member (`true`), else
    /// left to the outside wallet's sheet (`false`). `answer` hears the
    /// outcome once, as the outside session's.
    func claim(_ request: [String: Any], answer: @escaping ([String: Any]) -> Void) -> Bool {
        guard let expected else { return false }
        let chainId = MultisigExecutor.int(request["chainId"] ?? request["chain_id"]) ?? -1
        let hash = request["safeTxHash"] as? String ?? request["safe_tx_hash"] as? String ?? ""
        let sends = request["send"].map { !($0 is NSNull) } ?? false
        guard !sends, chainId == expected.chainId,
              hash.caseInsensitiveCompare(expected.safeTxHash) == .orderedSame
        else { return false }
        self.expected = nil
        let owners = request["owners"] as? [String] ?? []
        guard let account = account(of: expected.owner),
              owners.contains(where: { $0.caseInsensitiveCompare(expected.owner) == .orderedSame }),
              let safe = request["safe"] as? String,
              let tx = request["tx"], JSONSerialization.isValidJSONObject(tx),
              let txData = try? JSONSerialization.data(withJSONObject: tx)
        else {
            answer(AirKeysRequest.cancelled)
            return true
        }
        cancelScreen()
        var made: AirKeysRequest?
        let request = AirKeysRequest(
            chainId: chainId, safe: safe, txJson: String(decoding: txData, as: UTF8.self),
            safeTxHash: hash, account: account
        ) { [weak self] outcome in
            if let self, case .approve(let flow)? = self.screen, flow.request === made { self.screen = nil }
            answer(outcome)
        }
        made = request
        let flow = AirKeysApproval(request: request, speeds: speeds)
        screen = .approve(flow)
        flow.begin()
        return true
    }

    /// Whatever is up ends as cancelled (a new one replaces it, or the
    /// person swiped it away).
    func cancelScreen() {
        switch screen {
        case .approve(let flow)?: flow.cancel()
        case .scan(let flow)?: flow.close()
        case nil: break
        }
        screen = nil
    }
}

/// An account an `accounts` code gave the member entry.
struct AirKeysPick: Equatable {
    let id = UUID()
    let account: AirKeysAccount
}

// MARK: - "Approve with AirKeys"

/// One request on screen (spec 110 I4): the code, then the camera for the
/// answer; one wait of five minutes from the first time the code is shown
/// (B46); then nothing is taken and "Start again" builds a new request.
@MainActor
@Observable
final class AirKeysApproval {
    enum Step: Equatable {
        /// The request as a code.
        case code
        /// The camera, filming the answer.
        case film
        /// The wait ended: nothing was approved.
        case timedOut
        /// Past AirKeys' limit: not shown (nothing is cut).
        case tooLarge
        /// Not a request the core makes: nothing is shown.
        case cannot
    }

    let request: AirKeysRequest
    private(set) var step: Step = .code
    private(set) var pending: AirKeysPending?
    private(set) var sender: LumenSender?
    private(set) var speed: LumenSpeed
    /// Why the last filmed file was not taken (one line; filming goes on: B43).
    private(set) var dropped: AirKeysDrop?

    @ObservationIgnored private let speeds: AirKeysSpeedChoice
    @ObservationIgnored private let waitMs: UInt64
    @ObservationIgnored private let random: (Int) -> Data
    @ObservationIgnored private var timer: Task<Void, Never>?

    init(request: AirKeysRequest, speeds: AirKeysSpeedChoice,
         waitMs: UInt64 = AirKeysKept.constants.waitMs,
         random: @escaping (Int) -> Data = AirKeysRandom.bytes) {
        self.request = request
        self.speeds = speeds
        self.speed = speeds.current
        self.waitMs = waitMs
        self.random = random
    }

    /// A new request (a new id) as a code, and its wait.
    func begin() {
        dropped = nil
        timer?.cancel()
        switch airkeysAsk(random: random(16), from: request.account, chainId: UInt64(max(0, request.chainId)),
                          safe: request.safe, txJson: request.txJson) {
        case .shown(let made):
            pending = made
            sender = airkeysSender(pending: made, speed: speed, seed: AirKeysRandom.seed())
            step = .code
            #if DEBUG
            SignThisDebug.log("airkeys: asked \(made.from.address) #\(made.from.index), id \(made.id), digits \(made.digits), \(made.request.utf8.count) bytes")
            #endif
            let wait = waitMs
            timer = Task { @MainActor [weak self] in
                try? await Task.sleep(nanoseconds: wait * 1_000_000)
                guard !Task.isCancelled else { return }
                self?.timedOut()
            }
        case .tooLarge:
            clear()
            step = .tooLarge
        case .refused(let detail):
            #if DEBUG
            SignThisDebug.log("airkeys: refused to ask: \(detail)")
            #endif
            clear()
            step = .cannot
        }
    }

    private func clear() {
        pending = nil
        sender = nil
    }

    /// B46: the code and the camera close, and nothing is taken.
    func timedOut() {
        guard pending != nil else { return }
        clear()
        dropped = nil
        step = .timedOut
        #if DEBUG
        SignThisDebug.log("airkeys: the wait ended")
        #endif
    }

    func setSpeed(_ next: LumenSpeed) {
        speed = next
        sender?.setSpeed(speed: next)
        speeds.current = next
    }

    /// "Scan the answer": the camera's screen (it opens the camera, B28).
    func scanAnswer() {
        guard step == .code, pending != nil else { return }
        dropped = nil
        step = .film
    }

    /// "Show the code again": the camera closes, the code is back.
    func showCode() {
        guard step == .film, pending != nil else { return }
        dropped = nil
        step = .code
    }

    /// One file the camera read whole, judged by the core: the answer is
    /// handed to the machine; anything else is said in one line and filming
    /// goes on. `true`: taken.
    @discardableResult
    func filmed(_ bytes: Data) -> Bool {
        guard step == .film, let pending else { return false }
        switch airkeysJudge(pending: pending, bytes: bytes) {
        case .approved(let owner, let signature):
            #if DEBUG
            SignThisDebug.log("airkeys: approved by \(owner): \(signature.prefix(18))…")
            #endif
            timer?.cancel()
            clear()
            request.settle(AirKeysRequest.approved(owner: owner, signature: signature))
            return true
        case .dropped(let why):
            #if DEBUG
            SignThisDebug.log("airkeys: dropped (\(why)) a file of \(bytes.count) bytes")
            #endif
            dropped = why
            return false
        }
    }

    /// The transfer was over the limit, refused unread: not an answer.
    func refusedUnread() {
        guard step == .film else { return }
        dropped = .notAnAnswer
    }

    /// Cancel, Close, the ✕: nothing is taken.
    func cancel() {
        timer?.cancel()
        clear()
        request.settle(AirKeysRequest.cancelled)
    }

    /// The key of the line why the last file was dropped.
    var droppedKey: String? {
        switch dropped {
        case .notAnAnswer?: AirKeysWords.notAnswer
        case .otherRequest?: AirKeysWords.otherRequest
        case .noMatch?: AirKeysWords.noMatch
        case nil: nil
        }
    }
}

// MARK: - "Scan AirKeys"

/// The phone's `accounts` code filmed (AirKeys §4): one EVM account is taken
/// at once, several are offered on a screen of their own. Every EVM account
/// the code named is kept on this device (B41).
@MainActor
@Observable
final class AirKeysScan {
    /// Several EVM accounts: the pick screen.
    private(set) var found: [AirKeysAccount]?
    /// Why the last code was not taken (one line; filming goes on).
    private(set) var droppedKey: String?

    @ObservationIgnored var onPick: (AirKeysAccount) -> Void = { _ in }
    @ObservationIgnored var onClose: () -> Void = {}
    @ObservationIgnored private let learn: ([AirKeysAccount]) -> Void

    init(learn: @escaping ([AirKeysAccount]) -> Void) {
        self.learn = learn
    }

    /// One file the camera read whole. `true`: taken (the camera closes).
    @discardableResult
    func filmed(_ bytes: Data) -> Bool {
        guard found == nil else { return false }
        switch airkeysReadAccounts(bytes: bytes) {
        case .read(let accounts):
            #if DEBUG
            SignThisDebug.log("airkeys: an accounts code: \(accounts.map { "#\($0.index) \($0.address)" }.joined(separator: ", "))")
            #endif
            learn(accounts)
            droppedKey = nil
            if accounts.count == 1, let one = accounts.first {
                onPick(one)
            } else {
                found = accounts
            }
            return true
        case .notAccounts:
            droppedKey = AirKeysWords.notAccounts
            #if DEBUG
            SignThisDebug.log("airkeys: dropped a file of \(bytes.count) bytes: not an accounts code")
            #endif
            return false
        case .noEvm:
            droppedKey = AirKeysWords.noEvm
            return false
        }
    }

    /// The transfer was over the limit, refused unread.
    func refusedUnread() {
        droppedKey = AirKeysWords.notAccounts
    }

    func pick(_ account: AirKeysAccount) { onPick(account) }

    func close() { onClose() }
}

/// The corpus keys of the AirKeys screens (`home.multisig.airkeys`, added
/// with the web wallet's step).
nonisolated enum AirKeysWords {
    static let base = "home.multisig.airkeys."
    static let scan = base + "scan"
    static let scanTitle = base + "scanTitle"
    static let scanLine = base + "scanLine"
    static let pickTitle = base + "pickTitle"
    static let account = base + "account"
    static let notAccounts = base + "notAccounts"
    static let noEvm = base + "noEvm"
    static let approve = base + "approve"
    static let askLine = base + "askLine"
    static let codeLabel = base + "codeLabel"
    static let digitsLabel = base + "digitsLabel"
    static let speed = base + "speed"
    static let slow = base + "slow"
    static let fast = base + "fast"
    static let ultra = base + "ultra"
    static let scanAnswer = base + "scanAnswer"
    static let showCode = base + "showCode"
    static let filmLine = base + "filmLine"
    static let reading = base + "reading"
    static let notAnswer = base + "notAnswer"
    static let otherRequest = base + "otherRequest"
    static let noMatch = base + "noMatch"
    static let timedOut = base + "timedOut"
    static let startAgain = base + "startAgain"
    static let tooLarge = base + "tooLarge"
    static let cannot = base + "cannot"
    static let cameraAnswer = base + "cameraAnswer"
    static let cameraCode = base + "cameraCode"
    static let noCamera = base + "noCamera"
    static let cameraFailed = base + "cameraFailed"
    static let cancel = base + "cancel"
    static let close = base + "close"

    static func speedName(_ speed: LumenSpeed) -> String {
        switch speed {
        case .slow: slow
        case .fast: fast
        case .ultra: ultra
        }
    }
}
