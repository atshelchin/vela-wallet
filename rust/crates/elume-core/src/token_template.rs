//! The standard ERC-20 functions of a token a list names, rendered with the
//! list's symbol and decimals when no ERC-7730 descriptor covers the call
//! ("per Uniswap Labs Default: send 1.5 USDC to 0x…").
//!
//! The rendering is a declaration (basis Claim): the list's word that the
//! address is that token, and the ERC-20 standard's meaning of the
//! function. It is the stronger, attributed case of what the report does
//! for an unknown token (elume's ERC-20 template chosen by the selector
//! alone, an inference). The token's own `symbol()` / `decimals()`, once
//! read, supersede the list's (the amounts are restated in the token's
//! own units), and a disagreement between the two is said, both standing.
//! The token's code decides what the call does; the template does not.
//!
//! Onay does the same (`app/src/clear-signing/render.ts`: a listed token
//! renders with the bundled ERC-20 template, the list a claim of its
//! publisher).

use facet::Facet;
use num_bigint::BigInt;
use serde::{Deserialize, Serialize};

use crate::clear_signing::value;
use crate::inspect::Basis;

/// Amounts at or above 2^128 raw units are unlimited in effect (the
/// report's own threshold).
fn unlimited(n: &BigInt) -> bool {
    n.bits() > 128
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TokenFunction {
    Transfer,
    TransferFrom,
    Approve,
    IncreaseAllowance,
    DecreaseAllowance,
    /// EIP-2612 `permit(owner, spender, value, deadline, v, r, s)`.
    Permit,
}

impl TokenFunction {
    #[must_use]
    pub fn of(selector: [u8; 4]) -> Option<Self> {
        Some(match selector {
            [0xa9, 0x05, 0x9c, 0xbb] => Self::Transfer,
            [0x23, 0xb8, 0x72, 0xdd] => Self::TransferFrom,
            [0x09, 0x5e, 0xa7, 0xb3] => Self::Approve,
            [0x39, 0x50, 0x93, 0x51] => Self::IncreaseAllowance,
            [0xa4, 0x57, 0xc2, 0xd7] => Self::DecreaseAllowance,
            [0xd5, 0x05, 0xac, 0xcf] => Self::Permit,
            _ => return None,
        })
    }

    #[must_use]
    pub fn signature(self) -> &'static str {
        match self {
            Self::Transfer => "transfer(address,uint256)",
            Self::TransferFrom => "transferFrom(address,address,uint256)",
            Self::Approve => "approve(address,uint256)",
            Self::IncreaseAllowance => "increaseAllowance(address,uint256)",
            Self::DecreaseAllowance => "decreaseAllowance(address,uint256)",
            Self::Permit => "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
        }
    }

    /// How many 32-byte words its arguments take.
    fn words(self) -> usize {
        match self {
            Self::Transfer | Self::Approve | Self::IncreaseAllowance | Self::DecreaseAllowance => 2,
            Self::TransferFrom => 3,
            Self::Permit => 7,
        }
    }
}

/// Who names the token, and so whose word the symbol and decimals are.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TokenNamedBy {
    /// A token list (its id, title, publisher).
    TokenList {
        list: String,
        title: String,
        publisher: String,
    },
    /// elume's own small token table (the issuer's published address).
    ElumeTable { issuer: String },
}

/// A token's naming from a list or elume's table.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListedToken {
    pub symbol: String,
    pub decimals: u8,
    pub by: TokenNamedBy,
}

/// What the token itself answered (`symbol()`, `decimals()`), where read.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct OwnAnswers {
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    pub basis: Option<Basis>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TemplateRole {
    To,
    From,
    Spender,
    Owner,
    Amount,
    Deadline,
    Signature,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TemplateRow {
    pub role: TemplateRole,
    pub label: String,
    /// Checksummed, for an address row.
    pub address: Option<String>,
    /// The raw integer, for an amount or a time.
    pub raw: Option<String>,
    /// In the token's units with its symbol (`1.5 USDC`), `unlimited in
    /// effect (…)`, a unix time, or the address.
    pub text: String,
}

/// The token's naming the rendering uses, and whose it is.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum UnitsFrom {
    /// The list's (or elume's table's) symbol and decimals.
    Listed,
    /// The token's own answers, which supersede the list's.
    TokenItself,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TemplateDisagreement {
    pub field: String,
    pub listed: String,
    pub own: String,
    pub statement: String,
}

/// A call to a listed token, rendered by the ERC-20 standard's template.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TokenCallRendering {
    pub erc20_function: TokenFunction,
    pub signature: String,
    /// The intent, as the template words it: `Send`, `Send from`,
    /// `Approve`, `Increase allowance`, `Decrease allowance`, `Permit`.
    pub intent: String,
    /// The one canonical sentence: `per Uniswap Labs Default: send 1.5 USDC to 0x…`.
    pub sentence: String,
    pub rows: Vec<TemplateRow>,
    pub listed: ListedToken,
    pub units_from: UnitsFrom,
    pub disagreements: Vec<TemplateDisagreement>,
    /// Who the rendering rests on, in words: the list (or elume's table)
    /// naming the token, and the standard's meaning of the function.
    pub basis: Basis,
}

