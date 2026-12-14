//! Every replay corpus's report, held to a golden: a change of when or what
//! state is asked for (rounds, batching, prefetching) must leave every
//! report byte-identical but for the counts of rounds and reads it states.
//!
//!   ELUME_WRITE_GOLDEN=1 cargo test -p elume-core golden_reports
//!     (writes `fixtures/golden_reports.json`: one keccak per case)
//!   ELUME_GOLDEN_DUMP=<dir> also writes each normalised report there, to
//!     compare two runs by hand.

use std::collections::BTreeMap;

use super::*;

/// A report without what only the cost of reading changes: the counts of
/// rounds and reads a simulation states it took (each count only: which
/// RPCs listed the state, and every other word, are kept).
fn normalised(report: &Report) -> String {
    let mut r = report.clone();
    if let Some(s) = r.simulation.as_mut() {
        for f in s.facts.iter_mut().filter(|f| f.label == "Run in") {
            f.value = counts_out(&f.value);
        }
    }
    serde_json::to_string_pretty(&r).unwrap()
}

/// `text` with each count of rounds, state items, listed and read-ahead
/// reads as `N`.
fn counts_out(text: &str) -> String {
    let words: Vec<&str> = text.split(' ').collect();
    let counted = ["round", "rounds", "state", "of", "read"];
    words
        .iter()
        .enumerate()
        .map(|(k, w)| {
            let digits = w.trim_start_matches('(');
            let next = words.get(k + 1).copied().unwrap_or_default();
            if !digits.is_empty()
                && digits.bytes().all(|b| b.is_ascii_digit())
                && counted.contains(&next)
                && words.get(k.wrapping_sub(1)).is_none_or(|p| *p != "block")
            {
                format!("{}N", &w[..w.len() - digits.len()])
            } else {
                (*w).to_owned()
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[test]
fn only_the_counts_are_normalised() {
    assert_eq!(
        counts_out(
            "block 5 (its time assumed 12 seconds after block 4), after 3 rounds of reads (57 state items, 40 of \
             them read first because an access list for the calls named them (the calls sent for it to Elume's \
             RPC only, never to a public RPC), 2 read ahead because the request names them)"
        ),
        "block 5 (its time assumed 12 seconds after block 4), after N rounds of reads (N state items, N of them \
         read first because an access list for the calls named them (the calls sent for it to Elume's RPC only, \
         never to a public RPC), N read ahead because the request names them)"
    );
}

fn path() -> String {
    format!(
        "{}/src/inspect/fixtures/golden_reports.json",
        env!("CARGO_MANIFEST_DIR")
    )
}

#[test]
fn golden_reports() {
    let mut reports: BTreeMap<String, String> = BTreeMap::new();
    for (incident, report, ..) in super::incident_replay::replayed() {
        reports.insert(
            format!("incidents/{}", incident["id"].as_str().unwrap()),
            normalised(&report),
        );
    }
    for corpus in ["benign", "permits", "delegations", "userops"] {
        for r in super::benign_replay::runs_of(corpus) {
            reports.insert(
                format!("{corpus}/{}", r.case["id"].as_str().unwrap()),
                normalised(&r.report),
            );
        }
    }
    let hashes: BTreeMap<&String, String> = reports
        .iter()
        .map(|(k, v)| {
            (
                k,
                crate::clear_signing::value::hex(&crate::clear_signing::value::keccak(
                    v.as_bytes(),
                )),
            )
        })
        .collect();
    if let Ok(dir) = std::env::var("ELUME_GOLDEN_DUMP") {
        std::fs::create_dir_all(&dir).unwrap();
        for (k, v) in &reports {
            std::fs::write(format!("{dir}/{}.json", k.replace('/', "__")), v).unwrap();
        }
    }
    if std::env::var_os("ELUME_WRITE_GOLDEN").is_some() {
        std::fs::write(
            path(),
            serde_json::to_string_pretty(&hashes).unwrap() + "\n",
        )
        .unwrap();
        return;
    }
    let golden: BTreeMap<String, String> = serde_json::from_str(
        &std::fs::read_to_string(path()).expect("a golden: ELUME_WRITE_GOLDEN=1"),
    )
    .unwrap();
    assert_eq!(
        golden.len(),
        hashes.len(),
        "the corpus changed: write the golden again"
    );
    let differ: Vec<&String> = hashes
        .iter()
        .filter(|(k, v)| golden.get(k.as_str()) != Some(*v))
        .map(|(k, _)| *k)
        .collect();
    assert!(
        differ.is_empty(),
        "reports differ from the golden: {differ:?}"
    );
}

/// By hand (round 23): each golden report's card and brief ids and grades,
/// one line per report, written to `ELUME_IDS_OUT`, so two builds' lines can
/// be compared (`diff`): what changed in `what` / `now` / `later` /
/// `brief.lead` / `brief.when`, not only that a hash did.
#[test]
#[ignore = "by hand: ELUME_IDS_OUT=<file>"]
fn print_golden_ids() {
    let Ok(out) = std::env::var("ELUME_IDS_OUT") else {
        return;
    };
    let mut rows: BTreeMap<String, String> = BTreeMap::new();
    let line = |r: &Report| {
        let o = &r.overview;
        let l = |x: &super::OverviewLine| format!("{:?}/{:?}", x.id, x.grade);
        format!(
            "what={} now={} later={} lead={:?}/{:?} when={:?}",
            l(&o.what),
            l(&o.now),
            o.later.as_ref().map_or("-".to_owned(), l),
            r.brief.lead.as_ref().map(|x| x.id),
            r.brief.lead.as_ref().map(|x| x.grade),
            r.brief.when
        )
    };
    for (incident, report, ..) in super::incident_replay::replayed() {
        rows.insert(
            format!("incidents/{}", incident["id"].as_str().unwrap()),
            line(&report),
        );
    }
    for corpus in ["benign", "permits", "delegations", "userops"] {
        for r in super::benign_replay::runs_of(corpus) {
            rows.insert(
                format!("{corpus}/{}", r.case["id"].as_str().unwrap()),
                line(&r.report),
            );
        }
    }
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            rows.insert(
                format!("{set}/{}", c["id"].as_str().unwrap_or("?")),
                line(&r),
            );
        }
    }
    let text: String = rows.iter().map(|(k, v)| format!("{k} {v}\n")).collect();
    std::fs::write(out, text).unwrap();
}
