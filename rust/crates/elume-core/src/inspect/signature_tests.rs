//! What signatures permit, on realistic and hostile requests
//! (`fixtures/signatures/`), each digest anchored to ethers'
//! (`fixtures/signatures/digests.json`, from `rust/tools/abi-fuzz/digests.mjs`).

use serde_json::Value;

use super::evidence::Basis;
use super::signature::{SignatureSection, section};

const SIGNER: &str = "0x1111111111111111111111111111111111111111";

fn fixture(name: &str) -> (SignatureSection, Value) {
    let path = format!(
        "{}/src/inspect/fixtures/signatures/{name}.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let request: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
    let json = request["params"][1].as_str().unwrap();
    (section(json, SIGNER), serde_json::from_str(json).unwrap())
}

fn fact<'a>(s: &'a SignatureSection, label: &str) -> Option<&'a str> {
    s.facts
        .iter()
        .find(|f| f.label == label)
        .map(|f| f.value.as_str())
}

fn titles(f: &[super::report::Finding]) -> Vec<&str> {
    f.iter().map(|x| x.title.as_str()).collect()
}

fn row<'a>(s: &'a SignatureSection, grant: usize, label: &str) -> &'a str {
    s.grants[grant]
        .rows
        .iter()
        .find(|r| r.label == label)
        .unwrap_or_else(|| panic!("no row {label}: {:?}", s.grants[grant].rows))
        .value
        .as_str()
}

#[test]
fn every_digest_is_the_one_ethers_computes() {
    let dir = format!(
        "{}/src/inspect/fixtures/signatures",
        env!("CARGO_MANIFEST_DIR")
    );
    let digests: Value =
        serde_json::from_str(&std::fs::read_to_string(format!("{dir}/digests.json")).unwrap())
            .unwrap();
    let mut n = 0;
    for (file, want) in digests.as_object().unwrap() {
        let (s, _) = fixture(file.trim_end_matches(".json"));
        match want.as_str() {
            Some(d) => {
                assert_eq!(fact(&s, "Signing digest"), Some(d), "{file}");
                let f = s
                    .facts
                    .iter()
                    .find(|f| f.label == "Signing digest")
                    .unwrap();
                assert!(matches!(f.basis, Basis::Verified { .. }));
                n += 1;
            }
            // ethers refuses it: so must elume, saying it cannot compute it.
            None => {
                assert_eq!(fact(&s, "Signing digest"), None, "{file}");
                assert_eq!(
                    titles(&s.risks),
                    ["What is signed cannot be computed unambiguously"],
                    "{file}"
                );
                assert!(s.grants.is_empty());
            }
        }
    }
    assert!(n >= 14, "{n}");
}

#[test]
fn an_eip2612_permit_says_the_allowance_outlives_the_deadline() {
    let (s, _) = fixture("eip2612_usdc_unlimited");
    assert_eq!(
        fact(&s, "Format"),
        Some("EIP-2612 permit (a token allowance)")
    );
    assert_eq!(row(&s, 0, "Amount"), "unlimited (the largest uint256)");
    assert_eq!(
        row(&s, 0, "Signature usable until"),
        "2027-01-15 08:00:00 UTC (1800000000)"
    );
    assert!(
        s.grants[0]
            .meaning
            .detail
            .contains("the allowance itself does not expire")
    );
    assert_eq!(s.grants[0].meaning.basis, Basis::Inference);
    assert!(titles(&s.risks).contains(&"Unlimited allowance"));
    let unknowns = titles(&s.unknowns);
    for u in [
        "Whether the nonce is current",
        "Whether the token honours this",
        "Which token this is",
    ] {
        assert!(unknowns.contains(&u), "{unknowns:?}");
    }
    assert!(
        s.unknowns
            .iter()
            .all(|u| matches!(u.basis, Basis::Inconclusive { .. }))
    );
}

