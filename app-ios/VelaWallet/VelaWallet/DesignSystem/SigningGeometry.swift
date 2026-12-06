//
//  SigningGeometry.swift
//  VelaWallet
//
//  Signing-sheet geometry the token set does not name (spec 022), MEASURED
//  off the signing mocks at the 392×844 design frame. Licensed by
//  docs/design-system.md ("if a needed token doesn't exist… propose a
//  semantic name") — kept here, never inline in views.
//

import SwiftUI

enum SigningGeometry {
    /// The requester's avatar in the signing header and the chip beside it
    /// (mock CS1).
    static let signingAvatar: CGFloat = 36
    static let networkChip: CGFloat = 26
    /// The identicon in the signer row.
    static let signerAvatar: CGFloat = 18
}

/// Site brand colours. CONTENT, not theme: a site's pink is its own, and a
/// design token cannot name it (the rule ChainPalette follows).
enum BrandPalette {
    static let uniswap = TokenColor(argb: 0xFFFF_007A).color
    static let opensea = TokenColor(argb: 0xFF20_81E2).color
    static let ens = TokenColor(argb: 0xFF52_84FF).color
    static let oneinch = TokenColor(argb: 0xFFC2_352D).color
    static let morpho = TokenColor(argb: 0xFF2E_5BFF).color
    static let safe = TokenColor(argb: 0xFF12_FF80).color
    static let unknown = TokenColor(argb: 0xFF6E_6B62).color
}
