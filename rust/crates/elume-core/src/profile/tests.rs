//! Profiles assembled from recorded answers: Permit2 on Sepolia (a
//! non-mainnet Blockscout instance; deployed through the deterministic
//! CREATE2 deployer) and USDC on Ethereum mainnet.
//!
//!   ELUME_RECORD_PROFILES=1 cargo test -p elume-core record_profiles -- --ignored
//!     (alchemy_key from .env, never printed; `=permit2-sepolia` or
//!     `=usdc-mainnet` records that one only)

use std::io::{Read as _, Write as _};

use serde_json::{Value, json};

use super::*;

const PERMIT2: &str = "0x000000000022d473030f116ddee9f6b43ac78ba3";
const USDC: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";

fn dir() -> String {
    format!("{}/src/profile/fixtures", env!("CARGO_MANIFEST_DIR"))
}

fn plan_for(name: &str, at: u64) -> Plan {
    let (chain, address) = match name {
        "permit2-sepolia" => (11_155_111, PERMIT2),
        "usdc-mainnet" => (1, USDC),
        _ => unreachable!(),
    };
    Plan {
        chain,
        at: At::Block(at),
        explorer: explorer(chain),
        goplus: true,
        subjects: vec![Subject {
            address: value::address(address).unwrap(),
            follow_deployer: true,
            listed_code: None,
        }],
        signer: None,
    }
}

fn to_json(a: &Answer) -> Value {
    match a {
        Answer::Http(HttpResponse::Ok { status, body }) => {
            json!({ "status": status, "body": body })
        }
        Answer::Http(HttpResponse::Failed { reason }) => json!({ "http_failed": reason }),
        Answer::Rpc(RpcResponse::Result { json }) => {
            json!({ "result": serde_json::from_str::<Value>(json).unwrap() })
        }
        Answer::Rpc(RpcResponse::Error { code, message }) => {
            json!({ "error": { "code": code, "message": message } })
        }
        Answer::Rpc(RpcResponse::Failed { reason }) => json!({ "failed": reason }),
    }
}

fn from_json(v: &Value) -> Answer {
    if let Some(s) = v.get("status") {
        Answer::Http(HttpResponse::Ok {
            status: u16::try_from(s.as_u64().unwrap()).unwrap(),
            body: v["body"].as_str().unwrap().to_owned(),
        })
    } else if let Some(r) = v.get("http_failed") {
        Answer::Http(HttpResponse::Failed {
            reason: r.as_str().unwrap().to_owned(),
        })
    } else if let Some(r) = v.get("result") {
        Answer::Rpc(RpcResponse::Result {
            json: r.to_string(),
        })
    } else if let Some(e) = v.get("error") {
        Answer::Rpc(RpcResponse::Error {
            code: e["code"].as_i64().unwrap(),
            message: e["message"].as_str().unwrap().to_owned(),
        })
    } else {
        Answer::Rpc(RpcResponse::Failed {
            reason: v["failed"].as_str().unwrap_or("").to_owned(),
        })
    }
}

/// The recording: its block, and every answer by key.
fn recorded(name: &str) -> (Plan, Reads) {
    let file = std::fs::File::open(format!("{}/{name}.json.gz", dir())).unwrap();
    let mut text = String::new();
    flate2::read::GzDecoder::new(file)
        .read_to_string(&mut text)
        .unwrap();
    let v: Value = serde_json::from_str(&text).unwrap();
    let plan = plan_for(name, v["at"].as_u64().unwrap());
    let mut reads = Reads {
        rpc: v["rpc"].as_str().unwrap().to_owned(),
        ..Reads::default()
    };
    for (k, a) in v["answers"].as_object().unwrap() {
        reads.answers.insert(k.clone(), from_json(a));
    }
    // Recorded at the block's number; the plan now pins state reads to the
    // block's hash (as the simulation does): the same block's state, so each
    // number-keyed state read answers its hash-keyed form too.
    if let At::Block(n) = plan.at
        && let Some(Answer::Rpc(RpcResponse::Result { json })) = reads
            .answers
            .get(&format!("eth_getBlockByNumber [\"0x{n:x}\",false]"))
        && let Some(hash) = serde_json::from_str::<Value>(json)
            .ok()
            .and_then(|h| h.get("hash").and_then(Value::as_str).map(str::to_owned))
    {
        let tag = format!("\"0x{n:x}\"");
        let pinned = json!({ "blockHash": hash }).to_string();
        let aliases: Vec<(String, Answer)> = reads
            .answers
            .iter()
            .filter(|(k, _)| {
                [
                    "eth_getCode ",
                    "eth_getTransactionCount ",
                    "eth_getBalance ",
                ]
                .iter()
                .any(|m| k.starts_with(m))
                    && k.ends_with(&format!(",{tag}]"))
            })
            .map(|(k, a)| {
                (
                    k.replace(&format!(",{tag}]"), &format!(",{pinned}]")),
                    a.clone(),
                )
            })
            .collect();
        reads.answers.extend(aliases);
    }
    (plan, reads)
}

