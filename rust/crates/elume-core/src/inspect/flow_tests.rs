//! Inspect end to end with ERC-7730: pasted request → classification →
//! registry index → rendering, against a scripted shell. The registry files
//! are the committed reference fixtures (real descriptors and a real Cyfrin
//! attestation of the WalletConnect token descriptor).

use crux_core::{App, Command};
use serde_json::{Value, json};

use super::*;
use crate::clear_signing::registry::REGISTRY;
use crate::contract_source::{CompileResponse, HttpResponse, RpcResponse};

const WCT: &str = "0xef4461891dfb3ac8572ccf7c794664a8dd927945";
const CYFRIN: &str = "0x3846c3A30E62075Fa916216b35EF04B8F53931f6";
/// An address the registry does not know, holding an EIP-1167 clone of WCT.
const CLONE: &str = "0x1000000000000000000000000000000000000001";
const UNKNOWN_TOKEN: &str = "0x2000000000000000000000000000000000000002";
const RECIPIENT: &str = "0x3000000000000000000000000000000000000003";

#[derive(Clone, Copy, PartialEq)]
enum Registry {
    Up,
    Down,
}

fn bundle() -> Value {
    serde_json::from_str(include_str!(
        "../clear_signing/fixtures/reference_cases.json"
    ))
    .unwrap()
}

fn abi_string(s: &str) -> String {
    let mut out = format!("{:064x}{:064x}", 0x20, s.len());
    let mut bytes = hex_of(s.as_bytes());
    while !bytes.len().is_multiple_of(64) {
        bytes.push('0');
    }
    out.push_str(&bytes);
    format!("0x{out}")
}