fn per(by: &TokenNamedBy) -> String {
    match by {
        TokenNamedBy::TokenList { title, .. } => title.clone(),
        TokenNamedBy::ElumeTable { issuer } => format!("elume's token list ({issuer})"),
    }
}

fn amount_text(n: &BigInt, decimals: u8, symbol: &str) -> String {
    if unlimited(n) {
        format!(
            "unlimited in effect ({} {symbol})",
            value::with_decimals(n, u32::from(decimals))
        )
    } else {
        format!("{} {symbol}", value::with_decimals(n, u32::from(decimals)))
    }
}

/// The rendering, when the calldata is a standard ERC-20 function of a
/// listed token whose arguments fit it. `None` otherwise (another
/// function, or the bytes do not fit: the report's decoding says so).
#[must_use]
pub fn render(data: &[u8], listed: &ListedToken, own: &OwnAnswers) -> Option<TokenCallRendering> {
    let selector: [u8; 4] = data.get(..4)?.try_into().ok()?;
    let function = TokenFunction::of(selector)?;
    let args = &data[4..];
    if args.len() != function.words() * 32 {
        return None;
    }
    let word = |i: usize| &args[i * 32..(i + 1) * 32];
    let address = |i: usize| -> Option<String> {
        let w = word(i);
        let a: [u8; 20] = w[12..].try_into().ok()?;
        w[..12].iter().all(|b| *b == 0).then(|| value::checksum(&a))
    };
    let number = |i: usize| value::unsigned(word(i));

    let (symbol, decimals, units_from) = match (&own.symbol, own.decimals) {
        (Some(s), Some(d)) => (s.clone(), d, UnitsFrom::TokenItself),
        _ => (listed.symbol.clone(), listed.decimals, UnitsFrom::Listed),
    };
    // Which units the amounts use, said as they are: the token's own only
    // when it answered both its symbol and its decimals.
    let uses = match units_from {
        UnitsFrom::TokenItself => "the amounts use the token's own",
        UnitsFrom::Listed => "the amounts use the list's (the token's own decimals are not known)",
    };
    let mut disagreements = Vec::new();
    if let Some(s) = &own.symbol
        && *s != listed.symbol
    {
        disagreements.push(TemplateDisagreement {
            field: "symbol".into(),
            listed: listed.symbol.clone(),
            own: s.clone(),
            statement: format!(
                "{} gives the token's symbol as {}; the token's own symbol() answers {s}. Both stand; {uses}.",
                per(&listed.by),
                listed.symbol
            ),
        });
    }
    if let Some(d) = own.decimals
        && d != listed.decimals
    {
        disagreements.push(TemplateDisagreement {
            field: "decimals".into(),
            listed: listed.decimals.to_string(),
            own: d.to_string(),
            statement: format!(
                "{} gives the token's decimals as {}; the token's own decimals() answers {d}. Both stand; {uses}.",
                per(&listed.by),
                listed.decimals
            ),
        });
    }

    let addr_row = |role: TemplateRole, label: &str, i: usize| -> Option<TemplateRow> {
        let a = address(i)?;
        Some(TemplateRow {
            role,
            label: label.into(),
            text: a.clone(),
            address: Some(a),
            raw: None,
        })
    };
    let amount_row = |i: usize| {
        let n = number(i);
        TemplateRow {
            role: TemplateRole::Amount,
            label: "Amount".into(),
            address: None,
            raw: Some(n.to_string()),
            text: amount_text(&n, decimals, &symbol),
        }
    };
    let (intent, rows) = match function {
        TokenFunction::Transfer => (
            "Send",
            vec![amount_row(1), addr_row(TemplateRole::To, "To", 0)?],
        ),
        TokenFunction::TransferFrom => (
            "Send from",
            vec![
                amount_row(2),
                addr_row(TemplateRole::From, "From", 0)?,
                addr_row(TemplateRole::To, "To", 1)?,
            ],
        ),
        TokenFunction::Approve => (
            "Approve",
            vec![
                addr_row(TemplateRole::Spender, "Spender", 0)?,
                amount_row(1),
            ],
        ),
        TokenFunction::IncreaseAllowance => (
            "Increase allowance",
            vec![
                addr_row(TemplateRole::Spender, "Spender", 0)?,
                amount_row(1),
            ],
        ),
        TokenFunction::DecreaseAllowance => (
            "Decrease allowance",
            vec![
                addr_row(TemplateRole::Spender, "Spender", 0)?,
                amount_row(1),
            ],
        ),
        TokenFunction::Permit => {
            let deadline = number(3);
            (
                "Permit",
                vec![
                    addr_row(TemplateRole::Owner, "Owner", 0)?,
                    addr_row(TemplateRole::Spender, "Spender", 1)?,
                    amount_row(2),
                    TemplateRow {
                        role: TemplateRole::Deadline,
                        label: "Deadline".into(),
                        address: None,
                        raw: Some(deadline.to_string()),
                        text: format!("unix time {deadline}"),
                    },
                    TemplateRow {
                        role: TemplateRole::Signature,
                        label: "Signature".into(),
                        address: None,
                        raw: None,
                        text: "v, r, s: the owner's EIP-2612 signature".into(),
                    },
                ],
            )
        }
    };
    let text = |role: TemplateRole| {
        rows.iter()
            .find(|r| r.role == role)
            .map_or("", |r| r.text.as_str())
    };
    let amount = text(TemplateRole::Amount);
    let action = match function {
        TokenFunction::Transfer => format!("send {amount} to {}", text(TemplateRole::To)),
        TokenFunction::TransferFrom => format!(
            "send {amount} from {} to {}",
            text(TemplateRole::From),
            text(TemplateRole::To)
        ),
        TokenFunction::Approve => {
            format!("allow {} to spend {amount}", text(TemplateRole::Spender))
        }
        TokenFunction::IncreaseAllowance => format!(
            "raise {}'s allowance by {amount}",
            text(TemplateRole::Spender)
        ),
        TokenFunction::DecreaseAllowance => format!(
            "lower {}'s allowance by {amount}",
            text(TemplateRole::Spender)
        ),
        TokenFunction::Permit => format!(
            "submit {}'s permit letting {} spend {amount} until {}",
            text(TemplateRole::Owner),
            text(TemplateRole::Spender),
            text(TemplateRole::Deadline)
        ),
    };
    let named = match &listed.by {
        TokenNamedBy::TokenList {
            title, publisher, ..
        } => format!(
            "{} list {title} naming this address as {}",
            crate::lists::possessive(publisher),
            listed.symbol
        ),
        TokenNamedBy::ElumeTable { issuer } => format!(
            "elume's token list ({issuer}) naming this address as {}",
            listed.symbol
        ),
    };
    Some(TokenCallRendering {
        erc20_function: function,
        signature: function.signature().into(),
        intent: intent.into(),
        sentence: format!("per {}: {action}", per(&listed.by)),
        rows,
        listed: listed.clone(),
        units_from,
        disagreements,
        basis: Basis::claim(format!(
            "{named}, and the ERC-20 standard's meaning of {}",
            function.signature()
        )),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn word_addr(a: &str) -> String {
        format!("{:0>64}", a.trim_start_matches("0x"))
    }
    fn word_num(n: u128) -> String {
        format!("{n:064x}")
    }
    fn data(selector: &str, words: &[String]) -> Vec<u8> {
        value::decode_hex(&format!("{selector}{}", words.concat())).unwrap()
    }
    fn usdc() -> ListedToken {
        ListedToken {
            symbol: "USDC".into(),
            decimals: 6,
            by: TokenNamedBy::TokenList {
                list: "uniswap-default".into(),
                title: "Uniswap Labs Default".into(),
                publisher: "Uniswap Labs".into(),
            },
        }
    }
    const BOB: &str = "0x4675c7e5baafbffbca748158becba61ef3b0a263";

    #[test]
    fn a_listed_tokens_transfer_is_its_lists_word() {
        let d = data("0xa9059cbb", &[word_addr(BOB), word_num(1_500_000)]);
        let r = render(&d, &usdc(), &OwnAnswers::default()).unwrap();
        assert_eq!(
            r.sentence,
            "per Uniswap Labs Default: send 1.5 USDC to 0x4675C7e5BaAFBFFbca748158bEcBA61ef3b0a263"
        );
        assert_eq!(r.units_from, UnitsFrom::Listed);
        assert!(
            matches!(&r.basis, Basis::Claim { source } if source.starts_with("Uniswap Labs' list Uniswap Labs Default naming this address as USDC"))
        );
    }

    /// Review 5, 16: the token's own symbol differs from the list's and its
    /// own decimals are unknown: the amounts use the list's, and say so.
    #[test]
    fn a_symbol_disagreement_says_whose_units_are_used() {
        let d = data("0xa9059cbb", &[word_addr(BOB), word_num(1_500_000)]);
        let own = OwnAnswers {
            symbol: Some("USDC.e".into()),
            decimals: None,
            basis: Some(Basis::claim("the token's own symbol()")),
        };
        let r = render(&d, &usdc(), &own).unwrap();
        assert_eq!(r.units_from, UnitsFrom::Listed);
        let s = &r.disagreements[0].statement;
        assert!(!s.contains("the amounts use the token's own"), "{s}");
        assert!(s.contains("the amounts use the list's"), "{s}");
    }

    #[test]
    fn the_tokens_own_answers_supersede_and_disagree() {
        let d = data("0xa9059cbb", &[word_addr(BOB), word_num(1_500_000)]);
        let own = OwnAnswers {
            symbol: Some("USDC".into()),
            decimals: Some(18),
            basis: Some(Basis::claim("the token's own decimals()")),
        };
        let r = render(&d, &usdc(), &own).unwrap();
        assert_eq!(r.units_from, UnitsFrom::TokenItself);
        assert_eq!(r.rows[0].text, "0.0000000000015 USDC");
        assert_eq!(r.disagreements.len(), 1);
        assert_eq!(r.disagreements[0].field, "decimals");
        assert!(r.disagreements[0].statement.contains("Both stand"));
        // Agreeing answers: superseded, no disagreement.
        let own = OwnAnswers {
            decimals: Some(6),
            ..own
        };
        let r = render(&d, &usdc(), &own).unwrap();
        assert!(r.disagreements.is_empty());
        assert_eq!(r.rows[0].text, "1.5 USDC");
    }

    #[test]
    fn every_standard_function() {
        let max = "f".repeat(64);
        let cases = [
            (
                "0x095ea7b3",
                vec![word_addr(BOB), max.clone()],
                "allow 0x4675C7e5BaAFBFFbca748158bEcBA61ef3b0a263 to spend unlimited in effect (",
            ),
            (
                "0x23b872dd",
                vec![word_addr(BOB), word_addr(BOB), word_num(2_000_000)],
                "send 2 USDC from",
            ),
            (
                "0x39509351",
                vec![word_addr(BOB), word_num(1)],
                "raise 0x4675C7e5BaAFBFFbca748158bEcBA61ef3b0a263's allowance by 0.000001 USDC",
            ),
            ("0xa457c2d7", vec![word_addr(BOB), word_num(1)], "lower"),
            (
                "0xd505accf",
                vec![
                    word_addr(BOB),
                    word_addr(BOB),
                    word_num(5),
                    word_num(1_800_000_000),
                    word_num(27),
                    word_num(1),
                    word_num(2),
                ],
                "until unix time 1800000000",
            ),
        ];
        for (sel, words, says) in cases {
            let r = render(&data(sel, &words), &usdc(), &OwnAnswers::default()).unwrap();
            assert!(r.sentence.contains(says), "{sel}: {}", r.sentence);
        }
        // Another function, or bytes that do not fit: no rendering.
        assert!(
            render(
                &data("0x70a08231", &[word_addr(BOB)]),
                &usdc(),
                &OwnAnswers::default()
            )
            .is_none()
        );
        assert!(
            render(
                &data("0xa9059cbb", &[word_addr(BOB)]),
                &usdc(),
                &OwnAnswers::default()
            )
            .is_none()
        );
        let dirty = format!("{:f>64}", BOB.trim_start_matches("0x"));
        assert!(
            render(
                &data("0xa9059cbb", &[dirty, word_num(1)]),
                &usdc(),
                &OwnAnswers::default()
            )
            .is_none()
        );
        let table = ListedToken {
            by: TokenNamedBy::ElumeTable {
                issuer: "Circle".into(),
            },
            ..usdc()
        };
        let r = render(
            &data("0xa9059cbb", &[word_addr(BOB), word_num(1)]),
            &table,
            &OwnAnswers::default(),
        )
        .unwrap();
        assert!(
            r.sentence
                .starts_with("per elume's token list (Circle): send")
        );
    }
}
