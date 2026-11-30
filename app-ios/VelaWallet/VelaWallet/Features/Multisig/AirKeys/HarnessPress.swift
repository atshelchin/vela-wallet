//
//  HarnessPress.swift
//  VelaWallet
//
//  DEBUG: spec 110's live proof drives a simulator that has no hands
//  (`AirKeysProbe`, `LumenDebugFeed`'s `harness-press.txt`). A control marked
//  here hands the harness the very action its press runs, refreshed each
//  time the control is drawn and taken away when it goes. A release build
//  keeps nothing.
//

import SwiftUI

extension View {
    /// The harness's `word` presses this control: `action` is what its own
    /// press runs.
    @MainActor
    func harnessPress(_ word: String, _ action: @escaping () -> Void) -> some View {
        #if DEBUG
        HarnessPresses.set(word, action)
        return onDisappear { HarnessPresses.clear(word) }
        #else
        return self
        #endif
    }
}

#if DEBUG
/// The controls on screen a harness may press, by word.
@MainActor
enum HarnessPresses {
    private static var actions: [String: () -> Void] = [:]

    static func set(_ word: String, _ action: @escaping () -> Void) { actions[word] = action }
    static func clear(_ word: String) { actions[word] = nil }

    /// Run the control's action: `false` when no such control is up.
    static func press(_ word: String) -> Bool {
        guard let action = actions[word] else { return false }
        action()
        return true
    }
}
#endif
