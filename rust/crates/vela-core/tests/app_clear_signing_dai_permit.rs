//! DAI's own permit, read clearly (spec 111 follow-up).
//!
//! `Permit(address holder,address spender,uint256 nonce,uint256 expiry,bool
//! allowed)` is older than ERC-2612 and shaped differently: no amount — a
//! boolean that sets the spender's allowance to `type(uint256).max` or to
//! zero — and an `expiry` of 0 that never comes. Once fetched descriptors
//! went (spec 111) it fell to raw typed data, on one of the wallet's four
//! built-in stablecoins, in the shape a drainer asks for most. These cases
//! drive the reading through the machine the way a shell does, and pin that
//! the approval guard's warning and the held confirm still come with it.
//!
//! Which registry DAI takes this permit was read on chain (2026-12-06,
//! `DAI_STYLE_PERMIT_TOKENS`): Ethereum's and Polygon's PoS DAI do;
//! Optimism's, Arbitrum's, Unichain's and X Layer's take ERC-2612; BNB
//! Chain's and Base's take no permit at all.

#![cfg(feature = "crux")]

mod support;

use serde_json::{json, Value};
use support::DomainDriver;
use vela_core::app::approval_guard::{self, ApprovalGuard, GuardSurface};
use vela_core::app::clear_signing::{
    ClearFieldRole, ClearLineSource, ClearLocale, ClearOperation as Op, ClearProbe,
    ClearProvenance, ClearRisk, ClearShellResult as Res, ClearSignField, ClearSignResult,
    ClearSigning, ClearSigningView, ClearSurface, ClearTerm, Event,
};
use vela_core::app::sign_confirm::{guarded_posture, Posture, HOLD_TO_CONFIRM_MS};

type Sut = DomainDriver<ClearSigning>;

/// 2025-08-09, epoch ms.
const NOW: f64 = 1_754_700_000_000.0;

const DAI_ETHEREUM: &str = "0x6b175474e89094c44da98b954eedeac495271d0f";
const DAI_POLYGON: &str = "0x8f3cf7ad23cd3cadbd9735aff958023239c6a063";
/// The registry's DAI on Optimism: it takes ERC-2612, not DAI's permit.
const DAI_OPTIMISM: &str = "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1";
const USDC_ETHEREUM: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const HOLDER: &str = "0xaf5e8917831ef08a64e18b2cde9f8f5d32c7b3e1";
const DRAINER: &str = "0x0000000000000000000000000000000000badbad";
/// 1inch's Aggregation Router V6 — a contract the wallet knows by name.
const ONEINCH: &str = "0x111111125421ca6dc452d289314280a0f8842a65";

fn permit_types() -> Value {
    json!([
        { "name": "holder", "type": "address" },
        { "name": "spender", "type": "address" },
        { "name": "nonce", "type": "uint256" },
        { "name": "expiry", "type": "uint256" },
        { "name": "allowed", "type": "bool" },
    ])
}

/// Ethereum's DAI domain, as `DOMAIN_SEPARATOR()` answers it.
fn ethereum_domain(verifying_contract: &str, chain_id: u32) -> (Value, Value) {
    (
        json!([
            { "name": "name", "type": "string" },
            { "name": "version", "type": "string" },
            { "name": "chainId", "type": "uint256" },
            { "name": "verifyingContract", "type": "address" },
        ]),
        json!({
            "name": "Dai Stablecoin",
            "version": "1",
            "chainId": chain_id,
            "verifyingContract": verifying_contract,
        }),
    )
}

fn dai_permit(domain: (Value, Value), message: Value) -> Value {
    json!({
        "types": { "EIP712Domain": domain.0, "Permit": permit_types() },
        "primaryType": "Permit",
        "domain": domain.1,
        "message": message,
    })
}

fn message(spender: &str, nonce: Value, expiry: Value, allowed: Value) -> Value {
    json!({
        "holder": HOLDER,
        "spender": spender,
        "nonce": nonce,
        "expiry": expiry,
        "allowed": allowed,
    })
}

/// A DAI permit on Ethereum's DAI.
fn ethereum_permit(allowed: bool, expiry: u64) -> Value {
    dai_permit(
        ethereum_domain(DAI_ETHEREUM, 1),
        message(
            ONEINCH,
            json!("7"),
            json!(expiry.to_string()),
            json!(allowed),
        ),
    )
}