/// Runs the plan to the end on recorded answers: every read it asks for
/// is in the recording.
fn replay(name: &str) -> (Plan, Reads, usize) {
    let (plan, all) = recorded(name);
    let mut reads = Reads {
        rpc: all.rpc.clone(),
        ..Reads::default()
    };
    let mut asked = 0;
    loop {
        let next = plan.next(&reads);
        if next.is_empty() {
            break;
        }
        for r in next {
            let a = all
                .answers
                .get(&r.key())
                .unwrap_or_else(|| panic!("{name}: not recorded: {}", r.key()));
            reads.put(&r, a.clone());
            asked += 1;
        }
    }
    (plan, reads, asked)
}

fn curl(args: &[&str]) -> Option<Vec<u8>> {
    let out = std::process::Command::new("curl")
        .args(args)
        .output()
        .ok()?;
    out.status.success().then_some(out.stdout)
}

fn live_rpc(chain: u64, method: &str, params: &str) -> RpcResponse {
    let network = match chain {
        1 => "eth-mainnet",
        11_155_111 => "eth-sepolia",
        _ => unreachable!(),
    };
    let env =
        std::fs::read_to_string(format!("{}/../../../.env", env!("CARGO_MANIFEST_DIR"))).unwrap();
    let key = env
        .lines()
        .find_map(|l| l.strip_prefix("alchemy_key="))
        .map(str::trim)
        .expect("alchemy_key in .env");
    let url = format!("https://{network}.g.alchemy.com/v2/{key}");
    let body = json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": serde_json::from_str::<Value>(params).unwrap() }).to_string();
    for _ in 0..4 {
        let Some(out) = curl(&[
            "-s",
            "--max-time",
            "40",
            "-X",
            "POST",
            "-H",
            "content-type: application/json",
            "--data",
            &body,
            &url,
        ]) else {
            continue;
        };
        let Ok(v) = serde_json::from_slice::<Value>(&out) else {
            continue;
        };
        if let Some(e) = v.get("error") {
            return RpcResponse::Error {
                code: e["code"].as_i64().unwrap_or(-1),
                message: e["message"].as_str().unwrap_or("").into(),
            };
        }
        if let Some(r) = v.get("result") {
            return RpcResponse::Result {
                json: r.to_string(),
            };
        }
    }
    RpcResponse::Failed {
        reason: "no answer".into(),
    }
}

fn live_http(url: &str) -> HttpResponse {
    for _ in 0..3 {
        if let Some(out) = curl(&[
            "-s",
            "-L",
            "--max-time",
            "60",
            "-H",
            "accept: application/json",
            "-w",
            "\n%{http_code}",
            url,
        ]) {
            let text = String::from_utf8_lossy(&out).into_owned();
            if let Some((body, code)) = text.rsplit_once('\n')
                && let Ok(status) = code.trim().parse::<u16>()
                && status != 0
            {
                return HttpResponse::Ok {
                    status,
                    body: body.to_owned(),
                };
            }
        }
    }
    HttpResponse::Failed {
        reason: "no answer".into(),
    }
}

