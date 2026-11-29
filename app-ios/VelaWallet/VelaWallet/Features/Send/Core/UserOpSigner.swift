//
//  UserOpSigner.swift
//  VelaWallet
//
//  The one seam the core cannot have: a challenge in, an assertion out.
//
//  Ported from `app-android/.../feature/send/core/UserOpSigner.kt` (spec 043
//  research D9). The send path hands over the **SafeOp hash** — never a
//  WebAuthn signing hash. The core packs the assertion into the operation's
//  signature and the Safe verifies the client data it finds there; a shell that
//  pre-hashed would sign the wrong bytes and learn about it from a reverted
//  transaction.
//
//  Outside the parallel space the answer comes from the person's passkey
//  through the ceremony onboarding already owns. Inside it, from the core's
//  fixed keyset.
//
//  **Exactly one call per attempt.** The executor cancels the signing task on
//  `cancel_passkey_sign`; a second prompt after a cancel is the defect spec 052
//  User Story 3 names, and the test for it counts calls on this protocol rather
//  than reading the code and hoping.
//

import Foundation
import VelaCore

@MainActor
protocol UserOpSigner {
    /// - Parameters:
    ///   - challenge: the 32-byte SafeOp hash.
    ///   - credentialIdHex: the pinned credential — the key the account signed
    ///     in with, or the wallet's first key on a record that names none — or
    ///     `nil` for a discoverable ceremony.
    ///   - transports: how that key is reached (`"internal"`,
    ///     `"hybrid,internal"`, `"usb,nfc,ble"`…), load-bearing for routing.
    ///   - method: outranks the transport hints. A caBLE credential carries the
    ///     wide hint set, and without this a person who had just signed in by
    ///     scanning a QR was told to plug in a security key they never owned.
    func sign(
        challenge: Data,
        credentialIdHex: String?,
        transports: String,
        method: KeyMethod
    ) async throws -> Assertion
}

/// Outside the parallel space nothing signs a user operation IN THE APP with
/// the system's passkey (spec 110 D1, D2): the spine hands it to SignThis, or
/// — in Recovery mode — to the core's own authenticator
/// (`RecoveryAuthenticator`). This signer is what the spine's in-app door
/// falls to when no fixture keyset is installed, and it refuses.
@MainActor
struct PasskeyUserOpSigner: UserOpSigner {
    let passkey: PasskeyExecutor

    func sign(
        challenge: Data,
        credentialIdHex: String?,
        transports: String,
        method: KeyMethod
    ) async throws -> Assertion {
        throw PasskeyFailure(kind: .notSupported, message: passkey.words(SignThisEnd.unavailable.key))
    }
}
