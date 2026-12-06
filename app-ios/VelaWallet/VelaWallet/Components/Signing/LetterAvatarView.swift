//
//  LetterAvatarView.swift
//  VelaWallet
//
//  A requester's mark on the signing sheet (spec 022): its first letter on a
//  wash of its own colour — the fallback while its icon loads, and when none
//  does.
//

import SwiftUI

struct LetterAvatarView: View {
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    let letter: String
    let tint: Color
    var size: CGFloat = SigningGeometry.signingAvatar

    var body: some View {
        Text(verbatim: letter)
            .font(Face.bold.font(size * 0.42, relativeTo: .body, at: dynamicTypeSize))
            .foregroundStyle(tint)
            .frame(width: size, height: size)
            .background(tint.opacity(0.16), in: Circle())
            .accessibilityHidden(true)
    }
}
