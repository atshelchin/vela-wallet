//
//  AddressText.swift
//  VelaWallet
//
//  How an address is shortened for display — the core's rule
//  (`short_address`): EIP-55, 6+6 (`0x88cCA0…266894`), the same short form on
//  every platform; anything 14 characters or fewer is shown whole. This shell
//  used to keep its own copy, with a 6+4 cut for strings that are not an
//  address — a second opinion about one string.
//

import Foundation
import VelaCore

enum AddressText {

    /// `0x88ccA0…` → `0x88cCA0…266894`, by the core's one rule.
    static func short(_ address: String) -> String {
        shortAddress(address: address)
    }

    /// Hex longer than this is split in two (a 6+6 short form never is).
    private static let splitFrom = 24
    /// Longer hex (calldata) wraps as text does: two halves would not fit.
    private static let splitUpTo = 66

    /// Where a full address (or a hash) may break across lines: between its
    /// two halves only — `0x` + half the hex | the other half, 22 + 20 for an
    /// address. The desktop's rule (`ui/address.rs`) and Android's
    /// (`AddressBreaks`); `nil` when `text` is drawn whole (r13: a member's
    /// last five digits alone on a line).
    static func halves(_ text: String) -> (String, String)? {
        guard text.hasPrefix("0x") || text.hasPrefix("0X") else { return nil }
        guard (splitFrom...splitUpTo).contains(text.count) else { return nil }
        let hex = text.dropFirst(2)
        guard hex.allSatisfy(\.isHexDigit) else { return nil }
        let mid = text.index(text.startIndex, offsetBy: 2 + (hex.count + 1) / 2)
        return (String(text[..<mid]), String(text[mid...]))
    }

    /// `0x777E98…61875a`: hex, an ellipsis, hex — and nothing that could wrap.
    static func isShortForm(_ text: String) -> Bool {
        text.count <= splitFrom + 4
            && (text.hasPrefix("0x") || text.hasPrefix("0X"))
            && text.contains("\u{2026}")
            && !text.contains(where: \.isWhitespace)
    }

    /// WORD JOINER: no line break on either side, drawn as nothing.
    static let joiner = "\u{2060}"

    /// r14-11a: `text` with every short form in it (`0x777E98…61875a`) bound
    /// whole — a word joiner either side of its "…". Unicode allows a break
    /// after U+2026 and a CJK line takes it, so a subtitle could end a line
    /// at `0x777E98…`. Prose's own ellipses ("Reading…") and full addresses
    /// are untouched. For drawing only (`Text(prose:)`): never applied to
    /// what is copied, shared or stored, nor to the core's `short_address`.
    /// Android binds its fingerprints the same way; the web draws no-wrap
    /// runs (`address-runs.ts`).
    static func bound(_ text: String) -> String {
        guard text.contains("\u{2026}") else { return text }
        return text.replacing(#/(0[xX][0-9a-fA-F]+)…([0-9a-fA-F]+)/#) { match in
            "\(match.1)\(joiner)\u{2026}\(joiner)\(match.2)"
        }
    }

    /// The mock's two mono lines: the address split in half, never mid-byte.
    ///
    /// Lives here rather than beside its first caller because spec 051 needed a
    /// second one — the receive screen wraps the same address the contact sheet
    /// does, and two halves computed two ways is how the same address comes to
    /// look like two different ones.
    static func lines(_ address: String) -> [String] {
        guard address.count > 1 else { return [address] }
        let split = address.index(address.startIndex, offsetBy: (address.count + 1) / 2)
        return [String(address[..<split]), String(address[split...])]
    }
}
