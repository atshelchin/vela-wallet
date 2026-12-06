//
//  NativeStrengthsP3UITests.swift
//  VelaWalletUITests
//
//  Native parity Phase 3 on a simulator: the doors from outside the app and
//  the links it claims, opened the way iOS opens them.
//
//  - The Home Screen's quick actions: the app icon, pressed and held on the
//    SpringBoard, and its Receive / Scan / Send.
//  - A widget's button: `velawallet://scan`, opened by the system.
//
//  In the parallel space, so a wallet is open; the language is
//  `TEST_RUNNER_VELA_P3_LANG` (`en` or `zh`). Screenshots are attached.
//

import XCTest

final class NativeStrengthsP3UITests: XCTestCase {

    private var lang: String { ProcessInfo.processInfo.environment["VELA_P3_LANG"] ?? "en" }
    private func w(_ en: String, _ zh: String) -> String { lang == "zh" ? zh : en }

    override func setUpWithError() throws {
        continueAfterFailure = false
        try XCTSkipUnless(DeviceSafety.onSimulator, "drives the SpringBoard and the parallel space: simulator only")
    }

    private func launch() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["VELA_PARALLEL_SPACE"] = "1"
        app.launchEnvironment["VELA_LANG"] = lang
        app.launchEnvironment["VELA_SKIP_LAUNCH_ANIMATION"] = "1"
        app.launchArguments += ["-AppleLanguages", lang == "zh" ? "(zh-Hans)" : "(en)"]
        app.launch()
        // The home's header, by its identifier: the name in it is the device's
        // ("Parallel One") until the registry answers, then the record's ("Interleave").
        let name = app.descendants(matching: .any)["wallet.header.name"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 90), "the wallet never opened")
        return app
    }

    // MARK: - A widget's button

    /// `velawallet://scan`, as a widget's button opens it: the scanner.
    func testAWidgetsScanButtonOpensTheScanner() throws {
        let app = launch()
        XCUIDevice.shared.system.open(URL(string: "velawallet://scan")!)
        let scanner = app.staticTexts.containing(
            NSPredicate(format: "label CONTAINS %@", w("camera", "相机"))
        ).firstMatch
        XCTAssertTrue(scanner.waitForExistence(timeout: 20) || app.otherElements["scan.fixtureFrame"].exists,
                      "the scanner did not open")
        attach(app.screenshot(), named: "door-scan-\(lang)")
        app.terminate()
    }

    // MARK: - Quick actions

    /// The icon, held on the Home Screen: Receive opens Receive.
    func testAQuickActionOpensItsDoor() throws {
        let app = launch()
        settle(2)
        XCUIDevice.shared.press(.home)
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let icon = springboard.icons["Vela Wallet"]
        XCTAssertTrue(icon.waitForExistence(timeout: 20), "no app icon on the Home Screen")
        icon.press(forDuration: 1.6)
        let action = springboard.buttons[w("Receive", "收款")]
        XCTAssertTrue(action.waitForExistence(timeout: 10), "the quick action is not offered")
        attach(springboard.screenshot(), named: "quick-actions-\(lang)")
        action.tap()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 20), "the app did not come forward")
        let receive = app.staticTexts[w("Receive", "收款")].firstMatch
        XCTAssertTrue(receive.waitForExistence(timeout: 20), "Receive did not open")
        let line = app.staticTexts.containing(
            NSPredicate(format: "label CONTAINS %@", w("One address", "同一地址"))
        ).firstMatch
        XCTAssertTrue(line.waitForExistence(timeout: 10), "the receive list is not up")
        attach(app.screenshot(), named: "quick-action-receive-\(lang)")
        app.terminate()
    }

    private func settle(_ seconds: TimeInterval) {
        Thread.sleep(forTimeInterval: seconds)
    }

    private func attach(_ screenshot: XCUIScreenshot, named name: String) {
        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