/// Read one typed-data request to its end: the clock, then whatever the
/// chain is asked — each token in `tokens` answering `(address, decimals,
/// symbol)`, every other read failing. Returns the view and every operation
/// the machine asked for after the clock.
fn read(typed: &Value, chain_id: u32, tokens: &[(&str, u64, &str)]) -> (ClearSigningView, Vec<Op>) {
    let mut sut = Sut::new();
    let ops = sut.dispatch(Event::ResolveTypedData {
        typed_data_json: typed.to_string(),
        chain_id,
        locale: ClearLocale::default(),
        from: Some(HOLDER.to_owned()),
    });
    if ops.is_empty() {
        // Concluded on arrival (typed data with no verifying contract is
        // blind before anything is asked).
        return (sut.view(), ops);
    }
    assert_eq!(ops, vec![Op::Now], "every resolution starts with the clock");
    let mut asked = sut.resolve(Res::Clock { now_ms: NOW });
    let mut seen = asked.clone();
    for _ in 0..50 {
        let outstanding = sut.outstanding();
        let Some(op) = outstanding
            .iter()
            .find(|op| !matches!(op, Op::Timer { .. }))
            .or_else(|| outstanding.first())
            .cloned()
        else {
            let view = sut.view();
            assert!(!view.resolving, "still reading");
            return (view, seen);
        };
        let answer = match &op {
            Op::RpcEthCall {
                chain_id,
                to,
                probe,
                ..
            } => {
                let token = tokens.iter().find(|(a, ..)| a.eq_ignore_ascii_case(to));
                let result = match (probe, token) {
                    (ClearProbe::Decimals, Some((_, decimals, _))) => {
                        Some(format!("0x{decimals:064x}"))
                    }
                    (ClearProbe::Symbol, Some((_, _, symbol))) => {
                        let mut body: String = symbol.bytes().map(|b| format!("{b:02x}")).collect();
                        while body.len() % 64 != 0 {
                            body.push('0');
                        }
                        Some(format!("0x{:064x}{:064x}{body}", 32, symbol.len()))
                    }
                    _ => None,
                };
                Res::RpcAnswer {
                    probe: *probe,
                    chain_id: *chain_id,
                    to: to.clone(),
                    rpc_error: result.is_none(),
                    result,
                }
            }
            Op::Timer { token, .. } => Res::TimedOut { token: *token },
            other => unreachable!("a DAI permit asks nothing else: {other:?}"),
        };
        asked = sut.resolve_matching(|o| *o == op, answer);
        seen.extend(asked.clone());
    }
    panic!("the request never finished reading");
}

fn result(view: &ClearSigningView) -> ClearSignResult {
    assert_eq!(view.surface, ClearSurface::ClearSign, "read clearly");
    view.result.clone().expect("a reading")
}

fn field<'r>(result: &'r ClearSignResult, label: &str) -> &'r ClearSignField {
    result
        .fields
        .iter()
        .find(|f| f.label == label)
        .unwrap_or_else(|| panic!("no {label} row in {:?}", result.fields))
}

fn labels(result: &ClearSignResult) -> Vec<&str> {
    result.fields.iter().map(|f| f.label.as_str()).collect()
}

// ---------------------------------------------------------------------------
// Ethereum's DAI
// ---------------------------------------------------------------------------

/// The drainer's favourite: `allowed: true`, `expiry: 0`. Every DAI the
/// account holds, now or later, to a spender, with a signature that can be
/// redeemed at any time. The sheet says all of it, in Vela's own words, and
/// grades it danger.
#[test]
fn an_unlimited_never_expiring_dai_permit_is_read_as_the_danger_it_is() {
    let (view, asked) = read(&ethereum_permit(true, 0), 1, &[]);
    assert!(
        asked.is_empty(),
        "built in, and DAI is the registry's: {asked:?}"
    );
    let r = result(&view);

    assert_eq!(r.intent, "Authorize spending of tokens");
    assert_eq!(r.intent_term, Some(ClearTerm::IntentAuthorizeSpending));
    assert_eq!(r.provenance, ClearProvenance::BuiltIn);
    assert!(r.verified, "shipped with the app");
    assert_eq!(r.reading.source, ClearLineSource::Vela, "Vela's own decode");
    assert!(r.reading.allowance);
    assert_eq!(
        r.contract_name.as_deref(),
        Some("DAI"),
        "the verifying contract, named by the registry as an ERC-2612 permit's is"
    );
    assert_eq!(r.reading.contract_named_by, Some(ClearLineSource::BuiltIn));
    assert_eq!(r.contract_address.as_deref(), Some(DAI_ETHEREUM));
    assert_eq!(r.risk, ClearRisk::Danger);
    assert!(!r.partial);

    assert_eq!(
        labels(&r),
        [
            "Max spending amount",
            "Token",
            "Spender",
            "Valid until",
            "Nonce"
        ],
        "the holder is the signer — never a row of its own"
    );

    let amount = field(&r, "Max spending amount");
    assert_eq!(amount.value, "Unlimited");
    assert!(amount.warning);
    assert_eq!(amount.value_term, Some(ClearTerm::ValueUnlimited));
    assert_eq!(amount.label_term, Some(ClearTerm::LabelMaxSpendingAmount));

    let token = field(&r, "Token");
    assert_eq!(token.value, "DAI", "the registry's DAI on Ethereum");
    assert_eq!(token.token_address.as_deref(), Some(DAI_ETHEREUM));
    assert!(!token.token_named_by_contract);
    assert_eq!(token.address, None, "the registry's name stands alone");

    let spender = field(&r, "Spender");
    assert_eq!(spender.role, ClearFieldRole::Spender);
    assert_eq!(spender.address.as_deref(), Some(ONEINCH));
    assert!(
        spender.value.contains("1inch"),
        "named as every other spender is: {}",
        spender.value
    );

    let expiry = field(&r, "Valid until");
    assert_eq!(expiry.value, "Never expires");
    assert_eq!(expiry.value_term, Some(ClearTerm::ValueNeverExpires));
    assert_eq!(expiry.label_term, Some(ClearTerm::LabelValidUntil));
    assert!(
        expiry.warning,
        "an unlimited grant that never lapses: said in the danger tone"
    );
    assert!(!expiry.expired);

    let nonce = field(&r, "Nonce");
    assert_eq!(nonce.value, "7");
    assert_eq!(nonce.label_term, Some(ClearTerm::LabelNonce));
}