#[test]
fn dai_permit_allowed_is_unlimited_and_expiry_zero_never_ends() {
    let (s, _) = fixture("dai_permit");
    assert_eq!(s.grants[0].title, "Token allowance (unlimited)");
    assert_eq!(
        row(&s, 0, "Signature usable until"),
        "never: expiry 0 means no expiry"
    );
    let risks = titles(&s.risks);
    assert!(
        risks.contains(&"Unlimited allowance") && risks.contains(&"No deadline"),
        "{risks:?}"
    );
}

#[test]
fn permit2_allowance_reads_expiration_zero_and_the_contract_it_is_for() {
    let (s, _) = fixture("permit2_single");
    assert_eq!(fact(&s, "Format"), Some("Permit2 allowance (PermitSingle)"));
    assert!(fact(&s, "Checked by").unwrap().contains("Permit2"));
    let checked = s.facts.iter().find(|f| f.label == "Checked by").unwrap();
    assert!(
        matches!(checked.basis, Basis::Claim { .. }),
        "a canonical address is elume's list, a claim"
    );
    assert_eq!(
        row(&s, 0, "Allowance expires"),
        "at the end of the block it is set in (expiration 0)"
    );
    assert_eq!(row(&s, 0, "Amount"), "unlimited (the largest uint160)");
    assert!(titles(&s.risks).contains(&"Unlimited Permit2 allowance"));
    assert!(titles(&s.unknowns).contains(&"Whether Permit2 may move these tokens"));

    // The same message for another contract: Permit2's format, not Permit2's.
    let (s, _) = fixture("permit2_single_wrong_contract");
    assert!(titles(&s.risks).contains(&"Permit2's format, but not Permit2's contract"));
    assert!(fact(&s, "Checked by").is_none());
    assert!(
        s.grants[0]
            .meaning
            .detail
            .contains("which is not the case here")
    );
}

#[test]
fn permit2_batch_has_one_grant_per_token() {
    let (s, _) = fixture("permit2_batch");
    assert_eq!(s.grants.len(), 2);
    assert_eq!(
        row(&s, 1, "Allowance expires"),
        "never (the largest uint48)"
    );
    assert!(titles(&s.risks).contains(&"The allowance never expires"));
}

#[test]
fn a_permit2_transfer_says_the_recipient_is_not_signed() {
    let (s, _) = fixture("permit2_transfer");
    assert_eq!(
        fact(&s, "Format"),
        Some("Permit2 one-time transfer (PermitTransferFrom)")
    );
    assert!(titles(&s.risks).contains(&"The recipient is not signed"));
    assert!(
        s.grants[0]
            .meaning
            .detail
            .contains("Only 0x9999999999999999999999999999999999999999 can use")
    );

    let (s, _) = fixture("permit2_witness");
    assert_eq!(
        fact(&s, "Format"),
        Some("Permit2 one-time transfer with a witness (PermitWitnessTransferFrom)")
    );
    assert_eq!(
        fact(&s, "Also signed (witness)"),
        Some("a LimitOrder, shown in the message above")
    );
    assert!(titles(&s.unknowns).contains(&"What the witness means"));
}

#[test]
fn a_safe_transaction_flags_delegatecall_self_changes_and_refunds() {
    let (s, _) = fixture("safe_delegatecall");
    assert_eq!(row(&s, 0, "Operation"), "DELEGATECALL");
    assert!(titles(&s.risks).contains(&"DELEGATECALL"));
    assert!(
        s.grants[0]
            .meaning
            .detail
            .contains("the Safe delegatecalls")
    );

    let (s, _) = fixture("safe_change_threshold");
    let risks = titles(&s.risks);
    assert!(risks.contains(&"Changes the Safe itself"), "{risks:?}");
    assert!(
        s.risks
            .iter()
            .any(|r| r.detail.contains("changeThreshold(uint256)"))
    );
    assert!(risks.contains(&"The Safe pays a gas refund"));
    assert!(row(&s, 0, "Gas refund").contains("to 0x9999999999999999999999999999999999999999"));
    assert!(titles(&s.unknowns).contains(&"Who owns the Safe"));
}

