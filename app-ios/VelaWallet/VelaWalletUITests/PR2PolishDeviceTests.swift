//
//  PR2PolishDeviceTests.swift
//  VelaWalletUITests
//
//  The correctness batch's walk on a phone (PR 2 polish round). Every test is
//  read-only towards the person's real wallet: account-touching steps run in
//  the parallel space's test wallet, nothing is ever confirmed, signed or
//  sent, and every setting a test moves (hide balance) is put back to what
//  it read first.
//
//  - `testState` — no launch pins at all: the phone as the person left it,
//    shot and dumped (home, the account switcher, Settings top to bottom).
//    Run first and last; the two must match.
//  - `testInternalFault` — `-vela.faultPool 1,100` (DEBUG, the argument
//    domain: gone with the next launch): the home never reads "Can't reach
//    Ethereum".
//  - `testHiddenBalance` — hide balance on: every money surface masked; Send
//    and Receive still show figures; hide balance back.
//  - `testLeaveSpace` — `VELA_PARALLEL_SPACE=0`: back to the wallet that was
//    in front.
//
//  Skipped in the scheme (they need the phone, the network and the space);
//  run them by name from a copy of the .xctestrun with the skips removed.
//

import XCTest

final class PR2PolishDeviceTests: XCTestCase {

    override func setUpWithError() throws {
        continueAfterFailure = true
    }

    // MARK: - The phone as the person left it

    func testState() throws {
        let label = ProcessInfo.processInfo.environment["STATE_LABEL"] ?? "state"
        let app = XCUIApplication()
        app.launchEnvironment["VELA_SKIP_LAUNCH_ANIMATION"] = "1"
        app.launch()
        settle(6)
        shoot(app, "\(label)-1-home")
        dump(app, "\(label)-1-home")

        // The account switcher: the rows and the total.
        openSwitcher(app)
        settle(2)
        shoot(app, "\(label)-2-switcher")
        dump(app, "\(label)-2-switcher")
        dismissSheet(app)

        // Settings, top to bottom.
        tapTab(["设置", "Settings"], in: app)
        settle(2)
        for page in 0..<5 {
            shoot(app, "\(label)-3-settings-\(page)")
            dump(app, "\(label)-3-settings-\(page)")
            swipePage(app, from: 0.75, to: 0.3)
            settle(1)
        }
        for _ in 0..<5 { swipePage(app, from: 0.3, to: 0.8) }
        tapTab(["钱包", "Wallet"], in: app)
        settle(1)
        shoot(app, "\(label)-4-home-again")
        app.terminate()
    }

    // MARK: - An internal fault

    func testInternalFault() throws {
        let app = launchInSpace(extraArguments: ["-vela.faultPool", "1,100"])
        tapTab(["钱包", "Wallet"], in: app)
        settle(15)
        shoot(app, "fault-1-home")
        dump(app, "fault-1-home")
        swipePage(app, from: 0.8, to: 0.4)
        settle(1)
        shoot(app, "fault-1-home-lower")
        let blamed = app.staticTexts.containing(NSPredicate(
            format: "label CONTAINS %@ OR label CONTAINS %@ OR label CONTAINS %@",
            "暂时连不上 Ethereum", "连不上 Ethereum", "Can't reach Ethereum"
        ))
        XCTAssertEqual(blamed.count, 0, "the home blamed Ethereum for a fault inside Vela")
        app.terminate()

        // The fault was the argument domain's: a plain launch reads again.
        let healed = launchInSpace()
        tapTab(["钱包", "Wallet"], in: healed)
        settle(12)
        shoot(healed, "fault-3-healed-home")
        healed.terminate()
    }

    // MARK: - Hide balance