/// With a deadline the signature lapses, and the sheet says when — as a
/// date, flagged once it has passed.
#[test]
fn an_unlimited_dai_permit_with_an_expiry_shows_its_date() {
    let (view, _) = read(&ethereum_permit(true, 1_900_000_000), 1, &[]);
    let r = result(&view);
    assert_eq!(r.risk, ClearRisk::Danger, "still every DAI");
    let expiry = field(&r, "Valid until");
    assert_ne!(expiry.value, "Never expires");
    assert!(expiry.value.contains("2030"), "a date: {}", expiry.value);
    assert_eq!(expiry.value_term, None);
    assert!(!expiry.warning, "a deadline is no danger of its own");
    assert!(!expiry.expired);

    let (view, _) = read(&ethereum_permit(true, 1_700_000_000), 1, &[]);
    let expiry = field(&result(&view), "Valid until").clone();
    assert!(expiry.expired, "November 2023 is before NOW");
}

/// `allowed: false` takes the allowance away: a Revoke, the token, the
/// spender — no amount, nothing unlimited, no danger.
#[test]
fn a_dai_permit_that_revokes_reads_as_a_revoke() {
    for expiry in [0, 1_900_000_000] {
        let (view, asked) = read(&ethereum_permit(false, expiry), 1, &[]);
        assert!(asked.is_empty());
        let r = result(&view);
        assert_eq!(r.intent, "Revoke");
        assert_eq!(r.intent_term, Some(ClearTerm::IntentRevoke));
        assert_eq!(r.provenance, ClearProvenance::BuiltIn);
        assert!(!r.reading.allowance, "it grants nothing");
        assert_ne!(r.risk, ClearRisk::Danger);
        assert!(r.fields.iter().all(|f| !f.warning), "{:?}", r.fields);
        assert_eq!(
            labels(&r),
            ["Token", "Spender", "Valid until", "Nonce"],
            "expiry {expiry}"
        );
        let token = field(&r, "Token");
        assert_eq!(token.value, "DAI");
        assert_eq!(token.label_term, Some(ClearTerm::LabelToken));
        let valid = field(&r, "Valid until");
        if expiry == 0 {
            assert_eq!(valid.value, "Never expires");
            assert_eq!(valid.value_term, Some(ClearTerm::ValueNeverExpires));
        } else {
            assert!(valid.value.contains("2030"), "{}", valid.value);
        }
    }
}

/// Polygon's PoS DAI takes the same message under its own domain — a
/// `salt` where Ethereum's has a `chainId` (read on chain).
#[test]
fn polygon_pos_dai_is_dai_too() {
    let domain = (
        json!([
            { "name": "name", "type": "string" },
            { "name": "version", "type": "string" },
            { "name": "verifyingContract", "type": "address" },
            { "name": "salt", "type": "bytes32" },
        ]),
        json!({
            "name": "(PoS) Dai Stablecoin",
            "version": "1",
            "verifyingContract": DAI_POLYGON,
            "salt": format!("0x{:064x}", 137),
        }),
    );
    let typed = dai_permit(domain, message(DRAINER, json!(0), json!(0), json!(true)));
    let (view, asked) = read(&typed, 137, &[]);
    assert!(asked.is_empty());
    let r = result(&view);
    assert_eq!(field(&r, "Token").value, "DAI");
    assert_eq!(field(&r, "Max spending amount").value, "Unlimited");
    assert_eq!(field(&r, "Valid until").value, "Never expires");
    assert_eq!(field(&r, "Nonce").value, "0", "a JSON number reads too");
    assert_eq!(r.risk, ClearRisk::Danger);
}