#[test]
fn a_seaport_order_that_returns_nothing_is_flagged() {
    let (s, _) = fixture("seaport_nothing_back");
    let risks = titles(&s.risks);
    assert!(
        risks.contains(&"Nothing comes back to the offerer"),
        "{risks:?}"
    );
    assert!(risks.contains(&"The order never expires"));
    assert!(row(&s, 0, "Gives 1").starts_with(
        "ERC-721, token 0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d, id or criteria 1234"
    ));
    assert!(row(&s, 0, "Conduit key").contains("through that conduit"));

    // A listing paid to the offerer, with a fee to another address.
    let (s, _) = fixture("seaport_listing");
    let risks = titles(&s.risks);
    assert!(
        !risks.contains(&"Nothing comes back to the offerer"),
        "{risks:?}"
    );
    assert!(risks.contains(&"Payments to others"));
}

#[test]
fn a_cow_order_paying_someone_else_is_flagged() {
    let (s, _) = fixture("cow_receiver_other");
    assert!(titles(&s.risks).contains(&"Proceeds go to another address"));
    assert!(s.grants[0].meaning.detail.contains("at least 3000000000"));
    assert_eq!(
        row(&s, 0, "Valid until"),
        "2027-01-15 08:00:00 UTC (1800000000)"
    );
    assert!(titles(&s.unknowns).contains(&"What the app data says"));
}

#[test]
fn a_1inch_order_reads_its_maker_traits_as_inferences() {
    let (s, _) = fixture("oneinch_order");
    assert_eq!(
        row(&s, 0, "Expires"),
        "2027-01-15 08:00:00 UTC (1800000000)"
    );
    assert_eq!(row(&s, 0, "Flags"), "no partial fills, has an extension");
    assert_eq!(row(&s, 0, "Who can fill"), "anyone");
    let traits = s.grants[0]
        .rows
        .iter()
        .find(|r| r.label == "Flags")
        .unwrap();
    assert_eq!(traits.basis, Basis::Inference);
    assert!(titles(&s.unknowns).contains(&"What the order's extension or interactions do"));
}

#[test]
fn an_unknown_format_is_not_interpreted_and_unsigned_fields_are_listed() {
    let (s, _) = fixture("unknown_with_unsigned_field");
    assert!(fact(&s, "Format").is_none() && s.grants.is_empty());
    assert!(titles(&s.unknowns).contains(&"Not a format elume recognizes"));
    let unsigned = s
        .risks
        .iter()
        .find(|r| r.title == "Fields that are not signed")
        .unwrap();
    assert!(
        unsigned
            .detail
            .starts_with("message.amount is a field no type declares")
    );
}

#[test]
fn nothing_in_the_section_is_a_verdict_and_everything_has_a_basis() {
    for name in [
        "eip2612_usdc_unlimited",
        "dai_permit",
        "permit2_single",
        "permit2_batch",
        "permit2_transfer",
        "permit2_witness",
        "safe_delegatecall",
        "safe_change_threshold",
        "seaport_nothing_back",
        "seaport_listing",
        "cow_receiver_other",
        "oneinch_order",
        "unknown_with_unsigned_field",
    ] {
        let (s, _) = fixture(name);
        let text = serde_json::to_string(&s).unwrap().to_ascii_lowercase();
        for word in ["is safe", "looks safe", "verdict", "trusted", "no risk"] {
            assert!(!text.contains(word), "{name}: `{word}`");
        }
        for f in s.facts.iter().chain(s.grants.iter().flat_map(|g| &g.rows)) {
            assert!(
                !matches!(&f.basis, Basis::Verified { how } if how.is_empty()),
                "{name}: {f:?}"
            );
        }
    }
}