#[test]
#[ignore = "reads the network (ELUME_RECORD_PROFILES=1)"]
fn record_profiles() {
    let Some(only) = std::env::var_os("ELUME_RECORD_PROFILES") else {
        return;
    };
    for name in ["permit2-sepolia", "usdc-mainnet"] {
        if only != "1" && only != name {
            continue;
        }
        let chain = plan_for(name, 0).chain;
        let latest = match live_rpc(chain, "eth_blockNumber", "[]") {
            RpcResponse::Result { json } => {
                answers::quantity(&serde_json::from_str(&json).unwrap()).unwrap()
            }
            other => panic!("{other:?}"),
        };
        // A few blocks back: settled on every endpoint.
        let at = u64::try_from(latest).unwrap() - 10;
        let plan = plan_for(name, at);
        let mut reads = Reads {
            rpc: "Elume's RPC service".into(),
            ..Reads::default()
        };
        loop {
            let next = plan.next(&reads);
            if next.is_empty() {
                break;
            }
            for r in next {
                let a = match &r {
                    Read::Http { url } => Answer::Http(live_http(url)),
                    Read::Rpc { method, params } => Answer::Rpc(live_rpc(chain, method, params)),
                };
                reads.put(&r, a);
            }
        }
        let answers: serde_json::Map<String, Value> = reads
            .answers
            .iter()
            .map(|(k, a)| (k.clone(), to_json(a)))
            .collect();
        let v = json!({ "at": at, "rpc": reads.rpc, "answers": answers, "recorded": "2026-11-21" });
        std::fs::create_dir_all(dir()).unwrap();
        let mut gz = flate2::write::GzEncoder::new(
            std::fs::File::create(format!("{}/{name}.json.gz", dir())).unwrap(),
            flate2::Compression::best(),
        );
        gz.write_all(v.to_string().as_bytes()).unwrap();
        gz.finish().unwrap();
        println!("{name}: {} answers at block {at}", reads.answers.len());
    }
}

fn row(p: &AddressProfile, f: ProfileField) -> Option<&ProfileRow> {
    p.rows.iter().find(|r| r.field == f)
}

/// A non-mainnet Blockscout instance; the creation found through Sourcify's
/// deployment record; deployed through the deterministic CREATE2 deployer,
/// so the deployer (the sender) and the creator differ.
#[test]
fn permit2_on_sepolia() {
    let (plan, reads, asked) = replay("permit2-sepolia");
    assert_eq!(
        plan.explorer.as_deref(),
        Some("https://eth-sepolia.blockscout.com")
    );
    let profiles = assemble(&plan, &reads);
    let p = &profiles[0];
    assert_eq!(p.is_contract, Some(true));
    assert_eq!(p.name.as_deref(), Some("Permit2"));
    let c = p.creation.as_ref().unwrap();
    assert_eq!(
        c.transaction,
        "0x363df5deeead44d8fd38425f3986e3e81946a6c59d8b68fe33926cc700713173"
    );
    assert_eq!(c.block, Some(2_356_287));
    assert_eq!(c.named_by, "Sourcify");
    assert_eq!(
        c.sender.as_deref(),
        Some("0xf7fF46c69C1a6a20ac2e57CEa68fAA66361dB142")
    );
    // A transaction to the deterministic CREATE2 deployer, which Blockscout
    // names as the creator.
    assert_eq!(
        c.called.as_deref(),
        Some("0x4e59b44847b379578588920cA78FbF26c0B4956C")
    );
    assert_eq!(
        c.creator.as_deref(),
        Some("0x4e59b44847b379578588920cA78FbF26c0B4956C")
    );
    assert!(c.time_utc.as_deref().unwrap().starts_with("2022-11-25"));
    let age = p.age.as_ref().unwrap();
    assert!(age.days > 1_400, "{age:?}");
    assert!(matches!(
        row(p, ProfileField::Age).unwrap().basis,
        Basis::Rpc { .. }
    ));
    assert!(matches!(
        row(p, ProfileField::Name).unwrap().basis,
        Basis::Claim { .. }
    ));
    // Sourcify's deployer and Blockscout's creator differ: both stated.
    assert_eq!(p.differences.len(), 1);
    assert!(p.differences[0].contains("which the transaction called"));
    let d = p.creator_difference.as_ref().expect("typed");
    assert_ne!(d.deployer, d.creator);
    assert!(d.creator_was_called);
    // The deployer's own shallow profile.
    let d = &profiles[1];
    assert_eq!(d.role, ProfileRole::Deployer);
    assert_eq!(d.address, "0xf7fF46c69C1a6a20ac2e57CEa68fAA66361dB142");
    assert_eq!(
        d.deployer_of.as_deref(),
        Some("0x000000000022D473030F116dDEE9F6B43aC78BA3")
    );
    assert_eq!(d.is_contract, Some(false));
    assert!(d.nonce.unwrap() > 0);
    assert!(matches!(
        p.goplus,
        GoPlusAnswer::NoData | GoPlusAnswer::Answered { .. } | GoPlusAnswer::NotAnswered { .. }
    ));
    println!(
        "permit2-sepolia: {asked} reads\n{}",
        serde_json::to_string_pretty(&profiles).unwrap()
    );
}

