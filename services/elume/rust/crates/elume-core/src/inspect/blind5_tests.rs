//! Round 22: the round-5 blind test's findings, on the recorded requests
//! (blind4's and blind5's replays).

use super::Report;
use super::brief::{BriefCondition, BriefId, BriefSlot, PartyRole, TimeRole};
use super::gist::{GistKind, NeverWhy, When};
use super::overview::{FlowKind, Grade, OverviewId};

fn case(set: &str, id: &str) -> Report {
    super::sets_replay::runs_of(set)
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .unwrap_or_else(|| panic!("record {set}/{id}"))
        .1
}

/// S1-3: a reverted EIP-7702 transaction whose authorization still applies
/// is not "never": the delegation happens on inclusion, everywhere.
#[test]
fn a_delegation_that_stays_is_not_never_anywhere() {
    let r = case("blind4", "r24b-eip7702-valid-auth-self-sponsored");
    assert_eq!(r.overview.what.id, OverviewId::DelegateAccount);
    assert!(r.overview.what.happens);
    assert_eq!(r.overview.now.id, OverviewId::Reverts);
    assert!(
        r.overview
            .flow
            .iter()
            .filter(|e| e.kind == FlowKind::Controls)
            .all(|e| e.happens)
    );
    assert_eq!(r.brief.when, When::OnInclusion);
    let d = r
        .brief
        .also
        .iter()
        .find(|l| l.id == BriefId::DelegateAccount)
        .expect("the delegation in also");
    assert!(!d.conditions.contains(&BriefCondition::NotOnThisState));
}

/// S2-6: a run the EntryPoint refused, then ran without it, is not
/// determined: never `Never (Refused)`, and its line is an unknown.
#[test]
fn a_refused_inconclusive_run_is_not_determined() {
    let r = case("blind5", "n19c");
    assert_eq!(r.brief.when, When::NotDetermined);
    assert_ne!(r.brief.lead.as_ref().map(|l| l.id), Some(BriefId::Refused));
    assert!(r.brief.unknown.iter().any(|l| {
        l.grade.is_none()
            && l.sources
                .iter()
                .any(|s| s.title == "Refused by the EntryPoint, then run without it")
    }));
    // `now` says the refusal, ungraded: not determined.
    assert_eq!(r.overview.now.id, OverviewId::Refused);
    assert_eq!(r.overview.now.grade, None);
    assert!(r.overview.what.happens);
}

fn slot_party(slots: &[BriefSlot], role: PartyRole) -> Option<&str> {
    slots.iter().find_map(|s| match s {
        BriefSlot::Party { role: r, party } if *r == role => party.address.as_deref(),
        _ => None,
    })
}

/// S1-1: EIP-3009 TransferWithAuthorization is its own reading: who can
/// move what to whom, once, and when; the nonce read at the block; the
/// amount the payer's whole balance.
#[test]
fn an_eip3009_transfer_authorization_says_what_it_lets_anyone_do() {
    let r = case("blind5", "n07-usdc-3009-transfer");
    let w = &r.overview.what;
    assert_eq!(w.id, OverviewId::AuthorizeTransfer, "{w:?}");
    assert_eq!(
        slot_party(&w.slots, PartyRole::Recipient),
        Some("0x7A3B1c9d2e4f5a6b7C8d9E0F1a2B3c4d5E6F7a8b")
    );
    assert!(
        w.slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Amount { amount, .. } if amount.text == "41.192124"))
    );
    assert!(w.slots.iter().any(
        |s| matches!(s, BriefSlot::Asset { asset, .. } if asset.symbol.as_deref() == Some("USDC"))
    ));
    assert!(w.slots.iter().any(|s| matches!(
        s,
        BriefSlot::AuthorizationNonce {
            used: Some(false),
            ..
        }
    )));
    assert!(w.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Time {
            role: TimeRole::UsableUntil,
            ..
        }
    )));
    assert!(
        w.conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::AmountIsWholeBalance { .. }))
    );
    assert_eq!(r.overview.now.id, OverviewId::OffChainSignature);
    assert_eq!(
        r.overview.later.as_ref().map(|l| l.id),
        Some(OverviewId::MayTransferWithSignature)
    );
    assert_eq!(r.brief.when, When::OnSubmissionByHolder);
    assert_eq!(
        r.brief.lead.as_ref().map(|l| l.id),
        Some(BriefId::AuthorizeTransfer)
    );
    assert!(
        r.gist
            .items
            .iter()
            .any(|i| i.kind == GistKind::AuthorizeTransfer)
    );
    // The domain is the token's own DOMAIN_SEPARATOR().
    let chain = r
        .signature
        .as_ref()
        .and_then(|s| s.chain.as_ref())
        .expect("chain view");
    assert!(
        chain
            .facts
            .iter()
            .any(|f| f.label == "Domain" && f.value.starts_with("matches"))
    );
    // No caller restriction on a TransferWithAuthorization.
    assert_eq!(slot_party(&w.slots, PartyRole::Caller), None);
}

