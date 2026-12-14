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
    (
        section(json, SIGNER, &[]),
        serde_json::from_str(json).unwrap(),
    )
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
        "a canonical address is Elume's list, a claim"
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
    assert!(titles(&s.risks).contains(&"Nothing comes back to the signer"));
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
    assert!(titles(&s.unknowns).contains(&"Not a format Elume recognizes"));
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
                !matches!(&f.basis, Basis::Verified { how, .. } if how.is_empty()),
                "{name}: {f:?}"
            );
        }
    }
}

/// UniswapX orders filled on chain (rust/tools/sim-replay/uniswapx.mjs): the
/// typed data each swapper signed, its digest (ethers'), the swapper.
fn filled() -> Vec<Value> {
    let path = format!(
        "{}/src/inspect/fixtures/signatures/uniswapx_filled.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let v: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
    v["cases"].as_array().unwrap().clone()
}

fn ux_section(typed: &Value, signer: &str) -> SignatureSection {
    section(&serde_json::to_string(typed).unwrap(), signer, &[])
}

const ATTACKER: &str = "0x00000000000000000000000000000000000a11ce";

#[test]
fn uniswapx_orders_filled_on_chain_read_as_their_reactor_fills_them() {
    let cases = filled();
    assert_eq!(cases.len(), 9);
    for c in &cases {
        let signer = c["signer"].as_str().unwrap();
        let s = ux_section(&c["typed"], signer);
        let reactor = c["reactor"].as_str().unwrap();
        let order = reactor.trim_end_matches("Reactor");
        assert_eq!(
            fact(&s, "Signing digest"),
            c["digest"].as_str(),
            "{reactor}"
        );
        assert_eq!(
            fact(&s, "Format"),
            Some(format!("UniswapX order ({order}, signed through Permit2)").as_str())
        );
        assert_eq!(s.grants.len(), 1, "{reactor}");
        assert_eq!(s.grants[0].title, "UniswapX order");
        assert!(row(&s, 0, "Reactor (the only caller allowed)").contains(reactor));
        assert!(row(&s, 0, "Swapper (whose tokens are taken)").ends_with("(the signer)"));
        let most = c["typed"]["message"]["permitted"]["amount"]
            .as_str()
            .unwrap();
        assert!(row(&s, 0, "Gives at most").starts_with(most), "{reactor}");
        let meaning = &s.grants[0].meaning.detail;
        assert!(meaning.contains("the reactor takes up to"), "{meaning}");
        assert!(meaning.contains(&format!(
            "This holds if the spender is UniswapX's {reactor} as published"
        )));
        let risks = titles(&s.risks);
        for t in [
            "UniswapX's order format, but not a reactor Elume lists",
            "The reactor cannot fill this order as signed",
            "The order spends another address's tokens",
            "Nothing in return",
            "Nothing comes back to the signer",
        ] {
            assert!(!risks.contains(&t), "{reactor} {}: {t}", c["tx"]);
        }
        assert!(!titles(&s.unknowns).contains(&"What the witness means"));
        let text = serde_json::to_string(&s).unwrap().to_ascii_lowercase();
        for word in ["is safe", "looks safe", "verdict", "trusted", "no risk"] {
            assert!(!text.contains(word), "{reactor}: `{word}`");
        }
        println!(
            "UNISWAPX {reactor:<27} {} risks {risks:?}\n  {meaning}",
            c["tx"].as_str().unwrap()
        );
    }
}

/// A case whose first output pays the signer.
fn paying_signer(reactor: &str) -> (Value, String) {
    let c = filled()
        .into_iter()
        .find(|c| {
            let w = &c["typed"]["message"]["witness"];
            let outputs = w.get("outputs").or_else(|| w.get("baseOutputs")).unwrap();
            c["reactor"] == reactor
                && outputs[0]["recipient"]
                    .as_str()
                    .unwrap()
                    .eq_ignore_ascii_case(c["signer"].as_str().unwrap())
        })
        .unwrap_or_else(|| panic!("no {reactor} case paying its signer"));
    (c["typed"].clone(), c["signer"].as_str().unwrap().to_owned())
}

#[test]
fn a_uniswapx_order_binds_only_its_own_reactor() {
    let (typed, signer) = paying_signer("V2DutchOrderReactor");
    let not_the_reactor = |t: &Value| {
        let s = ux_section(t, &signer);
        assert!(
            titles(&s.risks).contains(&"UniswapX's order format, but not a reactor Elume lists"),
            "{:?}",
            titles(&s.risks)
        );
        // Read as the plain transfer it is: the spender takes it anywhere.
        assert_eq!(s.grants[0].title, "One-time transfer");
        assert!(titles(&s.unknowns).contains(&"What the witness means"));
        assert!(titles(&s.risks).contains(&"The recipient is not signed"));
    };
    // Another spender, the witness unchanged.
    let mut t = typed.clone();
    t["message"]["spender"] = ATTACKER.into();
    not_the_reactor(&t);
    // The witness's own reactor names the attacker too: still not UniswapX's.
    t["message"]["witness"]["info"]["reactor"] = ATTACKER.into();
    not_the_reactor(&t);
    // UniswapX's reactor for another order type.
    let mut t = typed.clone();
    t["message"]["spender"] = "0x6000da47483062A0D734Ba3dc7576Ce6A0B645C4".into();
    not_the_reactor(&t);
    // The reactor's address, on a chain where UniswapX lists no V2 reactor.
    let mut t = typed.clone();
    t["domain"]["chainId"] = 10.into();
    not_the_reactor(&t);
    // No chain.
    let mut t = typed.clone();
    t["domain"].as_object_mut().unwrap().remove("chainId");
    t["types"]["EIP712Domain"]
        .as_array_mut()
        .unwrap()
        .retain(|f| f["name"] != "chainId");
    not_the_reactor(&t);
}

#[test]
fn a_uniswapx_order_the_reactor_would_reject_says_so() {
    let (typed, signer) = paying_signer("V2DutchOrderReactor");
    let rejected = |t: &Value, why: &str| {
        let s = ux_section(t, &signer);
        let risk = s
            .risks
            .iter()
            .find(|r| r.title == "The reactor cannot fill this order as signed")
            .unwrap_or_else(|| panic!("{why}: {:?}", titles(&s.risks)));
        assert!(risk.detail.contains(why), "{}", risk.detail);
        assert!(
            s.grants[0]
                .meaning
                .detail
                .contains("nothing is transferred")
        );
    };
    let mut t = typed.clone();
    t["message"]["witness"]["info"]["reactor"] = ATTACKER.into();
    rejected(&t, "InvalidReactor");
    let mut t = typed.clone();
    t["message"]["permitted"]["amount"] = "1".into();
    rejected(&t, "not the order's largest input");
    let mut t = typed.clone();
    t["message"]["permitted"]["token"] = ATTACKER.into();
    rejected(&t, "not the order's input");
    let mut t = typed.clone();
    t["message"]["deadline"] = "1".into();
    rejected(&t, "signed deadline is not the order's");
    let mut t = typed.clone();
    t["message"]["nonce"] = "1".into();
    rejected(&t, "signed nonce is not the order's");

    let (typed, signer) = paying_signer("ExclusiveDutchOrderReactor");
    let w = &typed["message"]["witness"];
    let mut t = typed.clone();
    t["message"]["witness"]["decayEndTime"] = (w["info"]["deadline"]
        .as_str()
        .unwrap()
        .parse::<u64>()
        .unwrap()
        + 1)
    .to_string()
    .into();
    let s = ux_section(&t, &signer);
    assert!(
        s.risks
            .iter()
            .any(|r| r.detail.contains("DeadlineBeforeEndTime")),
        "{:?}",
        titles(&s.risks)
    );
    // The deployed reactor (1.1.0): a decay that ends as it starts is
    // fillable, the input jumping to its end amount then; one that ends
    // before it starts is rejected, whether anything decays or not.
    let cannot = |t: &Value| {
        titles(&ux_section(t, &signer).risks)
            .contains(&"The reactor cannot fill this order as signed")
    };
    let at = w["decayStartTime"]
        .as_str()
        .unwrap()
        .parse::<u64>()
        .unwrap();
    let mut t = typed.clone();
    t["message"]["witness"]["decayEndTime"] = at.to_string().into();
    t["message"]["witness"]["inputStartAmount"] = "1".into();
    for o in t["message"]["witness"]["outputs"].as_array_mut().unwrap() {
        o["startAmount"] = o["endAmount"].clone();
    }
    assert!(!cannot(&t), "{:?}", titles(&ux_section(&t, &signer).risks));
    let s = ux_section(&t, &signer);
    assert!(
        s.grants[0]
            .meaning
            .detail
            .contains("the reactor takes up to")
    );
    let mut t = typed.clone();
    t["message"]["witness"]["decayStartTime"] = (at + 1).to_string().into();
    t["message"]["witness"]["decayEndTime"] = at.to_string().into();
    assert!(cannot(&t));
    assert!(
        ux_section(&t, &signer)
            .risks
            .iter()
            .any(|r| r.detail.contains("OrderEndTimeBeforeStartTime"))
    );
}

#[test]
fn a_uniswapx_order_says_who_is_paid() {
    for reactor in [
        "ExclusiveDutchOrderReactor",
        "V2DutchOrderReactor",
        "V3DutchOrderReactor",
    ] {
        let (typed, signer) = paying_signer(reactor);
        let key = if reactor == "ExclusiveDutchOrderReactor" {
            "outputs"
        } else {
            "baseOutputs"
        };
        let min = if reactor == "V3DutchOrderReactor" {
            "minAmount"
        } else {
            "endAmount"
        };
        let risks = |t: &Value| {
            let s = ux_section(t, &signer);
            titles(&s.risks)
                .iter()
                .map(|t| (*t).to_owned())
                .collect::<Vec<_>>()
        };
        let outputs = typed["message"]["witness"][key].as_array().unwrap().clone();
        // Every output to the attacker.
        let mut t = typed.clone();
        for o in t["message"]["witness"][key].as_array_mut().unwrap() {
            o["recipient"] = ATTACKER.into();
        }
        assert!(
            risks(&t).contains(&"Nothing comes back to the signer".to_owned()),
            "{reactor}"
        );
        // One more output, to the attacker, in the signer's token.
        let mut t = typed.clone();
        let mut extra = outputs[0].clone();
        extra["recipient"] = ATTACKER.into();
        t["message"]["witness"][key]
            .as_array_mut()
            .unwrap()
            .push(extra);
        let s = ux_section(&t, &signer);
        let part = s
            .risks
            .iter()
            .find(|r| r.title == "Part of the proceeds goes to another address")
            .unwrap_or_else(|| panic!("{reactor}: {:?}", titles(&s.risks)));
        assert!(part.detail.contains(ATTACKER) && part.detail.contains("(the signer, at least"));
        // The signer's minimum is 0.
        let mut t = typed.clone();
        for o in t["message"]["witness"][key].as_array_mut().unwrap() {
            o[min] = "0".into();
            if reactor == "ExclusiveDutchOrderReactor" {
                o["startAmount"] = "0".into();
            }
        }
        assert!(
            risks(&t).contains(&"Nothing guaranteed in return".to_owned()),
            "{reactor}"
        );
        // No outputs at all.
        let mut t = typed.clone();
        t["message"]["witness"][key] = Value::Array(Vec::new());
        assert!(
            risks(&t).contains(&"Nothing in return".to_owned()),
            "{reactor}"
        );
        // Another address's tokens.
        let mut t = typed.clone();
        t["message"]["witness"]["info"]["swapper"] = ATTACKER.into();
        assert!(
            risks(&t).contains(&"The order spends another address's tokens".to_owned()),
            "{reactor}"
        );
    }
}
