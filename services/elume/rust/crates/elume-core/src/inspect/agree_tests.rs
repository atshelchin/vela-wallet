//! The summaries agree with the overview, over every review set and every
//! replay corpus (round 22).

use super::agree::disagreements;

fn all_reports() -> Vec<(String, super::Report)> {
    let mut out = Vec::new();
    for set in super::sets_replay::REVIEW_SETS {
        for (case, r) in super::sets_replay::runs_of(set) {
            out.push((
                format!("{set}/{}", case["id"].as_str().unwrap_or_default()),
                r,
            ));
        }
    }
    for corpus in ["benign", "permits", "delegations", "userops"] {
        for r in super::benign_replay::runs_of(corpus) {
            out.push((
                format!("{corpus}/{}", r.case["id"].as_str().unwrap_or_default()),
                r.report,
            ));
        }
    }
    for (incident, report, ..) in super::incident_replay::replayed() {
        out.push((
            format!("incidents/{}", incident["id"].as_str().unwrap_or_default()),
            report,
        ));
    }
    out
}

#[test]
fn the_summaries_agree_with_the_overview_everywhere() {
    let all = all_reports();
    assert!(all.len() > 150, "{}", all.len());
    let wrong: Vec<String> = all
        .iter()
        .flat_map(|(id, r)| {
            disagreements(r)
                .into_iter()
                .map(move |d| format!("{id}: {d}"))
        })
        .collect();
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
}
