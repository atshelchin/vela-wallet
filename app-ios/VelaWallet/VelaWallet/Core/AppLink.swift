//
//  AppLink.swift
//  VelaWallet
//
//  Every link the app is opened with, read (native parity N-I3).
//
//  The installed app claims the links the wallet makes (owner decision
//  2026-10-30 #2) — a payment (`/pay?…`) — through the AASA in
//  app-ios/universal-links/, and the doors from outside
//  (`velawallet://send` …, `VelaEntry`).
//
//  **The shell reads a link's SHAPE; the core says what it holds.** A
//  payment is read by `payment_request` once it is handed in (`PayLink`).
//  A link that is not one of these is ignored in silence — an app that
//  answered every URL could be made to say things by anybody with one.
//

import Foundation

enum AppLink: Equatable {
    /// A door from outside: Send, Receive, Scan.
    case entry(VelaEntry)
    /// A payment link — `PayLink`'s.
    case pay(PayLink)

    /// What `url` is, or `nil` for a link that is none of these.
    static func read(_ url: URL) -> AppLink? {
        if let entry = VelaEntry(url: url) { return .entry(entry) }
        if let pay = PayLink.parse(url.absoluteString) { return .pay(pay) }
        return nil
    }
}
