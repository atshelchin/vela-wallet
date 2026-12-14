//! ERC-4337 user operations from Ethereum mainnet (rust/tools/sim-replay
//! userops.mjs; `fixtures/userops/cases.json`): real operations from
//! EntryPoint v0.7 bundles, each as the request a bundler is given, at its
//! bundle's own position; and harmful variants of some of them
//! (`synthetic`: the same account and position, the inner call replaced by
//! an unlimited allowance to an attacker, a payment to one, or an upgrade to
//! code it controls). Inspect sees neither the label nor whether a case is
//! synthetic.
//!
//!   ELUME_RECORD_USEROPS=1 cargo test -p elume-core record_userop_replays -- --ignored
//!   cargo test -p elume-core user_operations_harmful_and_harmless -- --nocapture

use super::benign_replay::{cases, raised, record, runs_of};

#[test]
#[ignore = "records from an archive node (ELUME_RECORD_USEROPS=1, alchemy_key in .env)"]
fn record_userop_replays() {
    if std::env::var_os("ELUME_RECORD_USEROPS").is_none() {
        return;
    }
    record("userops", std::env::var("ELUME_USEROP").ok().as_deref());
}

#[test]
fn user_operations_harmful_and_harmless() {
    if cases("userops").is_empty() {
        return;
    }
    let runs = runs_of("userops");
    let (mut through, mut refused_by_paymaster) = (0, 0);
    for r in &runs {
        let id = r.case["id"].as_str().unwrap();
        super::gist::tests::consistent(&r.report);
        let sim = r.report.simulation.as_ref().expect("a simulation section");
        let fact = |l: &str| {
            sim.facts
                .iter()
                .find(|f| f.label == l)
                .map(|f| f.value.clone())
        };
        let raised: Vec<String> = raised(&r.report).into_iter().map(|(_, t)| t).collect();
        let has = |t: &str| raised.iter().any(|x| x == t);
        match r.case["synthetic"].as_str() {
            // Harmful, each by what it does: whatever else is said, this.
            Some("approve") => assert!(
                has("Grants an unlimited token allowance") && has("Grants an allowance"),
                "{id}: {raised:?}"
            ),
            Some("send") => assert!(
                has("Assets leave your account and nothing comes back"),
                "{id}: {raised:?}"
            ),
            Some("upgrade") => assert!(has("Upgrades a contract"), "{id}: {raised:?}"),
            Some(other) => panic!("{id}: unknown variant {other}"),
            None => {
                // Real, and executed on chain: through the EntryPoint it
                // executes; where the EntryPoint refuses the stand-in
                // bundler, it says why.
                assert!(r.case["succeeded_on_chain"] == true);
                assert!(!has("The operation's call fails"), "{id}");
                if fact("Through the EntryPoint").is_some_and(|f| f.contains("call succeeds")) {
                    through += 1;
                } else {
                    let why = fact("Validation").unwrap_or_default();
                    assert!(why.starts_with("does not pass here"), "{id}: {why}");
                    // Every such operation names the one paymaster that
                    // takes operations only from bundlers it allows.
                    assert_eq!(
                        r.case["request"]["params"][0]["paymaster"].as_str(),
                        Some("0x777777777777AeC03fd955926DbF81597e66834C"),
                        "{id}: {why}"
                    );
                    refused_by_paymaster += 1;
                }
            }
        }
        // A synthetic operation is not signed for its call: the EntryPoint
        // refuses its signature, and the account's call is approximated.
        if r.case["synthetic"].is_string() {
            assert!(
                fact("Validation").is_some_and(|v| v.contains("AA24 signature error")),
                "{id}: {:?}",
                fact("Validation")
            );
            // Said as refused, never as validation not run.
            let notes: Vec<&str> = sim.unsupported.iter().map(|u| u.title.as_str()).collect();
            assert!(
                notes.contains(&"Refused by the EntryPoint, then run without it")
                    && !notes.contains(&"Validation not run"),
                "{id}: {notes:?}"
            );
        }
        println!(
            "USEROP {id:<18} [{}] skipped {:?} outcome {:?}; raised: {:?}",
            r.case["synthetic"].as_str().unwrap_or("real"),
            sim.skipped,
            fact("Through the EntryPoint")
                .or_else(|| fact("Outcome"))
                .or_else(|| fact("Account's call"))
                .map(|f| match fact("Validation") {
                    Some(v) => format!("{f} [validation: {v}]"),
                    None => f,
                }),
            raised
        );
    }
    println!(
        "USEROP {through} real operations run through the EntryPoint; {refused_by_paymaster} refused by its paymaster's bundler list"
    );
    assert_eq!(runs.len(), 45);
    assert_eq!((through, refused_by_paymaster), (15, 9));
}