/// The message is signed as alloy coerces it: a JSON `"true"` is `true`.
#[test]
fn a_spelled_out_boolean_reads_as_the_boolean_it_spells() {
    let typed = dai_permit(
        ethereum_domain(DAI_ETHEREUM, 1),
        message(DRAINER, json!("0"), json!("0"), json!("true")),
    );
    let r = result(&read(&typed, 1, &[]).0);
    assert_eq!(field(&r, "Max spending amount").value, "Unlimited");
    let typed = dai_permit(
        ethereum_domain(DAI_ETHEREUM, 1),
        message(DRAINER, json!("0"), json!("0x0"), json!("false")),
    );
    let r = result(&read(&typed, 1, &[]).0);
    assert_eq!(r.intent, "Revoke");
    assert_eq!(
        field(&r, "Valid until").value,
        "Never expires",
        "hex 0 is 0"
    );
}

// ---------------------------------------------------------------------------
// Not the registry's DAI: an unverified token's DAI-style permit
// ---------------------------------------------------------------------------

/// The message is DAI's, but its verifying contract is no DAI that takes it.
/// The reading stands — what it grants is still every token, to that
/// spender — but no registry name is lent: USDC's address is no USDC permit
/// (USDC takes ERC-2612), and Optimism's DAI takes ERC-2612 too.
#[test]
fn a_registry_token_that_takes_no_dai_permit_is_not_named_by_the_registry() {
    for (chain_id, token) in [(1, USDC_ETHEREUM), (10, DAI_OPTIMISM)] {
        let typed = dai_permit(
            ethereum_domain(token, chain_id),
            message(DRAINER, json!("0"), json!("0"), json!(true)),
        );
        let (view, _) = read(&typed, chain_id, &[]);
        let r = result(&view);
        assert_eq!(r.risk, ClearRisk::Danger, "still every token it holds");
        assert_eq!(field(&r, "Max spending amount").value, "Unlimited");
        let row = field(&r, "Token");
        assert!(
            !["USDC", "DAI"].contains(&row.value.as_str()),
            "chain {chain_id}: the registry's name is not lent: {}",
            row.value
        );
        assert_eq!(row.address.as_deref(), Some(token), "said by its address");
        assert_eq!(row.token_address.as_deref(), Some(token));
        assert_eq!(
            r.contract_name, None,
            "chain {chain_id}: nor as the contract's name"
        );
        assert_eq!(r.contract_address.as_deref(), Some(token));

        // The revoke names it the same way.
        let typed = dai_permit(
            ethereum_domain(token, chain_id),
            message(DRAINER, json!("0"), json!("0"), json!(false)),
        );
        let r = result(&read(&typed, chain_id, &[]).0);
        let row = field(&r, "Token");
        assert!(
            !["USDC", "DAI"].contains(&row.value.as_str()),
            "{}",
            row.value
        );
        assert_eq!(row.address.as_deref(), Some(token));
    }
}

/// Ethereum DAI's address on a chain where it is nobody's DAI: a token that
/// answers "DAI" for itself is that contract's word — "DAI?" and its
/// address — never the registry's DAI.
#[test]
fn a_token_that_calls_itself_dai_is_its_own_word() {
    for allowed in [true, false] {
        let typed = dai_permit(
            ethereum_domain(DAI_ETHEREUM, 8453),
            message(DRAINER, json!("0"), json!("0"), json!(allowed)),
        );
        let (view, asked) = read(&typed, 8453, &[(DAI_ETHEREUM, 18, "DAI")]);
        assert!(
            asked.iter().any(|op| matches!(
                op,
                Op::RpcEthCall { probe: ClearProbe::Symbol, to, .. } if to.eq_ignore_ascii_case(DAI_ETHEREUM)
            )),
            "the token is asked its symbol: {asked:?}"
        );
        let r = result(&view);
        let row = field(&r, "Token");
        assert_eq!(row.value, "DAI? (0x6b1754...271d0f)", "allowed {allowed}");
        assert!(row.token_named_by_contract);
        assert_eq!(row.address.as_deref(), Some(DAI_ETHEREUM));
        assert_eq!(r.risk == ClearRisk::Danger, allowed);
    }
}