/// ReceiveWithAuthorization: only the payee, as the caller.
#[test]
fn an_eip3009_receive_authorization_names_its_only_caller() {
    let r = case("blind5", "n07b-usdc-3009-receive");
    let w = &r.overview.what;
    assert_eq!(w.id, OverviewId::AuthorizeTransfer);
    assert_eq!(
        slot_party(&w.slots, PartyRole::Caller),
        Some("0x7A3B1c9d2e4f5a6b7C8d9E0F1a2B3c4d5E6F7a8b")
    );
}

/// A message a contract can accept is never `Never (MessageOnly)`.
#[test]
fn a_signature_a_contract_can_accept_is_not_never() {
    for id in ["n21-personal-sign-safetxhash", "n23-safemessage-opaque"] {
        let r = case("blind5", id);
        assert!(
            matches!(r.brief.when, When::IfSubmittedTo { .. }),
            "{id}: {:?}",
            r.brief.when
        );
        assert!(matches!(r.gist.when, When::IfSubmittedTo { .. }), "{id}");
    }
    // Typed data with a verifying contract is never "moves nothing".
    let r = case("blind5", "n23-safemessage-opaque");
    assert_ne!(r.overview.what.id, OverviewId::SignMessage);
    // Plain text stays a message.
    let r = case("blind5", "n22-personal-sign-injection-rtl");
    assert_eq!(
        r.brief.when,
        When::Never {
            why: NeverWhy::MessageOnly
        }
    );
}

/// S2-2: an expired allowance is never presented as takeable.
#[test]
fn an_expired_permit2_member_is_never_takeable() {
    let r = case("blind4", "r08-permit2-batch");
    let weth = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
    assert_ne!(
        r.brief.lead.as_ref().map(|l| l.id),
        Some(BriefId::AllowUnlimited),
        "the expired WETH allowance does not lead"
    );
    for l in r
        .brief
        .lead
        .iter()
        .chain(&r.brief.also)
        .chain(&r.brief.watch)
    {
        let about_weth = l.slots.iter().any(|s| matches!(s, BriefSlot::Asset { asset, .. } if asset.address.as_deref() == Some(weth)));
        if about_weth {
            assert!(
                l.conditions
                    .iter()
                    .any(|c| matches!(c, BriefCondition::AlreadyExpired { .. })),
                "{:?}",
                l.id
            );
        }
    }
    let sig = r.signature.as_ref().unwrap();
    let f = sig
        .risks
        .iter()
        .find(|f| f.title == "Unlimited Permit2 allowance")
        .unwrap();
    assert!(f.detail.contains("expired at"), "{}", f.detail);
    assert!(!f.detail.contains("could transfer all"));
    // The overview's own line carries no whole-line expiry.
    assert!(
        !r.overview
            .what
            .conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::AlreadyExpired { .. }))
    );
}

