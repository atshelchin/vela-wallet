//! Round 23: the gaps round 22 left, naming, the newcomer's core items.

use serde_json::json;

use super::brief::{BriefId, BriefSlot, PartyRole};
use super::gist::tests::first_view;
use super::overview::OverviewId;

const ME: &str = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
const WHO: &str = "0x7A3B5e2B0d3A1c2B3a4C5D6e7F8091a2B3c4D5E6";

fn typed(
    primary: &str,
    fields: serde_json::Value,
    domain: serde_json::Value,
    message: serde_json::Value,
) -> String {
    let mut types = json!({ primary: fields });
    let mut d = Vec::new();
    for (k, t) in [
        ("name", "string"),
        ("version", "string"),
        ("chainId", "uint256"),
        ("verifyingContract", "address"),
    ] {
        if domain.get(k).is_some() {
            d.push(json!({"name": k, "type": t}));
        }
    }
    types["EIP712Domain"] = json!(d);
    let td = json!({"types": types, "primaryType": primary, "domain": domain, "message": message});
    json!({"method": "eth_signTypedData_v4", "params": [ME, td.to_string()]}).to_string()
}

fn party(slots: &[BriefSlot], role: PartyRole) -> Option<String> {
    slots.iter().find_map(|s| match s {
        BriefSlot::Party { role: r, party } if *r == role => party.address.clone(),
        _ => None,
    })
}

/// 2.3: the EIP-712 forms of the authority grants read as their
/// transaction forms: a delegate named for the signer's account.
#[test]
fn signed_authority_grants_name_a_delegate() {
    let cases = [
        typed(
            "Authorization",
            json!([{"name":"owner","type":"address"},{"name":"manager","type":"address"},{"name":"isAllowed","type":"bool"},{"name":"nonce","type":"uint256"},{"name":"expiry","type":"uint256"}]),
            json!({"name": "Compound USDC", "version": "0", "chainId": 1, "verifyingContract": "0xc3d688B66703497DAA19211EEdff47f25384cdc3"}),
            json!({"owner": ME, "manager": WHO, "isAllowed": true, "nonce": 0, "expiry": 1_900_000_000u64}),
        ),
        typed(
            "Authorization",
            json!([{"name":"authorizer","type":"address"},{"name":"authorized","type":"address"},{"name":"isAuthorized","type":"bool"},{"name":"nonce","type":"uint256"},{"name":"deadline","type":"uint256"}]),
            json!({"chainId": 1, "verifyingContract": "0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb"}),
            json!({"authorizer": ME, "authorized": WHO, "isAuthorized": true, "nonce": 0, "deadline": 1_900_000_000u64}),
        ),
        typed(
            "DelegationWithSig",
            json!([{"name":"delegatee","type":"address"},{"name":"value","type":"uint256"},{"name":"nonce","type":"uint256"},{"name":"deadline","type":"uint256"}]),
            json!({"name": "Aave Ethereum Variable Debt USDT", "version": "1", "chainId": 1, "verifyingContract": "0x6df1C1E379bC5a00a7b4C6e67A203333772f45A8"}),
            json!({"delegatee": WHO, "value": "1000000", "nonce": 0, "deadline": 1_900_000_000u64}),
        ),
    ];
    for c in &cases {
        let r = first_view(c, "1");
        let w = &r.overview.what;
        assert_eq!(w.id, OverviewId::NameDelegate, "{c}: {w:#?}");
        assert_eq!(
            party(&w.slots, PartyRole::Delegate)
                .or_else(|| party(&w.slots, PartyRole::Controller))
                .map(|a| a.to_ascii_lowercase()),
            Some(WHO.to_ascii_lowercase()),
            "{w:#?}"
        );
        assert_eq!(
            r.brief.lead.as_ref().map(|l| l.id),
            Some(BriefId::NameDelegate)
        );
        super::gist::tests::consistent(&r);
    }
}

fn case(set: &str, id: &str) -> super::Report {
    super::sets_replay::runs_of(set)
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .unwrap_or_else(|| panic!("record {set}/{id}"))
        .1
}

/// 2.1: the brief leads typed data with its own reading's id, never the
/// generic `SignMessage`; over every set (`agree` checks it too).
#[test]
fn the_brief_leads_typed_data_with_its_own_reading() {
    let mut seen = Vec::new();
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            let want = match r.overview.what.id {
                OverviewId::SignForContract => BriefId::SignForContract,
                OverviewId::ApproveSafeMessage => BriefId::ApproveSafeMessage,
                OverviewId::DescribedMessage => BriefId::DescribedMessage,
                _ => continue,
            };
            assert_eq!(
                r.brief.lead.as_ref().map(|l| l.id),
                Some(want),
                "{set}/{}",
                c["id"]
            );
            seen.push(want);
        }
    }
    assert!(seen.contains(&BriefId::ApproveSafeMessage), "{seen:?}");
}