/// A token that answers nothing is its short address.
#[test]
fn a_token_that_answers_nothing_is_its_address() {
    let stranger = "0x1234567890abcdef1234567890abcdef12345678";
    let typed = dai_permit(
        ethereum_domain(stranger, 1),
        message(DRAINER, json!("0"), json!("0"), json!(true)),
    );
    let r = result(&read(&typed, 1, &[]).0);
    let row = field(&r, "Token");
    assert_eq!(row.value, "0x123456...345678");
    assert!(!row.token_named_by_contract);
    assert_eq!(row.address.as_deref(), Some(stranger));
    assert_eq!(r.risk, ClearRisk::Danger);
}

// ---------------------------------------------------------------------------
// Malformed: no reading, the raw typed data
// ---------------------------------------------------------------------------

/// A message that does not hold together as DAI's — a field that is not the
/// type it is hashed as, a missing verifying contract, a type list that is
/// not DAI's — has no reading. It is shown as the raw typed data it is,
/// never half-read.
#[test]
fn a_malformed_dai_permit_is_shown_raw() {
    let good = || ethereum_permit(true, 0);
    let mut cases: Vec<(&str, Value)> = Vec::new();
    for (key, bad) in [
        ("allowed", json!("yes")),
        ("allowed", json!(1)),
        ("allowed", json!(null)),
        ("spender", json!("0xbad")),
        ("holder", json!(42)),
        ("expiry", json!("-1")),
        ("expiry", json!("soon")),
        ("nonce", json!({ "n": 1 })),
    ] {
        let mut typed = good();
        typed["message"][key] = bad;
        cases.push((key, typed));
    }
    let mut missing = good();
    missing["message"]
        .as_object_mut()
        .map(|m| m.remove("allowed"));
    cases.push(("allowed missing", missing));
    let mut no_contract = good();
    no_contract["domain"]
        .as_object_mut()
        .map(|d| d.remove("verifyingContract"));
    cases.push(("no verifying contract", no_contract));
    let mut reordered = good();
    reordered["types"]["Permit"] = json!([
        { "name": "holder", "type": "address" },
        { "name": "spender", "type": "address" },
        { "name": "expiry", "type": "uint256" },
        { "name": "nonce", "type": "uint256" },
        { "name": "allowed", "type": "bool" },
    ]);
    cases.push(("not DAI's typehash", reordered));
    let mut renamed = good();
    renamed["primaryType"] = json!("Permit2");
    cases.push(("another primary type", renamed));

    for (case, typed) in cases {
        let (view, asked) = read(&typed, 1, &[]);
        assert!(asked.is_empty(), "{case}: nothing fetched");
        assert!(view.resolved, "{case}");
        assert!(view.result.is_none(), "{case}: no reading");
        assert_eq!(view.surface, ClearSurface::BlindTypedData, "{case}");
        assert!(view.blind_typed.is_some(), "{case}: the raw typed data");
    }
}

// ---------------------------------------------------------------------------
// The warnings an unlimited ERC-2612 permit gets
// ---------------------------------------------------------------------------

/// The approval guard reads the same request: its one unlimited sentence
/// and the held danger confirm come with `allowed: true` exactly as they do
/// with an unlimited ERC-2612 permit, and not with a revoke.
#[test]
fn an_unlimited_dai_permit_draws_the_guards_warning_and_holds_the_confirm() {
    for (allowed, warned) in [(true, true), (false, false)] {
        let typed = ethereum_permit(allowed, 0);
        let params = json!([HOLDER, typed.to_string()]);
        let mut guard = DomainDriver::<ApprovalGuard>::new();
        guard.dispatch(approval_guard::Event::ApprovalDetected {
            method: "eth_signTypedData_v4".to_owned(),
            params_json: params.to_string(),
            chain_id: 1,
            wallet_address: Some(HOLDER.to_owned()),
            read_only: false,
            now_ms: NOW,
        });
        let view = guard.view();
        assert_eq!(view.surface, GuardSurface::PermitSign);
        assert_eq!(view.unlimited_warning, warned, "allowed {allowed}");
        assert!(!view.expired, "an expiry of 0 never passes");
        let held = guarded_posture(Posture::default(), &view);
        assert_eq!(held.danger, warned);
        assert_eq!(held.hold_ms == HOLD_TO_CONFIRM_MS, warned);

        // And the sheet's own grade agrees with the guard.
        let r = result(&read(&typed, 1, &[]).0);
        assert_eq!(r.risk == ClearRisk::Danger, warned);
    }
}
