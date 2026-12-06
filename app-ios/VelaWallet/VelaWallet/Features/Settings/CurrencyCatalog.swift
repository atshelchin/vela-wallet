//
//  CurrencyCatalog.swift
//  VelaWallet
//
//  Which currencies the picker offers, and what each one is called.
//
//  The LIST is the core's (spec 111 B5): exactly the display currencies there
//  is a Chainlink feed for, USD first (`price_feeds_json`'s
//  `display_currencies`). A code outside it is shown as USD by the core and
//  is never offered here. The NAMES are data here — one English name per
//  code, the shape this picker has always drawn.
//
//  **Not their symbols.** What a currency's figure is written with is the
//  core's rule (`FiatSign`, `fiatSymbol(code:language:)`), and Settings' row
//  and picker ask it like every figure does.
//
//  Shared by `SettingsFixtures` and `SettingsLive` since spec 050, for one
//  reason: the gallery board and the live screen must offer the same
//  currencies, and two copies of that list is how they stop.
//

import Foundation

enum CurrencyCatalog {

    struct Entry {
        let code: String
        /// Provider data, not corpus copy.
        let name: String
    }

    /// The display currencies, in the core's order, each with its name.
    static let entries: [Entry] = PriceFeeds.table.displayCurrencies.map {
        Entry(code: $0, name: names[$0] ?? $0)
    }

    private static let names: [String: String] = [
        "USD": "US Dollar",
        "EUR": "Euro",
        "GBP": "British Pound",
        "JPY": "Japanese Yen",
        "CNY": "Chinese Yuan",
        "AUD": "Australian Dollar",
        "CHF": "Swiss Franc",
        "CAD": "Canadian Dollar",
        "KRW": "South Korean Won",
        "SGD": "Singapore Dollar",
        "BRL": "Brazilian Real",
        "MXN": "Mexican Peso",
        "PHP": "Philippine Peso",
        "NZD": "New Zealand Dollar",
        "TRY": "Turkish Lira",
        "IDR": "Indonesian Rupiah",
        "ARS": "Argentine Peso",
    ]

    /// `nil` for a code the catalog does not know — which is a real case: the
    /// core will happily carry a code this list has never heard of, because the
    /// person's device region chose it.
    static func entry(_ code: String) -> Entry? {
        entries.first { $0.code == code }
    }
}