    func testHiddenBalance() throws {
        let app = launchInSpace()
        tapTab(["钱包", "Wallet"], in: app)
        settle(8)
        // The person's own setting, recorded before the walk; a re-run after
        // a failed one starts from shown either way.
        let keptHidden = ProcessInfo.processInfo.environment["KEPT_HIDDEN"] == "1"
        if isHidden(app) { toggleHero(app); settle(2) }
        shoot(app, "hide-0-shown")
        note("hide-0-hero", heroLabel(app) ?? "nil")

        // On: tap the hero.
        toggleHero(app)
        settle(2)
        XCTAssertTrue(isHidden(app), "the hero is not hidden")
        shoot(app, "hide-1-home")
        dump(app, "hide-1-home")
        for page in 0..<3 {
            swipePage(app, from: 0.8, to: 0.35)
            settle(1)
            shoot(app, "hide-2-home-lower-\(page)")
            dump(app, "hide-2-home-lower-\(page)")
        }

        // Holdings → a token's detail.
        let holding = app.buttons.matching(NSPredicate(format: "label ENDSWITH %@", "、••••、••••")).firstMatch
        if holding.exists {
            reachElement(holding, in: app)
            holding.tap()
            settle(2.5)
            shoot(app, "hide-3-token-detail")
            dump(app, "hide-3-token-detail")
            closeTop(app)
        } else {
            XCTFail("no masked holding row on the home")
        }
        for _ in 0..<4 { swipePage(app, from: 0.35, to: 0.85) }
        settle(1)

        // Activity → a transfer's detail.
        let sent = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "已发送")).firstMatch
        if sent.exists {
            reachElement(sent, in: app)
            sent.tap()
            settle(2.5)
            shoot(app, "hide-4-transfer-detail")
            dump(app, "hide-4-transfer-detail")
            closeTop(app)
        } else {
            XCTFail("no sent transfer in the activity")
        }
        for _ in 0..<4 { swipePage(app, from: 0.35, to: 0.85) }
        settle(1)

        // The account switcher: rows and total.
        let account = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Parallel One")).firstMatch
        if account.exists { account.tap() } else { openSwitcher(app) }
        settle(2.5)
        shoot(app, "hide-5-switcher")
        dump(app, "hide-5-switcher")
        closeTop(app)

        // Visible on purpose: Send, Receive.
        app.buttons["转账"].firstMatch.tap()
        settle(3)
        shoot(app, "hide-6-send")
        dump(app, "hide-6-send")
        closeTop(app)
        app.buttons["收款"].firstMatch.tap()
        settle(3)
        shoot(app, "hide-7-receive")
        dump(app, "hide-7-receive")
        closeTop(app)
        restoreHidden(app, keptHidden)
    }

    /// The account switcher while hidden — rows and total — and a sent
    /// transfer's detail, each from the top of the home.
    func testHiddenSwitcherAndTransfer() throws {
        let app = launchInSpace()
        tapTab(["钱包", "Wallet"], in: app)
        settle(6)
        let keptHidden = ProcessInfo.processInfo.environment["KEPT_HIDDEN"] == "1"
        if !isHidden(app) { toggleHero(app); settle(2) }
        XCTAssertTrue(isHidden(app), "the hero is not hidden")

        let account = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Parallel One")).firstMatch
        XCTAssertTrue(account.waitForExistence(timeout: 5), "no account header")
        account.tap()
        settle(2.5)
        shoot(app, "hide-5-switcher")
        dump(app, "hide-5-switcher")
        closeTop(app)
        settle(1)

        // The sent transfer sits below the newer rows: scroll to it.
        let sent = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "已发送")).firstMatch
        var swipes = 0
        while swipes < 8, !(sent.exists && sent.isHittable) {
            swipePage(app, from: 0.75, to: 0.45)
            settle(0.8)
            swipes += 1
        }
        if sent.exists, sent.isHittable {
            sent.tap()
            settle(2.5)
            shoot(app, "hide-4-transfer-detail")
            dump(app, "hide-4-transfer-detail")
            closeTop(app)
        } else {
            XCTFail("no sent transfer in the activity")
        }
        restoreHidden(app, keptHidden)
    }

    /// Hiding the balance moves nothing under the hero: Receive / Send /
    /// Scan sit where they sat (they moved 9 pt at every toggle).
    func testHeroHoldsItsLine() throws {
        let app = launchInSpace()
        tapTab(["钱包", "Wallet"], in: app)
        settle(6)
        let keptHidden = ProcessInfo.processInfo.environment["KEPT_HIDDEN"] == "1"
        if isHidden(app) { toggleHero(app); settle(2) }
        let receive = app.buttons["收款"].firstMatch
        XCTAssertTrue(receive.waitForExistence(timeout: 5), "no Receive")
        let shownY = receive.frame.minY
        shoot(app, "hero-1-shown")
        toggleHero(app)
        settle(2)
        let hiddenY = receive.frame.minY
        shoot(app, "hero-2-hidden")
        note("hero-y", "shown \(shownY) hidden \(hiddenY)")
        XCTAssertEqual(shownY, hiddenY, "Receive moved when the balance was hidden")
        restoreHidden(app, keptHidden)
    }

    /// Hide balance put back to the person's own setting, and nothing else.
    func testRestoreHidden() throws {
        let app = launchInSpace()
        settle(4)
        restoreHidden(app, ProcessInfo.processInfo.environment["KEPT_HIDDEN"] == "1")
    }

    /// Hide balance back to what the person had.
    private func restoreHidden(_ app: XCUIApplication, _ keptHidden: Bool) {
        // Back out of any page that hides the tab bar first.
        var backs = 0
        while backs < 4, !app.buttons["钱包"].exists, !app.buttons["Wallet"].exists {
            closeTop(app)
            backs += 1
        }
        tapTab(["钱包", "Wallet"], in: app)
        settle(2)
        for _ in 0..<4 { swipePage(app, from: 0.3, to: 0.85) }
        if isHidden(app) != keptHidden { toggleHero(app) }
        settle(2)
        shoot(app, "hide-9-restored")
        XCTAssertEqual(isHidden(app), keptHidden, "hide balance was not put back")
        app.terminate()
    }

    private func isHidden(_ app: XCUIApplication) -> Bool {
        app.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR label == %@", "显示余额", "Show balance")
        ).firstMatch.exists
    }

    /// Close whatever is on top: a sheet's ✕ (「关闭」), else a page's back
    /// (「返回」), else the sheet's grabber — never a row.
    private func closeTop(_ app: XCUIApplication) {
        let close = app.buttons.matching(NSPredicate(format: "label == %@ OR label == %@", "关闭", "Close"))
            .allElementsBoundByIndex.filter { $0.isHittable }.min { $0.frame.minY < $1.frame.minY }
        if let close {
            close.tap()
            settle(1.5)
            return
        }
        let back = app.buttons.matching(NSPredicate(format: "label == %@ OR label == %@", "返回", "Back"))
            .allElementsBoundByIndex.first { $0.isHittable }
        if let back {
            back.tap()
            settle(1.5)
            return
        }
        dismissSheet(app)
    }

    // MARK: - Out of the space

    func testLeaveSpace() throws {
        let app = XCUIApplication()
        app.launchEnvironment["VELA_SKIP_LAUNCH_ANIMATION"] = "1"
        app.launchEnvironment["VELA_PARALLEL_SPACE"] = "0"
        app.launch()
        settle(6)
        shoot(app, "leave-home")
        app.terminate()
    }

    // MARK: - Plumbing

    private func launchInSpace(extraArguments: [String] = []) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["VELA_SKIP_LAUNCH_ANIMATION"] = "1"
        app.launchEnvironment["VELA_PARALLEL_SPACE"] = "1"
        app.launchEnvironment["VELA_PARALLEL_SIGNER"] = "0"
        app.launchArguments += extraArguments
        app.launch()
        XCTAssertTrue(app.staticTexts["PARALLEL SPACE"].waitForExistence(timeout: 30), "not in the parallel space")
        return app
    }

    private func reachElement(_ element: XCUIElement, in app: XCUIApplication) {
        let screen = app.frame.height
        var swipes = 0
        while swipes < 8 {
            if element.exists {
                let frame = element.frame
                if frame.maxY > screen * 0.75 {
                    swipePage(app, from: 0.55, to: 0.3)
                } else if frame.minY < screen * 0.2 {
                    swipePage(app, from: 0.3, to: 0.55)
                } else {
                    break
                }
            } else {
                swipePage(app, from: 0.6, to: 0.35)
            }
            swipes += 1
            settle(0.8)
        }
    }

    /// The hero's figure reads "¥1.49 CNY"; its caption "总余额 · CNY" is not it.
    private static let heroFigure = NSPredicate(
        format: "label ENDSWITH %@ AND NOT (label CONTAINS %@)", " CNY", "·"
    )

    private func heroLabel(_ app: XCUIApplication) -> String? {
        let hero = app.descendants(matching: .any).matching(Self.heroFigure).firstMatch
        return hero.exists ? hero.label : nil
    }

    /// The hero figure is the hide-balance toggle.
    private func toggleHero(_ app: XCUIApplication) {
        let hidden = app.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR label == %@", "显示余额", "Show balance")
        ).firstMatch
        if hidden.exists {
            hidden.tap()
            return
        }
        let shown = app.descendants(matching: .any).matching(Self.heroFigure).firstMatch
        if shown.exists {
            shown.tap()
        } else {
            XCTFail("no hero figure to toggle")
        }
    }

    private func openSwitcher(_ app: XCUIApplication) {
        // The account name at the top left opens the switcher.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.08)).tap()
    }

    /// A sheet goes down by its grabber — never a tap on a row (a row's ✕
    /// removes an account from the device).
    private func dismissSheet(_ app: XCUIApplication) {
        let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.07))
        let end = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.98))
        start.press(forDuration: 0.05, thenDragTo: end)
        settle(1.5)
    }

    private func tapTab(_ labels: [String], in app: XCUIApplication) {
        for label in labels {
            let button = app.buttons[label]
            if button.exists {
                button.tap()
                return
            }
            let matches = app.staticTexts.matching(identifier: label)
            if matches.count > 0 {
                matches.element(boundBy: matches.count - 1).tap()
                return
            }
        }
        XCTFail("no tab called any of \(labels)")
    }

    private func swipePage(_ app: XCUIApplication, from: CGFloat, to: CGFloat) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: from))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: to)))
    }

    private func settle(_ seconds: TimeInterval) {
        Thread.sleep(forTimeInterval: seconds)
    }

    private func shoot(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func dump(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(string: app.debugDescription)
        attachment.name = name + "-tree"
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func note(_ name: String, _ text: String) {
        let attachment = XCTAttachment(string: text)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