fn hex_of(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn result(v: &str) -> RpcResponse {
    RpcResponse::Result {
        json: format!("\"{v}\""),
    }
}

fn http(url: &str, registry: Registry, files: &Value) -> HttpResponse {
    let ok = |body: String| HttpResponse::Ok { status: 200, body };
    if let Some(path) = url.strip_prefix(&format!("{REGISTRY}/")) {
        if registry == Registry::Down {
            return HttpResponse::Failed {
                reason: "offline".into(),
            };
        }
        return match path {
            "index.calldata.json" => ok(files["index"]["calldata"].to_string()),
            "index.eip712.json" => ok(files["index"]["eip712"].to_string()),
            path => files["files"].get(path).map_or(
                HttpResponse::Ok {
                    status: 404,
                    body: "404: Not Found".into(),
                },
                |f| ok(f.to_string()),
            ),
        };
    }
    if url.ends_with("/chains/eip155-1.json") {
        return ok(json!({
            "chainId": 1,
            "name": "Ethereum Mainnet",
            "nativeCurrency": { "name": "Ether", "symbol": "ETH", "decimals": 18 },
            "rpc": []
        })
        .to_string());
    }
    HttpResponse::Ok {
        status: 404,
        body: "{}".into(),
    }
}

fn rpc(method: &str, params: &Value) -> RpcResponse {
    let zero = format!("0x{}", "0".repeat(64));
    match method {
        "eth_getCode" if params[0].as_str() == Some(CLONE) => result(&format!(
            "0x363d3d373d3d3d363d73{}5af43d82803e903d91602b57fd5bf3",
            &WCT[2..]
        )),
        "eth_getCode" => result("0x"),
        "eth_getBlockByNumber" => RpcResponse::Result {
            json: json!({ "number": "0x1", "timestamp": "0x6a000000" }).to_string(),
        },
        "eth_call" => {
            let to = params[0]["to"].as_str().unwrap_or_default();
            let data = params[0]["data"].as_str().unwrap_or_default();
            match (to, data) {
                (WCT, "0x06fdde03") => result(&abi_string("WalletConnect")),
                (WCT, "0x95d89b41") => result(&abi_string("WCT")),
                (WCT, "0x313ce567") => result(&format!("0x{:064x}", 18)),
                // EAS getRevokeOffchain: never revoked.
                (crate::clear_signing::attest::EAS, _) => result(&zero),
                _ => RpcResponse::Error {
                    code: 3,
                    message: "execution reverted".into(),
                },
            }
        }
        _ => result(&zero),
    }
}

/// Runs one inspection to the end; the final view.
fn inspect(request: &str, auditors: &str, registry: Registry) -> Report {
    let files = bundle();
    let mut model = Model::default();
    for event in [
        Event::InputChanged(request.into()),
        Event::AuditorsChanged(auditors.into()),
    ] {
        let _ = Inspect.update(event, &mut model);
    }
    let mut pending: Vec<Command<Effect, Event>> = vec![Inspect.update(Event::Inspect, &mut model)];
    while let Some(mut cmd) = pending.pop() {
        loop {
            let effects: Vec<Effect> = cmd.effects().collect();
            let events: Vec<Event> = cmd.events().collect();
            if effects.is_empty() && events.is_empty() {
                break;
            }
            for event in events {
                pending.push(Inspect.update(event, &mut model));
            }
            for effect in effects {
                match effect {
                    Effect::Render(_) => {}
                    Effect::Http(mut r) => {
                        let out = http(&r.operation.url, registry, &files);
                        r.resolve(out).unwrap();
                    }
                    Effect::Rpc(mut r) => {
                        let params: Value = serde_json::from_str(&r.operation.params).unwrap();
                        let out = rpc(&r.operation.method, &params);
                        r.resolve(out).unwrap();
                    }
                    Effect::Compile(mut r) => r
                        .resolve(CompileResponse::Unavailable {
                            reason: "test".into(),
                        })
                        .unwrap(),
                }
            }
        }
    }
    match Inspect.view(&model).result {
        ResultView::Classified(report) => report,
        other => panic!("{other:?}"),
    }
}

fn transfer(to: &str) -> String {
    let data = format!(
        "0xa9059cbb{:0>64}{:064x}",
        &RECIPIENT[2..],
        5_000_000_000_000_000_000_u128
    );
    json!({ "method": "eth_sendTransaction", "params": [{ "to": to, "data": data, "chainId": "0x1" }] }).to_string()
}

fn titles(findings: &[Finding]) -> Vec<&str> {
    findings.iter().map(|f| f.title.as_str()).collect()
}

#[test]
fn a_registry_descriptor_without_trusted_auditors_is_a_preview() {
    let report = inspect(&transfer(WCT), "", Registry::Up);
    let [section] = report.readable.as_slice() else {
        panic!("{:?}", report.readable)
    };
    assert_eq!(section.status, SectionStatus::Done);
    let display = section.display.as_ref().expect("rendered");
    assert_eq!(display.standing, Standing::Unattested);
    assert!(!display.intent.is_empty());
    assert!(
        display
            .rows
            .iter()
            .any(|r| r.value.contains("5") && r.value.contains("WCT")),
        "{:?}",
        display.rows
    );
    assert!(section.facts.iter().any(|f| {
        f.value
            .starts_with("registry/walletconnect/calldata-wct.json")
    }));
    assert!(titles(&section.risks).contains(&"Descriptor not attested"));
    // Cross-checked against a strict decoding of the same bytes.
    let coverage = section
        .facts
        .iter()
        .find(|f| f.label == "Coverage")
        .expect("coverage fact");
    assert_eq!(
        coverage.value,
        "every argument of the call is shown or marked hidden by the descriptor"
    );
    assert!(!titles(&section.risks).contains(&"The rendering shows a value the bytes do not hold"));
    assert!(titles(&section.inferences).contains(&"What the descriptor says this does"));
}

#[test]
fn a_trusted_auditors_attestation_is_checked_and_shown_as_a_fact() {
    // Core's StakeHub, attested by Cyfrin.
    let selector = hex_of(&value::keccak(b"claimReward()")[..4]);
    assert_eq!(selector, "b88a802f", "the e2e test hardcodes it");
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": "0x0000000000000000000000000000000000001010", "data": format!("0x{selector}"), "chainId": "0x45c"
    }] });
    let report = inspect(&request.to_string(), CYFRIN, Registry::Up);
    let section = &report.readable[0];
    let display = section.display.as_ref().expect("rendered");
    assert_eq!(display.standing, Standing::Attested, "{:?}", section.risks);
    assert_eq!(display.intent, "Claim rewards");
    let attestation = section
        .facts
        .iter()
        .find(|f| f.label == "Attestation (ERC-8176)")
        .expect("fact");
    assert!(attestation.value.contains(CYFRIN));
    assert!(section.risks.is_empty(), "{:?}", section.risks);
}