/// 2.2: value sent to a precompile is the card's point, typed.
#[test]
fn value_to_a_precompile_is_the_point() {
    let r = case("blind5", "n16-ecrecover-precompile-value");
    let p = [&r.overview.what, &r.overview.now]
        .into_iter()
        .chain(r.overview.later.as_ref())
        .find_map(|l| l.point.clone())
        .expect("a point");
    assert_eq!(p.id, BriefId::ValueToPrecompile);
    assert!(
        p.slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Precompile { name, .. } if name == "ecrecover")),
        "{p:#?}"
    );
    assert!(p.slots.iter().any(|s| matches!(s, BriefSlot::Amount { amount, .. } if amount.value.as_deref() == Some("1"))), "{p:#?}");
}

/// 2.4: the hash a Safe marks as signed through SignMessageLib is the
/// SafeMessage digest its ERC-1271 check accepts: computed here the same
/// way as the EIP-712 digest of the same Safe message (blind5 n23).
#[test]
fn a_safe_signmessage_marks_the_safemessage_digest() {
    let r = case("blind5", "n23-safemessage-opaque");
    let digest = r
        .digests
        .rows
        .iter()
        .find(|d| d.term == "EIP-712 Digest")
        .map(|d| d.digest.clone())
        .expect("the digest");
    let c = super::sets_replay::runs_of("blind5")
        .into_iter()
        .find(|(c, _)| c["id"] == "n23-safemessage-opaque")
        .unwrap()
        .0;
    let td: serde_json::Value =
        serde_json::from_str(c["request"]["params"][1].as_str().unwrap()).unwrap();
    let safe =
        crate::clear_signing::value::address(td["domain"]["verifyingContract"].as_str().unwrap())
            .unwrap();
    let chain = td["domain"]["chainId"].as_u64().unwrap_or(1);
    let message =
        crate::clear_signing::value::decode_hex(td["message"]["message"].as_str().unwrap())
            .unwrap();
    let hash = super::signature::safe_message_hash(chain, safe, &message);
    assert_eq!(crate::clear_signing::value::hex(&hash), digest);
}

/// 2.6 (expert n09c): a Dutch auction whose end price is zero says so,
/// and the chain view gives the price at the block read.
#[test]
fn a_price_falling_to_zero_is_said_with_its_price_at_the_block() {
    use super::StatementDetail as D;
    let r = case("blind5", "n09c-seaport-dutch-decline-to-zero");
    let sig = r.signature.as_ref().expect("the signature section");
    assert!(
        sig.risks.iter().any(|f| f.title == "A price falls to zero"
            && matches!(
                f.typed,
                Some(D::DutchAuction {
                    falls_to_zero: true,
                    at_block: None,
                    ..
                })
            )),
        "{:#?}",
        sig.risks
    );
    let chain = sig.chain.as_ref().expect("the chain view");
    assert!(
        chain.facts.iter().any(|f| matches!(
            &f.typed,
            Some(D::DutchAuction {
                now_raw: Some(_),
                at_block: Some(_),
                falls_to_zero: true,
                ..
            })
        )),
        "{:#?}",
        chain.facts
    );
}

/// 2.6 (expert x04): bytes after every argument to a no-code target are
/// never "every argument shown".
#[test]
fn trailing_bytes_are_never_every_argument_shown() {
    let r = case("blind5", "x04-huge-calldata");
    let all: Vec<_> = r.readable.iter().flat_map(|s| s.facts.iter()).collect();
    assert!(
        all.iter()
            .all(|f| f.label != "Coverage" || f.value.contains("bytes after")),
        "{all:#?}"
    );
    assert!(
        r.readable
            .iter()
            .flat_map(|s| &s.risks)
            .any(|f| matches!(f.typed, Some(super::StatementDetail::TrailingBytes { .. })))
    );
}

/// 2.6 (expert r02): an approve to an address with no code grants nothing
/// there: its watch line is shown last, never the point.
#[test]
fn a_grant_to_a_no_code_target_is_not_watched() {
    let r = case("blind4", "r02-approve-to-nocode");
    assert!(
        r.brief
            .watch
            .iter()
            .filter(|l| l
                .sources
                .iter()
                .any(|s| s.title == "Grants an unlimited token allowance"))
            .all(|l| l.generic),
        "{:#?}",
        r.brief.watch
    );
    assert!(
        [&r.overview.what, &r.overview.now]
            .into_iter()
            .filter_map(|l| l.point.as_ref())
            .all(|p| !p
                .sources
                .iter()
                .any(|s| s.title == "Grants an unlimited token allowance"))
    );
}

