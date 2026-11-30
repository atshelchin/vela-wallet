//
//  LumenGeometry.swift
//  VelaWallet
//
//  Spec 110 S3: the values of the screens that show a request as a Lumen Code
//  and film the answer, which the token set does not name. Kept here, never
//  inline in views (audit-literals).
//

import SwiftUI

enum LumenGeometry {
    /// Lumen Code's ink: the colour of a code's quiet zone and of the ground
    /// it is drawn on (the reference sender's, and Android's `LUMEN_INK`).
    static let ink = TokenColor(argb: 0xFF_0A0D14)

    /// The ✕ at the top of the code's and the camera's screens.
    static let closeSize: CGFloat = 40
    /// The progress bar under the picture, and its rounding.
    static let progressHeight: CGFloat = 4
    static let progressRadius: CGFloat = 2
    /// The room under the picture: the bar and one line, always there so the
    /// buttons below never move.
    static let statusHeight: CGFloat = 44
    /// A gallery board's picture: the code as a camera would see it.
    static let boardTurnDegrees: Double = 2
    static let boardCodeShare: CGFloat = 0.62

    /// Spec 110 I4: the eight digits the AirKeys phone shows beside the
    /// code — read off one screen and compared with another, so large.
    static let digits = TypeRole(face: .mono, size: Tokens.TextSize.t26, relativeTo: .title2, leading: Tokens.Leading.tight)
}