#[test]
fn usdc_on_mainnet() {
    let (plan, reads, asked) = replay("usdc-mainnet");
    let profiles = assemble(&plan, &reads);
    let p = &profiles[0];
    assert_eq!(p.is_contract, Some(true));
    let c = p.creation.as_ref().unwrap();
    assert!(
        c.time_utc.as_deref().unwrap().starts_with("2018-08-03"),
        "{c:?}"
    );
    assert!(p.age.as_ref().unwrap().days > 2_500);
    assert_eq!((p.transactions, p.transactions_at_least), (Some(50), true));
    assert!(p.first_transaction.is_some());
    assert!(profiles.len() == 2 && profiles[1].role == ProfileRole::Deployer);
    println!(
        "usdc-mainnet: {asked} reads\n{}",
        serde_json::to_string_pretty(&profiles[0].rows).unwrap()
    );
}

#[test]
fn no_explorer_says_why_and_reads_only_the_chain() {
    let plan = Plan {
        chain: 999_999,
        at: At::Block(10),
        explorer: explorer(999_999),
        goplus: false,
        subjects: vec![Subject {
            address: [0x11; 20],
            follow_deployer: true,
            listed_code: None,
        }],
        signer: None,
    };
    let mut reads = Reads::default();
    // First the block, then its state, pinned to its hash (as the
    // simulation pins it).
    let first = plan.next(&reads);
    assert_eq!(first.len(), 1, "{first:?}");
    let hash = format!("0x{}", "ab".repeat(32));
    let mut rounds = 0;
    loop {
        let next = plan.next(&reads);
        if next.is_empty() {
            break;
        }
        rounds += 1;
        assert!(next.iter().all(|r| matches!(r, Read::Rpc { .. })));
        for r in &next {
            let a = match r {
                Read::Rpc { method, .. } if method == "eth_getCode" => "\"0x\"".to_owned(),
                Read::Rpc { method, .. } if method == "eth_getBlockByNumber" => {
                    format!(r#"{{"number":"0xa","timestamp":"0x5","hash":"{hash}"}}"#)
                }
                Read::Rpc { params, .. } => {
                    assert!(
                        params.contains(&hash),
                        "pinned to the block's hash: {params}"
                    );
                    "\"0x3\"".to_owned()
                }
                Read::Http { .. } => unreachable!("no explorer"),
            };
            reads.put(r, Answer::Rpc(RpcResponse::Result { json: a }));
        }
    }
    assert_eq!(rounds, 2);
    let p = &assemble(&plan, &reads)[0];
    assert_eq!(p.is_contract, Some(false));
    assert_eq!(p.nonce, Some(3));
    assert!(p.gaps.iter().any(|g| g.field == ProfileField::Name
        && g.why == "no Blockscout instance Elume knows covers chain 999999"));
    assert_eq!(p.goplus, GoPlusAnswer::Off);
    assert!(p.creation.is_none() && p.age.is_none());
}

fn account_plan(subject: Subject, signer: Option<[u8; 20]>) -> Plan {
    Plan {
        chain: 1,
        at: At::Block(10),
        explorer: Some("https://eth.blockscout.com".into()),
        goplus: true,
        subjects: vec![subject],
        signer,
    }
}

/// Answers every read the plan asks for until it asks for nothing: code
/// `code`, the block with a hash, quantities `0x1`, explorer and GoPlus 404.
fn run_plan(plan: &Plan, code: &str) -> (Reads, Vec<Read>) {
    let mut reads = Reads::default();
    let mut asked = Vec::new();
    loop {
        let next = plan.next(&reads);
        if next.is_empty() {
            return (reads, asked);
        }
        for r in next {
            let a = match &r {
                Read::Rpc { method, .. } if method == "eth_getCode" => {
                    Answer::Rpc(RpcResponse::Result {
                        json: format!("\"{code}\""),
                    })
                }
                Read::Rpc { method, .. } if method == "eth_getBlockByNumber" => {
                    Answer::Rpc(RpcResponse::Result {
                        json: format!(
                            r#"{{"number":"0xa","timestamp":"0x5","hash":"0x{}"}}"#,
                            "cd".repeat(32)
                        ),
                    })
                }
                Read::Rpc { .. } => Answer::Rpc(RpcResponse::Result {
                    json: "\"0x1\"".into(),
                }),
                Read::Http { .. } => Answer::Http(HttpResponse::Ok {
                    status: 404,
                    body: "{}".into(),
                }),
            };
            reads.put(&r, a);
            asked.push(r);
        }
    }
}

/// Review 5, 21: no code, and the nonce read failed: the kind of address is
/// not known (never "no code yet", which an account that sent transactions
/// is not).
#[test]
fn no_code_and_no_nonce_is_no_kind() {
    let plan = account_plan(
        Subject {
            address: [0x42; 20],
            follow_deployer: false,
            listed_code: None,
        },
        None,
    );
    let mut reads = Reads::default();
    loop {
        let next = plan.next(&reads);
        if next.is_empty() {
            break;
        }
        for r in next {
            let a = match &r {
                Read::Rpc { method, .. } if method == "eth_getCode" => {
                    Answer::Rpc(RpcResponse::Result {
                        json: "\"0x\"".into(),
                    })
                }
                Read::Rpc { method, .. } if method == "eth_getTransactionCount" => {
                    Answer::Rpc(RpcResponse::Failed {
                        reason: "down".into(),
                    })
                }
                Read::Rpc { method, .. } if method == "eth_getBlockByNumber" => {
                    Answer::Rpc(RpcResponse::Result {
                        json: format!(
                            r#"{{"number":"0xa","timestamp":"0x5","hash":"0x{}"}}"#,
                            "cd".repeat(32)
                        ),
                    })
                }
                Read::Rpc { .. } => Answer::Rpc(RpcResponse::Result {
                    json: "\"0x1\"".into(),
                }),
                Read::Http { .. } => Answer::Http(HttpResponse::Ok {
                    status: 404,
                    body: "{}".into(),
                }),
            };
            reads.put(&r, a);
        }
    }
    let p = &assemble(&plan, &reads)[0];
    assert_eq!(p.is_contract, Some(false));
    assert_eq!(p.nonce, None);
    assert_eq!(p.address_kind, None);
}

/// The signer's own account: its on-chain state is read; no explorer page
/// and no GoPlus is asked, and each says so, typed.
#[test]
fn the_signers_own_account_is_not_looked_up() {
    let plan = account_plan(
        Subject {
            address: [0x22; 20],
            follow_deployer: false,
            listed_code: None,
        },
        Some([0x22; 20]),
    );
    let (reads, asked) = run_plan(&plan, "0x");
    assert!(
        asked.iter().all(|r| matches!(r, Read::Rpc { .. })),
        "{asked:?}"
    );
    let p = &assemble(&plan, &reads)[0];
    assert_eq!(p.nonce, Some(1));
    assert_eq!(p.balance.as_deref(), Some("1"));
    assert_eq!(p.is_contract, Some(false));
    for field in [
        ProfileField::Name,
        ProfileField::Tokens,
        ProfileField::FirstTransaction,
        ProfileField::Transactions,
        ProfileField::GoPlus,
    ] {
        assert!(
            p.gaps
                .iter()
                .any(|g| g.field == field && g.reason == GapReason::SignersOwnAccount),
            "{field:?}: {:?}",
            p.gaps
        );
    }
    assert_eq!(
        p.goplus,
        GoPlusAnswer::NotAsked {
            reason: GapReason::SignersOwnAccount
        }
    );
    // Never "no Blockscout instance covers…" for it: it was not asked, not missing.
    assert!(
        !p.gaps
            .iter()
            .any(|g| g.reason == GapReason::ChainNotCovered)
    );
}

/// The signer as a contract's deployer (a Safe its owner deployed): the
/// deployer's profile asks no explorer page either, and says why, typed.
#[test]
fn the_signer_as_a_deployer_is_not_looked_up_either() {
    let signer = [0x44; 20];
    let creation = format!("0x{}", "77".repeat(32));
    let plan = account_plan(
        Subject {
            address: [0x55; 20],
            follow_deployer: true,
            listed_code: None,
        },
        Some(signer),
    );
    let mut reads = Reads::default();
    let mut asked: Vec<Read> = Vec::new();
    loop {
        let next = plan.next(&reads);
        if next.is_empty() {
            break;
        }
        for r in next {
            let a = match &r {
                Read::Rpc { method, params } if method == "eth_getCode" => {
                    let code = if params.contains(&value::hex(&signer)) { "0x" } else { "0x6080" };
                    Answer::Rpc(RpcResponse::Result { json: format!("\"{code}\"") })
                }
                Read::Rpc { method, .. } if method == "eth_getBlockByNumber" => Answer::Rpc(RpcResponse::Result {
                    json: format!(r#"{{"number":"0xa","timestamp":"0x5","hash":"0x{}"}}"#, "cd".repeat(32)),
                }),
                Read::Rpc { method, .. } if method == "eth_getTransactionByHash" => Answer::Rpc(RpcResponse::Result {
                    json: format!(r#"{{"from":"{}","to":null,"blockNumber":"0x5"}}"#, value::hex(&signer)),
                }),
                Read::Rpc { .. } => Answer::Rpc(RpcResponse::Result { json: "\"0x1\"".into() }),
                Read::Http { url } if url.contains("fields=deployment") => Answer::Http(HttpResponse::Ok {
                    status: 200,
                    body: json!({ "deployment": { "transactionHash": creation, "blockNumber": "5", "deployer": value::hex(&signer) } })
                        .to_string(),
                }),
                Read::Http { .. } => Answer::Http(HttpResponse::Ok { status: 404, body: "{}".into() }),
            };
            reads.put(&r, a);
            asked.push(r);
        }
    }
    let signer_hex = value::checksum(&signer);
    assert!(
        !asked.iter().any(|r| matches!(r, Read::Http { url } if url.contains(&signer_hex) || url.contains(&value::hex(&signer)))),
        "{asked:?}"
    );
    let profiles = assemble(&plan, &reads);
    let d = profiles
        .iter()
        .find(|p| p.role == ProfileRole::Deployer)
        .expect("the deployer's profile");
    assert_eq!(d.nonce, Some(1), "its on-chain state is read");
    assert!(
        d.gaps
            .iter()
            .any(|g| g.field == ProfileField::Name && g.reason == GapReason::SignersOwnAccount)
    );
}

/// A contract Elume's tables list, whose code read is the code on file:
/// its creation and deployer are not asked, and each says so, typed. With
/// other code at the address, they are asked as for any contract.
#[test]
fn a_contract_identified_by_its_code_hash_has_no_creation_lookup() {
    let code = "0x6080604052";
    let hash = value::hex(&value::keccak(&value::decode_hex(code).unwrap()));
    let listed = |expected: String| {
        account_plan(
            Subject {
                address: [0x33; 20],
                follow_deployer: true,
                listed_code: Some(("Permit2".into(), expected)),
            },
            None,
        )
    };
    let plan = listed(hash);
    let (reads, asked) = run_plan(&plan, code);
    let deployment =
        |r: &Read| matches!(r, Read::Http { url } if url.contains("fields=deployment"));
    assert!(!asked.iter().any(deployment), "{asked:?}");
    assert!(
        !asked
            .iter()
            .any(|r| matches!(r, Read::Rpc { method, .. } if method == "eth_getTransactionByHash"))
    );
    let p = &assemble(&plan, &reads)[0];
    for field in [
        ProfileField::Creation,
        ProfileField::Age,
        ProfileField::Deployer,
    ] {
        assert!(
            p.gaps.iter().any(|g| g.field == field
                && g.reason == GapReason::IdentifiedByCodeHash
                && g.why.contains("Permit2")),
            "{field:?}: {:?}",
            p.gaps
        );
    }
    // The explorer is still asked (its name, its mark): only the creation is skipped.
    assert!(
        asked
            .iter()
            .any(|r| matches!(r, Read::Http { url } if url.contains("/api/v2/addresses/")))
    );
    // Other code than the file's: the creation is looked up.
    let other = listed(format!("0x{}", "00".repeat(32)));
    let (_, asked) = run_plan(&other, code);
    assert!(asked.iter().any(deployment), "{asked:?}");
}

#[test]
fn goplus_answers_as_returned() {
    let ok = |body: Value| HttpResponse::Ok {
        status: 200,
        body: body.to_string(),
    };
    let none = ok(
        json!({ "code": 1, "message": "ok", "result": { "cybercrime": "0", "phishing_activities": "0", "contract_address": "-1", "data_source": "" } }),
    );
    assert_eq!(answers::goplus(&none), GoPlusAnswer::NoData);
    let flagged = ok(
        json!({ "code": 1, "result": { "cybercrime": "0", "phishing_activities": "1", "contract_address": "0", "data_source": "SlowMist, ScamSniffer", "number_of_malicious_contracts_created": "2" } }),
    );
    match answers::goplus(&flagged) {
        GoPlusAnswer::Answered {
            flags,
            number_of_malicious_contracts_created,
            data_source,
        } => {
            assert_eq!(
                flags,
                vec![GoPlusFlag {
                    kind: super::answers::GoPlusKind::PhishingActivities,
                    field: "phishing_activities".into(),
                    answer: "1".into()
                }]
            );
            assert_eq!(number_of_malicious_contracts_created, Some(2));
            assert_eq!(data_source, ["SlowMist", "ScamSniffer"]);
        }
        other => panic!("{other:?}"),
    }
    assert!(
        matches!(answers::goplus(&ok(json!({ "code": 4029, "message": "too many requests" }))), GoPlusAnswer::NotAnswered { why } if why == "GoPlus says too many requests")
    );
    assert_eq!(
        answers::goplus_url(1, &[0xab; 20]),
        "https://api.gopluslabs.io/api/v1/address_security/0xabababababababababababababababababababab?chain_id=1"
    );
}

#[test]
fn sourcify_deployment_record() {
    let r = HttpResponse::Ok {
        status: 200,
        body: r#"{"deployment":{"transactionHash":"0x363df5deeead44d8fd38425f3986e3e81946a6c59d8b68fe33926cc700713173","blockNumber":"2356287","transactionIndex":"0","deployer":"0xf7fF46c69C1a6a20ac2e57CEa68fAA66361dB142"},"match":"match"}"#.into(),
    };
    let d = answers::sourcify_deployment(&r).unwrap().unwrap();
    assert_eq!(d.block, Some(2_356_287));
    assert_eq!(
        answers::sourcify_deployment(&HttpResponse::Ok {
            status: 404,
            body: String::new()
        }),
        Ok(None)
    );
    assert_eq!(utc(1_669_385_988), "2022-11-25 14:19:48 UTC");
}
