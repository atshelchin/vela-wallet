//! Historical attacks, rebuilt from chain data (`fixtures/incidents/`, from
//! `rust/tools/sim-replay/incidents.mjs`): the exact request victims were
//! asked to sign, its rebuild verified against what the chain recorded.
//!
//! Elume does not block a signature; it explains one. The test asks whether
//! what Inspect shows, from the request alone, surfaces the decisive fact a
//! signer needed (each fixture's `decisive` risks), and that the digest it
//! computes is the one the chain recorded. What the request cannot tell
//! (that an address is an attacker's) is each fixture's `not_knowable`. Chain
//! reads and simulation (live state, not the incident's) are not part of the
//! test.

use serde_json::Value;

fn incidents() -> Vec<(String, Value)> {
    let dir = format!(
        "{}/src/inspect/fixtures/incidents",
        env!("CARGO_MANIFEST_DIR")
    );
    let mut out: Vec<(String, Value)> = std::fs::read_dir(&dir)
        .unwrap()
        .flatten()
        .filter(|e| e.path().extension().is_some_and(|x| x == "json"))
        .map(|e| {
            let v: Value =
                serde_json::from_str(&std::fs::read_to_string(e.path()).unwrap()).unwrap();
            (v["id"].as_str().unwrap().to_owned(), v)
        })
        .collect();
    out.sort_by(|a, b| a.0.cmp(&b.0));
    out
}

#[test]
fn each_incident_surfaces_what_its_signers_needed_to_see() {
    let mut table = Vec::new();
    for (id, incident) in incidents() {
        // Two separate claims, never merged: the rebuild is exactly what was
        // signed and used (proven against the chain), and that use belongs to
        // the incident named (attribution, from sources).
        assert!(
            incident["rebuild_verification"]
                .as_str()
                .is_some_and(|v| !v.is_empty()),
            "{id}: no rebuild verification"
        );
        let attribution = &incident["attribution"];
        let status = attribution["status"].as_str().unwrap_or_default();
        assert!(
            ["published", "matched", "weak"].contains(&status),
            "{id}: attribution `{status}`"
        );
        assert_eq!(
            attribution["recheck"].as_bool(),
            Some(status != "published"),
            "{id}: a case not published by a source must be marked for re-checking"
        );
        if id == "rlb-permit2-2025" {
            assert_eq!(status, "weak", "RLB is a weak attribution");
        }
        let request = incident["request"].to_string();
        let classified = crate::sign_request::classify(&request)
            .unwrap_or_else(|e| panic!("{id}: does not classify: {e:?}"));
        let report = super::report::report(&classified, &[]);
        // Risks from the request (transactions) and from the signature
        // section (typed data), all read from the request alone.
        let mut risks: Vec<String> = report.risks.iter().map(|r| r.title.clone()).collect();
        let mut effects: Vec<String> = report.effects.iter().map(|r| r.title.clone()).collect();
        if let Some(s) = &report.signature {
            let digest = s
                .facts
                .iter()
                .find(|f| f.label == "Signing digest")
                .map(|f| f.value.as_str());
            assert_eq!(
                digest,
                incident["digest"].as_str(),
                "{id}: the digest is not the one the chain recorded"
            );
            if let Some(format) = incident["expect"]["format"].as_str() {
                let shown = s
                    .facts
                    .iter()
                    .find(|f| f.label == "Format")
                    .map(|f| f.value.as_str());
                assert_eq!(shown, Some(format), "{id}");
            }
            assert!(
                !s.risks
                    .iter()
                    .any(|r| r.title.ends_with("but not Seaport's contract")
                        || r.title.ends_with("but not Permit2's contract")),
                "{id}: a canonical deployment called an impostor"
            );
            risks.extend(s.risks.iter().map(|r| r.title.clone()));
            effects.extend(s.effects.iter().map(|r| r.title.clone()));
        } else {
            assert!(incident["digest"].is_null(), "{id}");
        }
        let decisive: Vec<&str> = incident["decisive"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .collect();
        // A decisive fact is surfaced as a risk indicator or, for what the
        // request does (a transfer), as an effect: the table says which.
        let mut surfaced = Vec::new();
        for d in &decisive {
            if risks.iter().any(|r| r == d) {
                surfaced.push(format!("{d} (risk indicator)"));
            } else if effects.iter().any(|e| e == d) {
                surfaced.push(format!("{d} (effect)"));
            } else {
                panic!("{id}: `{d}` not surfaced; risks: {risks:?}; effects: {effects:?}");
            }
        }
        table.push(format!(
            "{id:<38} [{status}] {}/{} surfaced: {}",
            decisive.len(),
            decisive.len(),
            surfaced.join("; ")
        ));
    }
    for line in &table {
        println!("INCIDENT {line}");
    }
    assert_eq!(table.len(), 22, "every incident fixture is checked");
}