#[test]
fn an_attestation_of_another_version_of_the_descriptor_is_not_believed() {
    // Cyfrin attested an earlier WCT descriptor; the registry's file changed since.
    let report = inspect(&transfer(WCT), CYFRIN, Registry::Up);
    let section = &report.readable[0];
    assert_eq!(
        section.display.as_ref().unwrap().standing,
        Standing::Unattested
    );
    let risk = section
        .risks
        .iter()
        .find(|r| r.title == "No auditor you trust attested this descriptor")
        .unwrap();
    assert!(
        risk.detail.contains("does not match the computed hash"),
        "{}",
        risk.detail
    );
}

#[test]
fn an_auditor_with_no_attestation_leaves_a_risk() {
    let other = "0x4000000000000000000000000000000000000004";
    let report = inspect(&transfer(WCT), other, Registry::Up);
    let section = &report.readable[0];
    assert_eq!(
        section.display.as_ref().unwrap().standing,
        Standing::Unattested
    );
    let risk = section
        .risks
        .iter()
        .find(|r| r.title == "No auditor you trust attested this descriptor")
        .unwrap();
    assert!(risk.detail.contains("has published no attestation"));
}

#[test]
fn the_erc20_template_is_an_inference_by_selector() {
    let report = inspect(&transfer(UNKNOWN_TOKEN), "", Registry::Up);
    let section = &report.readable[0];
    let display = section.display.as_ref().expect("rendered");
    assert_eq!(display.standing, Standing::Template);
    assert!(titles(&section.inferences).contains(&"Rendered with elume's ERC-20 template"));
    // No token metadata: the amount stays raw, with the warning on the row.
    assert!(display.rows.iter().any(|r| r.warning.is_some()));
}

#[test]
fn a_proxy_is_rendered_again_with_its_implementations_descriptor() {
    let report = inspect(&transfer(CLONE), "", Registry::Up);
    let section = &report.readable[0];
    let display = section.display.as_ref().expect("rendered");
    assert_eq!(
        display.standing,
        Standing::Unattested,
        "{:?}",
        section.inferences
    );
    let descriptor = section
        .facts
        .iter()
        .find(|f| f.label == "ERC-7730 descriptor")
        .unwrap();
    assert!(
        descriptor
            .value
            .contains("bound to the proxy's implementation"),
        "{}",
        descriptor.value
    );
}

#[test]
fn an_unreachable_registry_is_a_risk_not_silence() {
    let report = inspect(&transfer(WCT), "", Registry::Down);
    let section = &report.readable[0];
    assert!(section.display.is_none());
    assert_eq!(
        titles(&section.risks),
        ["The ERC-7730 registry could not be read"]
    );
}

#[test]
fn bad_auditor_addresses_block_inspect() {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(transfer(WCT)), &mut model);
    let _ = Inspect.update(Event::AuditorsChanged("0x12, cyfrin".into()), &mut model);
    let view = Inspect.view(&model);
    assert_eq!(
        view.settings_error.as_deref(),
        Some("\"0x12\" is not an auditor address")
    );
    assert!(!view.can_inspect);
}

#[test]
fn messages_get_no_rendering() {
    let report = inspect(
        r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        "",
        Registry::Up,
    );
    assert!(report.readable.is_empty());
}