/// S1-2: Comet `allow(manager, true)` names a manager at Comet, and the
/// run's Approval (the token's own account) is on the card.
#[test]
fn a_comet_manager_grant_is_on_the_card() {
    let r = case("blind4", "r19-comet-allow-manager");
    assert_eq!(r.overview.what.id, OverviewId::NameDelegate);
    assert_eq!(r.overview.now.id, OverviewId::RunEmitsApproval);
    assert_eq!(r.overview.now.grade, Some(Grade::Simulation));
    assert!(
        r.overview
            .now
            .conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::PerTokenEvent { .. }))
    );
    assert_eq!(
        r.overview.later.as_ref().map(|l| l.id),
        Some(OverviewId::MayActAsDelegate)
    );
    assert_ne!(
        r.brief.lead.as_ref().map(|l| l.id),
        Some(BriefId::NothingMoves)
    );
    assert!(!r.gist.items.iter().any(|i| i.kind == GistKind::NoMovement));
}

/// The lending-authority models, by exact signature.
#[test]
fn lending_authorities_are_delegates() {
    use crate::clear_signing::value::keccak;
    let sel = |s: &str| keccak(s.as_bytes())[..4].to_vec();
    let word = |b: &[u8]| {
        let mut w = vec![0u8; 32 - b.len()];
        w.extend_from_slice(b);
        w
    };
    let manager = [0x7a; 20];
    let sender = [0x11; 20];
    let to = [0x22; 20];
    for (sig, args, title) in [
        (
            "allow(address,bool)",
            vec![word(&manager), word(&[1])],
            "Comet",
        ),
        (
            "setAuthorization(address,bool)",
            vec![word(&manager), word(&[1])],
            "Morpho",
        ),
        (
            "approveDelegation(address,uint256)",
            vec![word(&manager), word(&[5])],
            "credit",
        ),
    ] {
        let mut data = sel(sig);
        for a in args {
            data.extend(a);
        }
        let scan = super::permissions::scan(to, &data, Some(sender));
        let f = scan
            .risks
            .iter()
            .find(|f| f.title == "Grants a delegate")
            .unwrap_or_else(|| panic!("{sig}"));
        assert!(f.detail.contains(title), "{sig}: {}", f.detail);
        assert!(
            scan.items
                .iter()
                .any(|i| i.control == Some(super::gist::ControlKind::Delegate))
        );
    }
    // Revoking (false, 0) grants nothing.
    let mut data = sel("allow(address,bool)");
    data.extend(word(&manager));
    data.extend(word(&[0]));
    assert!(
        super::permissions::scan(to, &data, Some(sender))
            .items
            .is_empty()
    );
}

/// The shell's offline SIWE fixture (a well-formed EIP-4361 message with a
/// statement and no expiry) stays a sign-in, signed off chain.
#[test]
fn a_well_formed_sign_in_stays_a_sign_in_offline() {
    use crate::contract_source::{HttpResponse, RpcResponse};
    let text = "app.example.org wants you to sign in with your Ethereum account:\n0x72b29e75fF34751c9c5e50e0090eF2065B2675E2\n\nSign in to Example.\n\nURI: https://app.example.org\nVersion: 1\nChain ID: 1\nNonce: 32891756\nIssued At: 2026-11-20T10:00:00Z";
    let hex = format!(
        "0x{}",
        crate::clear_signing::value::hex(text.as_bytes()).trim_start_matches("0x")
    );
    let case = serde_json::json!({
        "chainId": 1,
        "block": 2,
        "request": { "method": "personal_sign", "params": [hex, "0x72b29e75ff34751c9c5e50e0090ef2065b2675e2"] }
    });
    let mut rpc = |_: u64, _: &str, _: &str| RpcResponse::Failed {
        reason: "offline".into(),
    };
    let mut http = |_: &str| HttpResponse::Failed {
        reason: "offline".into(),
    };
    let (r, ..) = super::incident_replay::drive_http(
        &case,
        super::incident_replay::Place::BlockStart,
        &mut rpc,
        &mut http,
    );
    assert_eq!(
        r.overview.what.id,
        OverviewId::SignIn,
        "{:?}",
        r.overview.what
    );
    assert_eq!(
        r.overview.now.id,
        OverviewId::OffChainSignature,
        "{:?}",
        r.overview.now
    );
    assert!(r.facts.iter().any(|f| f.label == "Sign-in URI"));
}