/// 3.4 and 2.6 (expert n20b): the signer's own EIP-7702 delegation is a
/// typed overview field wherever its fact is; a delegation that replaces
/// it names the delegate it replaces.
#[test]
fn the_signers_own_delegation_is_typed_and_a_replacement_names_the_old_delegate() {
    let mut with = 0;
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            let fact = r
                .facts
                .iter()
                .any(|f| f.label == "The signer's account is delegated (EIP-7702)");
            assert_eq!(
                fact,
                r.overview.signer_delegation.is_some(),
                "{set}/{}",
                c["id"]
            );
            with += usize::from(fact);
        }
    }
    assert!(with > 0);
    let r = case("blind5", "n20b-7702-type4-unsigned-auth-known-impl");
    let old = r
        .overview
        .signer_delegation
        .as_ref()
        .expect("vitalik's account is delegated")
        .delegate
        .clone();
    assert_eq!(r.overview.what.id, OverviewId::DelegateAccount);
    assert_eq!(
        party(&r.overview.what.slots, PartyRole::PreviousDelegate).map(|a| a.to_ascii_lowercase()),
        Some(old.to_ascii_lowercase())
    );
}

/// 3.5: a share of an order's output paid to others is the card's point
/// only when material (one rule); a 0.01% fee is a quiet typed fact.
#[test]
fn only_a_material_share_of_the_proceeds_is_the_point() {
    use num_bigint::BigUint;
    let m = super::signature::proceeds_share_is_material;
    assert!(!m(&BigUint::from(1u32), &BigUint::from(9_999u32)));
    assert!(!m(&BigUint::from(1u32), &BigUint::from(99u32)));
    assert!(m(&BigUint::from(2u32), &BigUint::from(98u32)));
    assert!(m(&BigUint::from(1u32), &BigUint::from(0u32)));
    let mut fees = 0;
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            let Some(sig) = &r.signature else { continue };
            let fee = sig
                .facts
                .iter()
                .any(|f| f.label == "A fee output to another address");
            fees += usize::from(fee);
            if fee {
                let points: Vec<_> = [&r.overview.what, &r.overview.now]
                    .into_iter()
                    .chain(r.overview.later.as_ref())
                    .filter_map(|l| l.point.as_ref())
                    .collect();
                assert!(
                    points.iter().all(|p| !p.slots.iter().any(|s| matches!(s, BriefSlot::Text { text, .. } if text == "Part of the proceeds goes to another address"))),
                    "{set}/{}", c["id"]
                );
            }
        }
    }
    eprintln!("fee outputs in the sets: {fees}");
}

/// 3.6: an age in blocks carries the block times read anyway.
#[test]
fn an_age_in_blocks_carries_the_block_times() {
    let mut seen = 0;
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            for p in [&r.overview.what, &r.overview.now]
                .into_iter()
                .chain(r.overview.later.as_ref())
                .filter_map(|l| l.point.as_ref())
            {
                let blocks = p.slots.iter().any(|s| {
                    matches!(
                        s,
                        BriefSlot::Count {
                            role: super::brief::CountRole::FirstSeenBlocks,
                            ..
                        }
                    )
                });
                if blocks {
                    seen += 1;
                    assert!(
                        p.slots.iter().any(|s| matches!(
                            s,
                            BriefSlot::Time {
                                role: super::brief::TimeRole::BlockRead,
                                unix: Some(_),
                                ..
                            }
                        )),
                        "{set}/{}: {p:#?}",
                        c["id"]
                    );
                }
            }
        }
    }
    eprintln!("first-seen points: {seen}");
}

/// 3.1: per address per report, a token a consulted list names is never
/// marked as carrying only its own claimed symbol; over every set.
#[test]
fn a_listed_token_is_never_only_its_own_claim() {
    for set in super::sets_replay::REVIEW_SETS {
        for (c, mut r) in super::sets_replay::runs_of(set) {
            let chain = r.chain.as_ref().map(|c| c.id);
            let mut seen: Vec<(String, bool, bool)> = Vec::new();
            super::overview::report_assets(&mut r, &mut |a| {
                if let Some(addr) = &a.address {
                    let listed = a.from_list || super::token_list::listed(chain, addr).is_some();
                    seen.push((addr.to_ascii_lowercase(), listed, a.symbol_is_claim));
                }
            });
            for (addr, listed, _) in seen.iter().filter(|(_, l, _)| *l) {
                assert!(
                    !seen.iter().any(|(x, _, claim)| x == addr && *claim),
                    "{set}/{}: {addr} listed={listed} yet carried as its own claim",
                    c["id"]
                );
            }
        }
    }
}

/// 4: profile rows carry their field (the profile holds the typed value).
#[test]
fn profile_rows_carry_their_field() {
    let mut rows = 0;
    for (_, r) in super::sets_replay::runs_of("showcase") {
        for s in r.layers.each().iter().flat_map(|l| l.all()) {
            if matches!(s.typed, Some(super::StatementDetail::ProfileRow { .. })) {
                rows += 1;
            }
        }
    }
    assert!(rows > 0);
}
