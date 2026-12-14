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
pub(in crate::inspect) enum Registry {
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
    // Blockscout's address endpoint: what an explorer says of the address.
    if url.starts_with("https://eth.blockscout.com/api/v2/addresses/") {
        return ok(json!({
            "is_contract": true,
            "creator_address_hash": "0x3846c3a30e62075fa916216b35ef04b8f53931f6",
            "creation_transaction_hash": format!("0x{}", "ab".repeat(32))
        })
        .to_string());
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
        // The clone's implementation: code that runs only itself (a
        // descriptor is bound through an implementation only then).
        "eth_getCode" if params[0].as_str() == Some(WCT) => result("0x6080604052600080fd"),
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
pub(in crate::inspect) fn inspect(request: &str, auditors: &str, registry: Registry) -> Report {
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
                    Effect::Cached(mut r) => r
                        .resolve(crate::contract_source::CachedResponse {
                            response: HttpResponse::Failed {
                                reason: "no list files here".into(),
                            },
                            fetched_at: None,
                            stale_because: None,
                        })
                        .unwrap(),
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
        ResultView::Classified(report) => {
            super::gist::tests::consistent(&report);
            report
        }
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

/// Review 5, 7: a batch whose first call has 1–3 bytes of calldata (no
/// reading) never takes the other call's descriptor by position.
#[test]
fn a_short_call_in_a_batch_gets_no_other_calls_descriptor() {
    let data = format!(
        "0xa9059cbb{:0>64}{:064x}",
        &RECIPIENT[2..],
        5_000_000_000_000_000_000_u128
    );
    let request = json!({ "method": "wallet_sendCalls", "params": [{
        "version": "2.0.0", "chainId": "0x1", "from": RECIPIENT,
        "calls": [{ "to": UNKNOWN_TOKEN, "data": "0x00" }, { "to": WCT, "data": data }]
    }]})
    .to_string();
    let report = inspect(&request, "", Registry::Up);
    assert_eq!(report.readable.len(), 1, "{:?}", report.readable);
    let first = report.views.iter().find(|v| v.call == 0).expect("call 1");
    assert!(
        !matches!(
            first.descriptor,
            crate::views::DescriptorView::Registry { .. }
        ),
        "{:?}",
        first.descriptor
    );
    assert_ne!(first.names_from, crate::views::NamesFrom::Descriptor);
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

/// The view carries evidence, never a verdict: no field, anywhere in a
/// report, is a safety flag or a score.
#[test]
fn nothing_in_a_report_reads_as_a_verdict() {
    fn keys(v: &Value, out: &mut Vec<String>) {
        match v {
            Value::Object(map) => {
                for (k, v) in map {
                    out.push(k.to_ascii_lowercase());
                    keys(v, out);
                }
            }
            Value::Array(items) => items.iter().for_each(|v| keys(v, out)),
            _ => {}
        }
    }
    let report = inspect(&transfer(WCT), CYFRIN, Registry::Up);
    let mut all = Vec::new();
    keys(&serde_json::to_value(&report).unwrap(), &mut all);
    for word in ["verdict", "safe", "score", "trusted", "danger"] {
        assert!(
            !all.iter().any(|k| k.contains(word)),
            "a field named like `{word}`: {all:?}"
        );
    }
    // And every fact and finding says what it rests on.
    let sections = report
        .readable
        .iter()
        .map(|r| (&r.facts, [&r.risks, &r.inferences]));
    for (facts, findings) in sections {
        assert!(!facts.is_empty());
        for f in findings.into_iter().flatten() {
            assert!(!matches!(&f.basis, Basis::Verified { how, .. } if how.is_empty()));
        }
    }
}

#[test]
fn the_erc20_template_is_an_inference_by_selector() {
    let report = inspect(&transfer(UNKNOWN_TOKEN), "", Registry::Up);
    let section = &report.readable[0];
    let display = section.display.as_ref().expect("rendered");
    assert_eq!(display.standing, Standing::Template);
    assert!(titles(&section.inferences).contains(&"Rendered with Elume's ERC-20 template"));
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

// --- Nested calls ----------------------------------------------------------

mod nested_calls {
    use super::*;
    use crate::contract_source::{
        AbiOrigin, AbiView, CodeView, CompileView, ContractCheck, FunctionView, Language,
        ProxyClaimView, ProxyView, RpcUsed, SourceChannel, SourceCheck, SourceView,
        bytecode::Match,
    };

    const ACCOUNT: &str = "0x5000000000000000000000000000000000000005";
    const USDC: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";

    /// A check that reproduced `name`'s sources, with this ABI.
    fn checked(
        address: &str,
        selector: &str,
        signature: &str,
        name: &str,
        abi: Value,
    ) -> Box<ContractCheck> {
        Box::new(ContractCheck {
            chain_id: 1,
            address: address.into(),
            selector: Some(selector.into()),
            read_at: crate::contract_source::ReadAtView::Latest,
            contract: SourceCheck {
                address: address.into(),
                code_hash: None,
                code: CodeView::Contract {
                    bytes: 1000,
                    rpc: RpcUsed::Private,
                },
                channels: Vec::new(),
                source: Some(SourceView {
                    channel: SourceChannel::Sourcify,
                    language: Language::Solidity,
                    compiler_version: "0.8.23+commit.f704f362".into(),
                    contract: format!("src/{name}.sol:{name}"),
                    claim: "exact_match".into(),
                }),
                compile: CompileView::Reproduced {
                    version: "0.8.23+commit.f704f362".into(),
                    matched: Match::Perfect,
                    libraries: Vec::new(),
                    immutables: 0,
                    metadata_sections: 1,
                },
                abi: AbiView {
                    origin: AbiOrigin::LocalCompile,
                    channel: Some(SourceChannel::Sourcify),
                    json: Some(abi.to_string()),
                    functions: 1,
                },
            },
            proxy: ProxyView::NoDelegation,
            proxy_claim: ProxyClaimView::None,
            implementation: None,
            function: FunctionView::FromAbi {
                signature: signature.into(),
                in_implementation: false,
            },
            implementation_delegates: None,
        })
    }

    fn function(name: &str, inputs: Value) -> Value {
        json!([{ "type": "function", "name": name, "inputs": inputs, "outputs": [], "stateMutability": "nonpayable" }])
    }

    /// `execute(USDC, 0, transfer(RECIPIENT, 5e6))` on a SimpleAccount.
    fn request() -> String {
        let transfer = format!("a9059cbb{:0>64}{:064x}", &RECIPIENT[2..], 5_000_000);
        let data = format!(
            "0xb61d27f6{:0>64}{:064x}{:064x}{:064x}{transfer}{}",
            &USDC[2..],
            0,
            0x60,
            68,
            "0".repeat(56)
        );
        json!({ "method": "eth_sendTransaction", "params": [{ "to": ACCOUNT, "data": data, "chainId": "0x1" }] })
            .to_string()
    }

    #[test]
    fn a_forwarded_call_gets_its_own_check_and_decoding() {
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(request()), &mut model);
        let _ = Inspect.update(Event::Inspect, &mut model);
        let run = model.run;

        let account = checked(
            ACCOUNT,
            "0xb61d27f6",
            "execute(address,uint256,bytes)",
            "SimpleAccount",
            function(
                "execute",
                json!([{ "name": "dest", "type": "address" }, { "name": "value", "type": "uint256" }, { "name": "func", "type": "bytes" }]),
            ),
        );
        let mut cmd = Inspect.update(
            Event::CheckDone {
                run,
                index: 0,
                check: account,
            },
            &mut model,
        );
        // The forwarded call's target gets a check of its own.
        assert!(
            cmd.effects()
                .any(|e| matches!(e, Effect::Http(_) | Effect::Rpc(_)))
        );
        let slots = &model.last.as_ref().unwrap().slots;
        assert_eq!(slots.len(), 2);
        assert_eq!(slots[1].label, "Called contract › call 1");
        assert_eq!(slots[1].address, USDC);

        let ResultView::Classified(report) = Inspect.view(&model).result else {
            panic!()
        };
        let call = report.contracts[0].call.as_ref().expect("decoded");
        let nested = call.nested.as_ref().expect("forwarding");
        assert!(nested.schema.starts_with("smart-account execute"));
        assert_eq!(nested.items[0].label, "Call 1");
        assert!(
            nested.items[0].summary.contains("calls 0xa9059cbb"),
            "{}",
            nested.items[0].summary
        );
        assert!(
            report.contracts[0]
                .inferences
                .iter()
                .any(|f| f.title == "What the call forwards, by its signature")
        );
        // A rendering is queued for the inner call too.
        assert_eq!(report.readable.len(), 2);

        let token = checked(
            USDC,
            "0xa9059cbb",
            "transfer(address,uint256)",
            "FiatTokenV2_2",
            function(
                "transfer",
                json!([{ "name": "to", "type": "address" }, { "name": "value", "type": "uint256" }]),
            ),
        );
        let _ = Inspect.update(
            Event::CheckDone {
                run,
                index: 1,
                check: token,
            },
            &mut model,
        );
        let ResultView::Classified(report) = Inspect.view(&model).result else {
            panic!()
        };
        let inner = report.contracts[1].call.as_ref().expect("inner decoded");
        let rows: Vec<(&str, &str)> = inner
            .rows
            .iter()
            .map(|r| (r.name.as_str(), r.value.as_str()))
            .collect();
        assert_eq!(
            rows,
            [
                ("to", "0x3000000000000000000000000000000000000003"),
                ("value", "5000000")
            ]
        );
        assert!(
            report.contracts[1]
                .title
                .starts_with("Called contract › call 1: ")
        );
    }

    #[test]
    fn universal_router_commands_are_read_from_its_table() {
        // execute(commands = [WRAP_ETH, SWEEP], inputs, deadline).
        let wrap = format!("{:064x}{:064x}", 2, 1000);
        let sweep = format!("{:0>64}{:064x}{:064x}", "cc".repeat(20), 1, 0);
        let words = [
            format!("{:064x}", 0x60),
            format!("{:064x}", 0xa0),
            format!("{:064x}", 1_900_000_000u64),
            format!("{:064x}", 2),
            format!("0b04{}", "0".repeat(60)),
            format!("{:064x}", 2),
            format!("{:064x}", 0x40),
            format!("{:064x}", 0xa0),
            format!("{:064x}", 64),
            wrap,
            format!("{:064x}", 96),
            sweep,
        ];
        let data = format!("0x3593564c{}", words.concat());
        let request = json!({ "method": "eth_sendTransaction", "params": [{ "to": ACCOUNT, "data": data, "chainId": "0x1" }] });
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(request.to_string()), &mut model);
        let _ = Inspect.update(Event::Inspect, &mut model);
        let abi = json!([
            { "type": "function", "name": "execute", "inputs": [
                { "name": "commands", "type": "bytes" }, { "name": "inputs", "type": "bytes[]" }, { "name": "deadline", "type": "uint256" }
            ], "outputs": [], "stateMutability": "payable" },
            { "type": "function", "name": "poolManager", "inputs": [], "outputs": [{ "name": "", "type": "address" }], "stateMutability": "view" }
        ]);
        let router = checked(
            ACCOUNT,
            "0x3593564c",
            "execute(bytes,bytes[],uint256)",
            "UniversalRouter",
            abi,
        );
        let run = model.run;
        let _ = Inspect.update(
            Event::CheckDone {
                run,
                index: 0,
                check: router,
            },
            &mut model,
        );
        let ResultView::Classified(report) = Inspect.view(&model).result else {
            panic!()
        };
        let section = &report.contracts[0];
        let nested = section
            .call
            .as_ref()
            .unwrap()
            .nested
            .as_ref()
            .expect("plan");
        let labels: Vec<&str> = nested.items.iter().map(|i| i.label.as_str()).collect();
        assert_eq!(labels, ["1. WRAP_ETH", "2. SWEEP"]);
        assert!(
            nested.items[0]
                .notes
                .iter()
                .any(|n| n.contains("ADDRESS_THIS")),
            "{:?}",
            nested.items[0].notes
        );
        assert!(
            nested.items[1]
                .notes
                .iter()
                .any(|n| n.contains("MSG_SENDER"))
        );
        let wrap_rows: Vec<(&str, &str)> = nested.items[0]
            .rows
            .iter()
            .map(|r| (r.name.as_str(), r.value.as_str()))
            .collect();
        assert_eq!(
            wrap_rows,
            [
                ("recipient", "0x0000000000000000000000000000000000000002"),
                ("amount", "1000")
            ]
        );
        let universal = section
            .inferences
            .iter()
            .find(|f| f.title == "Universal Router commands")
            .unwrap();
        assert!(universal.detail.contains("router v2"));
        assert!(section.risks.is_empty(), "{:?}", section.risks);
        // Commands are not calls: no forwarded slots.
        assert_eq!(model.last.as_ref().unwrap().slots.len(), 1);
    }

    #[test]
    fn a_safe_delegatecall_is_a_risk() {
        // execTransaction(to, 0, data, operation 1, …): a delegatecall.
        let words = [
            format!("{:0>64}", "77".repeat(20)),
            format!("{:064x}", 0),
            format!("{:064x}", 0x140),
            format!("{:064x}", 1),
            format!("{:064x}", 0),
            format!("{:064x}", 0),
            format!("{:064x}", 0),
            format!("{:064x}", 0),
            format!("{:064x}", 0),
            format!("{:064x}", 0x180),
            format!("{:064x}", 4),
            format!("12345678{}", "0".repeat(56)),
            format!("{:064x}", 0),
        ];
        let data = format!("0x6a761202{}", words.concat());
        let request = json!({ "method": "eth_sendTransaction", "params": [{ "to": ACCOUNT, "data": data, "chainId": "0x1" }] });
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(request.to_string()), &mut model);
        let _ = Inspect.update(Event::Inspect, &mut model);
        let inputs = json!([
            { "name": "to", "type": "address" }, { "name": "value", "type": "uint256" }, { "name": "data", "type": "bytes" },
            { "name": "operation", "type": "uint8" }, { "name": "safeTxGas", "type": "uint256" }, { "name": "baseGas", "type": "uint256" },
            { "name": "gasPrice", "type": "uint256" }, { "name": "gasToken", "type": "address" },
            { "name": "refundReceiver", "type": "address" }, { "name": "signatures", "type": "bytes" }
        ]);
        let safe = checked(
            ACCOUNT,
            "0x6a761202",
            "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)",
            "Safe",
            function("execTransaction", inputs),
        );
        let run = model.run;
        let _ = Inspect.update(
            Event::CheckDone {
                run,
                index: 0,
                check: safe,
            },
            &mut model,
        );
        let ResultView::Classified(report) = Inspect.view(&model).result else {
            panic!()
        };
        let risks = &report.contracts[0].risks;
        assert!(
            risks
                .iter()
                .any(|r| r.title == "A forwarded call runs another contract's code as this one"),
            "{risks:?}"
        );
        let nested = report.contracts[0]
            .call
            .as_ref()
            .unwrap()
            .nested
            .as_ref()
            .unwrap();
        assert!(
            nested.items[0]
                .summary
                .starts_with("delegatecall to 0x7777"),
            "{}",
            nested.items[0].summary
        );
    }
}

// --- Simulation ------------------------------------------------------------

pub(super) mod simulation {
    use std::collections::BTreeMap;

    use super::*;
    use crate::clear_signing::value::{checksum, hex};
    use crate::simulate::tests::{TO as RECIPIENT_OF_TOKENS, fake_token, fee_token, reverter};

    const SIGNER: &str = "0x1111111111111111111111111111111111111111";
    const FEE: &str = "0x7474747474747474747474747474747474747474";
    const FAKE: &str = "0x7373737373737373737373737373737373737373";
    const REVERTS: &str = "0x7272727272727272727272727272727272727272";
    /// Calls 0x64 (ArbSys on Arbitrum; an ordinary empty account on Ethereum).
    const CALLS_ARBSYS: &str = "0x8181818181818181818181818181818181818181";
    /// Calls Base's B20Factory (0xB20f…, no code at all).
    const CALLS_B20_FACTORY: &str = "0x8282828282828282828282828282828282828282";
    const ENTRY_POINT: &str = "0x0000000071727de22e5e9d8baf0edac6f37da032";
    /// A contract that overwrites slot 0 with its first argument.
    const OVERWRITES: &str = "0x9622942296229422962294229622942296229422";
    /// On any call, sends everything it holds to SWEPT_TO: PUSH1 0 ×4
    /// SELFBALANCE PUSH20 SWEPT_TO GAS CALL STOP.
    const SWEEPER: &str = "0x5eee5eee5eee5eee5eee5eee5eee5eee5eee5eee";
    const SWEPT_TO: &str = "0x4444444444444444444444444444444444444444";
    /// Makes any call it is told to, for anyone: CALL(to = word 1, value =
    /// word 2), as execute(address,uint256,bytes) lays them out.
    const BACKDOOR: &str = "0xbacdbacdbacdbacdbacdbacdbacdbacdbacdbacd";
    /// The backdoor, for CONTROLLER only: CALLER PUSH20 CONTROLLER EQ
    /// PUSH1 0x1b JUMPI STOP JUMPDEST, then the backdoor's body.
    const GATED: &str = "0x6a7e6a7e6a7e6a7e6a7e6a7e6a7e6a7e6a7e6a7e";
    const CONTROLLER: &str = "0x6a1c0e5d2b7f9a3e4c8d1f2a3b4c5d6e7f809102";
    /// owner() answers the account's slot 0; the backdoor obeys only that
    /// owner: PUSH1 0 CALLDATALOAD PUSH1 0xe0 SHR PUSH4 owner() EQ PUSH1
    /// 0x18 JUMPI CALLER PUSH1 0 SLOAD EQ PUSH1 0x24 JUMPI STOP; 0x18:
    /// return SLOAD(0); 0x24: the backdoor's body.
    const OWNED: &str = "0x0eed0eed0eed0eed0eed0eed0eed0eed0eed0eed";
    /// A smart account that, on any call, installs MODULE as a validator
    /// (ERC-7579's ModuleInstalled(1, MODULE)) and sets its EIP-1967
    /// implementation to NEW_IMPL.
    const TAKEN_OVER: &str = "0x7a4e07e17a4e07e17a4e07e17a4e07e17a4e07e1";
    const MODULE: &str = "0x5b3a8c1d9e0f2a4b6c7d8e9f0a1b2c3d4e5f6a7b";
    const NEW_IMPL: &str = "0x9c8b7a6f5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b";
    /// CREATE2 (salt 7) of its calldata as init code; returns the address.
    const FACTORY: &str = "0x7575757575757575757575757575757575757575";
    const FACTORY_CODE: &str = "0x36600060003760073660006000f560005260206000f3";
    /// Deploys code that returns 42.
    const ACCOUNT_INIT: &str = "0x69602a60005260206000f3600052600a6016f3";
    /// On any call, emits Approval(caller, word 1, word 2), as
    /// approve(address,uint256) lays them out: PUSH1 0x24 CALLDATALOAD
    /// PUSH1 0 MSTORE PUSH1 4 CALLDATALOAD CALLER PUSH32 topic PUSH1 0x20
    /// PUSH1 0 LOG3 STOP. Its allowance() answers nothing.
    pub(in crate::inspect) const APPROVER: &str = "0x7676767676767676767676767676767676767676";

    /// address → (balance, code); storage: (address, slot) → word.
    struct Chain {
        accounts: BTreeMap<String, (String, String)>,
        storage: BTreeMap<(String, String), String>,
    }

    fn chain() -> Chain {
        let mut slot = [0u8; 32];
        slot[12..].copy_from_slice(&[0x11; 20]);
        Chain {
            accounts: BTreeMap::from([
                (SIGNER.into(), ("0xde0b6b3a7640000".into(), "0x".into())),
                (FEE.into(), ("0x0".into(), hex(&fee_token()))),
                (FAKE.into(), ("0x0".into(), hex(&fake_token()))),
                (REVERTS.into(), ("0x0".into(), hex(&reverter()))),
                (FACTORY.into(), ("0x0".into(), FACTORY_CODE.into())),
                // Writes its first argument into slot 0, whatever the
                // function (no PUSH0: the harness block predates it):
                // PUSH1 4 CALLDATALOAD PUSH1 0 SSTORE STOP.
                (OVERWRITES.into(), ("0x0".into(), "0x60043560005500".into())),
                (
                    SWEEPER.into(),
                    (
                        "0x0".into(),
                        format!("0x600060006000600047{}{}5af100", "73", &SWEPT_TO[2..]),
                    ),
                ),
                (
                    BACKDOOR.into(),
                    ("0x0".into(), "0x60006000600060006024356004355af100".into()),
                ),
                (
                    TAKEN_OVER.into(),
                    (
                        "0x0".into(),
                        // MSTORE(0, 1) MSTORE(0x20, MODULE)
                        // LOG1(0, 0x40, ModuleInstalled) SSTORE(EIP-1967 slot, NEW_IMPL) STOP
                        format!(
                            "0x6001600052 73{} 602052 7f{} 60406000a1 73{} 7f{} 55 00",
                            &MODULE[2..],
                            &hex(&crate::clear_signing::value::keccak(
                                b"ModuleInstalled(uint256,address)"
                            ))[2..],
                            &NEW_IMPL[2..],
                            "360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
                        )
                        .replace(' ', ""),
                    ),
                ),
                (
                    OWNED.into(),
                    (
                        "0x0".into(),
                        "0x60003560e01c638da5cb5b1460185733600054146024570\
                         05b60005460005260206000f35b60006000600060006024356004355af100"
                            .replace(' ', ""),
                    ),
                ),
                (
                    GATED.into(),
                    (
                        "0x0".into(),
                        format!(
                            "0x3373{}14601b57005b60006000600060006024356004355af100",
                            &CONTROLLER[2..]
                        ),
                    ),
                ),
                (
                    CALLS_ARBSYS.into(),
                    ("0x0".into(), "0x6000600060006000600060645af100".into()),
                ),
                (
                    CALLS_B20_FACTORY.into(),
                    (
                        "0x0".into(),
                        "0x600060006000600060007 3b20f0000000000000000000000000000000000005af100"
                            .replace(' ', ""),
                    ),
                ),
                (
                    APPROVER.into(),
                    (
                        "0x0".into(),
                        format!(
                            "0x60243560005260043533 7f{} 60206000a3 00",
                            &hex(&crate::clear_signing::value::keccak(
                                b"Approval(address,address,uint256)"
                            ))[2..]
                        )
                        .replace(' ', ""),
                    ),
                ),
            ]),
            // The signer holds 100 of the fee token (balances at slot = holder).
            // The signer holds 100 of the fee token; the signer's slot 0
            // (as a Safe, its implementation) holds 0x…1111.
            storage: BTreeMap::from([
                ((FEE.into(), hex(&slot)), format!("0x{:064x}", 100)),
                (
                    (SIGNER.into(), hex(&[0u8; 32])),
                    format!("0x{:064x}", 0x1111),
                ),
            ]),
        }
    }

    fn answer(chain: &Chain, method: &str, params: &Value) -> RpcResponse {
        let ok = |v: Value| RpcResponse::Result {
            json: v.to_string(),
        };
        let arg = |i: usize| params[i].as_str().unwrap_or_default().to_ascii_lowercase();
        let account = |i: usize| {
            chain
                .accounts
                .get(&arg(i))
                .cloned()
                .unwrap_or(("0x0".into(), "0x".into()))
        };
        match method {
            "eth_getBlockByNumber" => ok(json!({
                "number": "0x100", "hash": hex(&[1u8; 32]), "parentHash": hex(&[2u8; 32]),
                "timestamp": "0x6b49d200", "gasLimit": "0x2aea540",
                "miner": hex(&[0u8; 20]),
                // ArbOS 61 in bytes 16..24, as an Arbitrum header carries it.
                "mixHash": format!("0x{}3d{}", "00".repeat(23), "00".repeat(8)),
                "baseFeePerGas": "0x1"
            })),
            "eth_getBalance" => ok(json!(account(0).0)),
            "eth_getTransactionCount" => ok(json!("0x0")),
            "eth_getCode" => ok(json!(account(0).1)),
            "eth_getStorageAt" => ok(json!(
                chain
                    .storage
                    .get(&(arg(0), arg(1)))
                    .cloned()
                    .unwrap_or_else(|| hex(&[0u8; 32]))
            )),
            _ => RpcResponse::Error {
                code: 3,
                message: "execution reverted".into(),
            },
        }
    }

    fn run(request: &Value) -> SimulationSection {
        report(request).simulation.expect("a simulation section")
    }

    /// The whole report, run to the end on the scripted chain; its gist
    /// checked against it.
    pub(in crate::inspect) fn report(request: &Value) -> Report {
        let chain = chain();
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(request.to_string()), &mut model);
        // User operations carry no chain: the chain field gives it.
        let _ = Inspect.update(Event::ChainChanged("1".into()), &mut model);
        let mut pending = vec![Inspect.update(Event::Inspect, &mut model)];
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
                            let out = if let Some(chain) = r
                                .operation
                                .url
                                .split("/chains/eip155-")
                                .nth(1)
                                .and_then(|c| c.trim_end_matches(".json").parse::<u64>().ok())
                            {
                                // The chain asked about, with one public RPC of its own.
                                HttpResponse::Ok {
                                    status: 200,
                                    body: json!({ "chainId": chain, "rpc": [format!("https://rpc.chain-{chain}.example")] })
                                        .to_string(),
                                }
                            } else {
                                HttpResponse::Ok {
                                    status: 404,
                                    body: "{}".into(),
                                }
                            };
                            r.resolve(out).unwrap();
                        }
                        Effect::Rpc(mut r) => {
                            let params: Value = serde_json::from_str(&r.operation.params).unwrap();
                            r.resolve(answer(&chain, &r.operation.method, &params))
                                .unwrap();
                        }
                        Effect::Cached(mut r) => r
                            .resolve(crate::contract_source::CachedResponse {
                                response: HttpResponse::Failed {
                                    reason: "no list files here".into(),
                                },
                                fetched_at: None,
                                stale_because: None,
                            })
                            .unwrap(),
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
            ResultView::Classified(report) => {
                super::super::gist::tests::consistent(&report);
                report
            }
            other => panic!("{other:?}"),
        }
    }

    fn tx(to: &str) -> Value {
        json!({ "method": "eth_sendTransaction", "params": [{
            "from": SIGNER, "to": to, "data": "0x12345678", "chainId": "0x1"
        }] })
    }

    fn batch(atomic: Option<bool>) -> Value {
        let mut params = json!({
            "version": "2.0.0", "from": SIGNER, "chainId": "0x1",
            "calls": [{ "to": FEE, "data": "0x12345678" }, { "to": REVERTS, "data": "0x" }]
        });
        if let Some(atomic) = atomic {
            params["atomicRequired"] = json!(atomic);
        }
        json!({ "method": "wallet_sendCalls", "params": [params] })
    }

    fn titles(f: &[Finding]) -> Vec<&str> {
        f.iter().map(|x| x.title.as_str()).collect()
    }

    fn fact<'a>(sim: &'a SimulationSection, label: &str) -> Option<&'a str> {
        sim.facts
            .iter()
            .find(|f| f.label == label)
            .map(|f| f.value.as_str())
    }

    #[test]
    fn observed_state_and_reported_events_are_kept_apart() {
        // A fee-on-transfer token: 10 leave the signer, 7 arrive, the event says 7.
        let sim = run(&tx(FEE));
        assert_eq!(sim.status, SectionStatus::Done);
        assert_eq!(fact(&sim, "Outcome"), Some("succeeds"));
        assert!(
            fact(&sim, "State read at")
                .unwrap()
                .contains(&hex(&[1u8; 32]))
        );
        let me = &sim.observed[0];
        assert!(me.signer);
        assert_eq!(me.change.as_str(), "-10");
        // Observed: computed by the simulation, through the token's balanceOf.
        assert!(
            matches!(&me.basis, Basis::Simulated { on, .. } if on.starts_with("the token's balanceOf")),
            "{:?}",
            me.basis
        );
        // Reported: the token's own claim.
        assert!(
            sim.movements
                .iter()
                .all(|m| m.basis.same(&Basis::claim("the token's own event")))
        );
        // Not modelled: inconclusive, never a fact.
        assert!(
            sim.unsupported
                .iter()
                .all(|u| matches!(u.basis, Basis::Inconclusive { .. }))
        );
        assert!(
            sim.observed
                .iter()
                .any(|r| r.account == checksum(&RECIPIENT_OF_TOKENS) && r.change == "+7")
        );
        let [m] = sim.movements.as_slice() else {
            panic!("{:?}", sim.movements)
        };
        assert_eq!((m.event.as_str(), m.amount.as_str()), ("Transfer", "7"));
        let heuristics = titles(&sim.heuristics);
        assert!(
            heuristics.contains(&"A token's events and its balances disagree"),
            "{heuristics:?}"
        );
        assert!(heuristics.contains(&"Assets leave your account and nothing comes back"));
        // A fee, not rounding: typed, and still a finding.
        assert!(
            sim.event_differences.iter().any(|d| !d.rounding),
            "{:?}",
            sim.event_differences
        );
        assert!(sim.risks.is_empty(), "{:?}", sim.risks);
        assert!(titles(&sim.unsupported).contains(&"Fees, nonce and block"));
    }

    #[test]
    fn events_the_state_does_not_honour_show_as_events_only() {
        let sim = run(&tx(FAKE));
        // The Transfer is reported, but nothing in the state moved.
        assert_eq!(sim.movements.len(), 1);
        assert!(sim.observed.is_empty(), "{:?}", sim.observed);
        let mismatch = sim
            .heuristics
            .iter()
            .find(|h| h.title == "A token's events and its balances disagree")
            .unwrap();
        assert!(
            mismatch.detail.contains("balanceOf changes by 0"),
            "{}",
            mismatch.detail
        );
        assert!(
            !titles(&sim.heuristics).contains(&"Assets leave your account and nothing comes back")
        );
    }

    #[test]
    fn a_failing_atomic_batch_shows_nothing_taking_effect() {
        for atomic in [Some(true), None] {
            let sim = run(&batch(atomic));
            assert_eq!(fact(&sim, "Call 1"), Some("succeeds"));
            assert!(
                fact(&sim, "Call 2")
                    .unwrap()
                    .starts_with("reverts: Error(\"nope\")")
            );
            assert!(
                sim.observed.is_empty() && sim.movements.is_empty(),
                "{atomic:?}: {:?}",
                sim.observed
            );
            assert!(fact(&sim, "Effect").is_some());
            assert_eq!(titles(&sim.risks), ["The request fails in simulation"]);
        }
        assert!(titles(&run(&batch(None)).unsupported).contains(&"Atomicity not stated"));
    }

    #[test]
    fn a_failing_non_atomic_batch_shows_what_ran() {
        let sim = run(&batch(Some(false)));
        assert!(
            sim.observed.iter().any(|r| r.signer && r.change == "-10"),
            "{:?}",
            sim.observed
        );
        assert!(titles(&sim.unsupported).contains(&"Calls after a failure"));
        assert!(titles(&sim.unsupported).contains(&"Batch execution context"));
    }

    #[test]
    fn user_operations_say_what_is_not_run() {
        let op = |call_data: &str| {
            json!({ "method": "eth_sendUserOperation", "params": [{
                "sender": SIGNER, "nonce": "0x0", "callData": call_data,
                "callGasLimit": "0x10000", "verificationGasLimit": "0x10000", "preVerificationGas": "0x1",
                "maxFeePerGas": "0x1", "maxPriorityFeePerGas": "0x1", "signature": "0x"
            }, ENTRY_POINT] })
        };
        let sim = run(&op("0x"));
        assert!(sim.skipped.is_none(), "{:?}", sim.skipped);
        let unsupported = titles(&sim.unsupported);
        assert!(
            unsupported.contains(&"User operation execution context"),
            "{unsupported:?}"
        );
        assert!(unsupported.contains(&"Validation not run"));
        assert!(!unsupported.contains(&"executeUserOp"));
        // executeUserOp: the account gets the whole operation and its hash.
        let sim = run(&op("0x8dd7712f"));
        assert!(sim.skipped.is_none(), "{:?}", sim.skipped);
        assert!(titles(&sim.unsupported).contains(&"executeUserOp"));
        // For an unknown EntryPoint, the hash cannot be computed.
        let mut unknown = op("0x8dd7712f");
        unknown["params"][1] = json!(FEE);
        let sim = run(&unknown);
        assert!(
            sim.skipped.as_deref().unwrap().contains("executeUserOp"),
            "{:?}",
            sim.skipped
        );
    }

    /// Validation is not run, and on mainnet accounts that depend on it
    /// reverted in the approximation though their operations succeeded: a
    /// failing call is inconclusive, never shown as the operation failing.
    #[test]
    fn a_user_operation_that_fails_in_the_approximation_is_inconclusive() {
        let op = |sender: &str| {
            json!({ "method": "eth_sendUserOperation", "params": [{
                "sender": sender, "nonce": "0x0", "callData": "0x12345678",
                "callGasLimit": "0x10000", "verificationGasLimit": "0x10000", "preVerificationGas": "0x1",
                "maxFeePerGas": "0x1", "maxPriorityFeePerGas": "0x1", "signature": "0x"
            }, ENTRY_POINT] })
        };
        let sim = run(&op(REVERTS));
        let outcome = sim.facts.iter().find(|f| f.label == "Outcome").unwrap();
        assert!(
            outcome.value.ends_with("(in the approximation)"),
            "{}",
            outcome.value
        );
        assert!(matches!(outcome.basis, Basis::Inconclusive { .. }));
        assert_eq!(titles(&sim.risks), ["The simulation is inconclusive"]);
        assert!(sim.risks[0].detail.contains("validateUserOp"));
        assert!(!titles(&sim.risks).contains(&"The request fails in simulation"));
        assert!(titles(&sim.unsupported).contains(&"A failing operation is still included"));

        // A success says what it is: an approximation, validation not run.
        let sim = run(&op(SIGNER));
        let outcome = sim.facts.iter().find(|f| f.label == "Outcome").unwrap();
        assert_eq!(outcome.value, "succeeds");
        assert!(
            matches!(&outcome.basis, Basis::Simulated { on, .. } if on.contains("validation was not run")),
            "{:?}",
            outcome.basis
        );
    }

    fn deploy(nonce: Option<&str>) -> Value {
        let mut tx = json!({ "from": SIGNER, "data": ACCOUNT_INIT, "chainId": "0x1" });
        if let Some(n) = nonce {
            tx["nonce"] = json!(n);
        }
        json!({ "method": "eth_sendTransaction", "params": [tx] })
    }

    fn addr(text: &str) -> [u8; 20] {
        crate::clear_signing::value::address(text).unwrap()
    }

    #[test]
    fn a_deployment_shows_its_contract_and_how_its_address_is_known() {
        // The node reports nonce 0 for the signer.
        let at = hex(&simulate::create_address(addr(SIGNER), 0));
        let sim = run(&deploy(Some("0x0")));
        assert_eq!(fact(&sim, "Outcome"), Some("succeeds"));
        let f = sim
            .facts
            .iter()
            .find(|f| f.label == "Contract address")
            .unwrap();
        assert_eq!(f.value, format!("{at} (if the transaction is included)"));
        assert!(matches!(f.basis, Basis::Verified { .. }));
        let [row] = sim.created.as_slice() else {
            panic!("{:?}", sim.created)
        };
        assert_eq!(row.address.as_deref(), Some(at.as_str()));
        assert!(row.kept);
        assert_eq!(row.result, "created: 10 bytes of code");
        assert!(row.how.starts_with("CREATE by the transaction itself"));
        assert!(titles(&sim.unsupported).contains(&"The new contract is not examined"));

        // No nonce in the request: the address is the current nonce's, and says so.
        let sim = run(&deploy(None));
        let f = sim
            .facts
            .iter()
            .find(|f| f.label == "Contract address")
            .unwrap();
        assert_eq!(f.value, format!("{at} (at the sender's current nonce)"));
        assert!(
            matches!(&f.basis, Basis::Simulated { on, .. } if on.contains("the wallet sets the nonce")),
            "{:?}",
            f.basis
        );

        // Another nonce than the sender's: not run on the state it will meet.
        let sim = run(&deploy(Some("0x5")));
        assert_eq!(titles(&sim.risks), ["The simulation is inconclusive"]);
        assert!(
            sim.risks[0].detail.contains("nonce 5"),
            "{}",
            sim.risks[0].detail
        );
        assert!(sim.created.is_empty() && sim.observed.is_empty());
        let f = sim
            .facts
            .iter()
            .find(|f| f.label == "Contract address")
            .unwrap();
        assert_eq!(
            f.value,
            format!(
                "{} (if the transaction is included)",
                hex(&simulate::create_address(addr(SIGNER), 5))
            )
        );
    }

    fn deploying_op(sender: &str, entry_point: &str) -> Value {
        json!({ "method": "eth_sendUserOperation", "params": [{
            "sender": sender, "nonce": "0x0", "factory": FACTORY, "factoryData": ACCOUNT_INIT,
            "callData": "0x12345678",
            "callGasLimit": "0x10000", "verificationGasLimit": "0x10000", "preVerificationGas": "0x1",
            "maxFeePerGas": "0x1", "maxPriorityFeePerGas": "0x1", "signature": "0x"
        }, entry_point] })
    }

    #[test]
    fn a_user_operation_deploys_its_account_through_the_entry_points_rules() {
        let init = crate::clear_signing::value::decode_hex(ACCOUNT_INIT).unwrap();
        let mut salt = [0u8; 32];
        salt[31] = 7;
        let sender = hex(&simulate::create2_address(
            addr(FACTORY),
            salt,
            crate::clear_signing::value::keccak(&init),
        ));
        let sim = run(&deploying_op(&sender, ENTRY_POINT));
        assert!(
            sim.risks
                .iter()
                .all(|r| r.title != "The simulation is inconclusive"),
            "{:?}",
            sim.risks
        );
        assert_eq!(fact(&sim, "Factory call"), Some("succeeds"));
        assert_eq!(fact(&sim, "Account's call"), Some("succeeds"));
        let [row] = sim.created.as_slice() else {
            panic!("{:?}", sim.created)
        };
        assert_eq!(row.address.as_deref(), Some(sender.as_str()));
        assert!(row.kept && row.how.starts_with("CREATE2 by"));
        assert!(
            matches!(&row.basis, Basis::Simulated { on, .. } if on.contains("recomputed here")),
            "{:?}",
            row.basis
        );
        let notes = titles(&sim.unsupported);
        assert!(
            notes.contains(&"Account deployment approximated"),
            "{notes:?}"
        );
        let note = sim
            .unsupported
            .iter()
            .find(|f| f.title == "Account deployment approximated")
            .unwrap();
        // v0.7's SenderCreator, as checked on mainnet.
        assert!(
            note.detail
                .contains("0xefc2c1444ebcc4db75e7613d20c6a62ff67a167c"),
            "{}",
            note.detail
        );

        // A sender the factory does not create: inconclusive (AA14), not a failure.
        let sim = run(&deploying_op(RECIPIENT, ENTRY_POINT));
        assert_eq!(titles(&sim.risks), ["The simulation is inconclusive"]);
        assert!(
            sim.risks[0].detail.contains("AA14"),
            "{}",
            sim.risks[0].detail
        );
        assert!(sim.created.is_empty());

        // An unknown EntryPoint: whose SenderCreator would call the factory is unknown.
        let sim = run(&deploying_op(&sender, FEE));
        assert!(
            sim.skipped.as_deref().unwrap().contains("SenderCreator"),
            "{:?}",
            sim.skipped
        );
    }

    fn safe_tx(to: &str, gas_price: &str, operation: u8) -> Value {
        let typed = json!({
            "types": {
                "EIP712Domain": [{ "name": "chainId", "type": "uint256" }, { "name": "verifyingContract", "type": "address" }],
                "SafeTx": [
                    { "name": "to", "type": "address" }, { "name": "value", "type": "uint256" },
                    { "name": "data", "type": "bytes" }, { "name": "operation", "type": "uint8" },
                    { "name": "safeTxGas", "type": "uint256" }, { "name": "baseGas", "type": "uint256" },
                    { "name": "gasPrice", "type": "uint256" }, { "name": "gasToken", "type": "address" },
                    { "name": "refundReceiver", "type": "address" }, { "name": "nonce", "type": "uint256" }
                ]
            },
            "primaryType": "SafeTx",
            // The Safe is the harness's funded account.
            "domain": { "chainId": 1, "verifyingContract": SIGNER },
            "message": {
                "to": to, "value": "0", "data": "0x12345678", "operation": operation,
                "safeTxGas": "0", "baseGas": "0", "gasPrice": gas_price,
                "gasToken": "0x0000000000000000000000000000000000000000",
                "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": "0"
            }
        });
        json!({ "method": "eth_signTypedData_v4", "params": [RECIPIENT, typed.to_string()] })
    }

    #[test]
    fn a_safe_transaction_is_simulated_as_the_safe_calling_its_target() {
        let sim = run(&safe_tx(FEE, "0", 0));
        assert_eq!(fact(&sim, "Outcome"), Some("succeeds"));
        assert!(
            sim.observed.iter().any(|r| r.signer && r.change == "-10"),
            "the Safe's own balance: {:?}",
            sim.observed
        );
        assert!(titles(&sim.unsupported).contains(&"Safe execution context"));
        // The harness's "Safe" is a plain account: not run through a Safe's
        // execTransaction, and said to be no Safe.
        assert!(fact(&sim, "Not run through the Safe").is_some());
        assert!(titles(&sim.risks).contains(&"The account does not answer as a Safe"));

        // A failing call: with safeTxGas and gasPrice 0, the whole execution
        // reverts (Safe's GS013); otherwise the Safe records the failure.
        let sim = run(&safe_tx(REVERTS, "0", 0));
        assert!(fact(&sim, "Effect").unwrap().contains("reverts as a whole"));
        let sim = run(&safe_tx(REVERTS, "1", 0));
        assert!(fact(&sim, "Effect").unwrap().contains("the nonce is used"));
        // A gas price set: the refund is said not to be simulated.
        assert!(titles(&sim.unsupported).contains(&"The gas refund is not simulated"));
        let sim = run(&safe_tx(FEE, "0", 0));
        assert!(!titles(&sim.unsupported).contains(&"The gas refund is not simulated"));
    }

    /// Bybit's shape: a DELEGATECALL whose data reads as a token transfer,
    /// to code that overwrites the Safe's slot 0. Emulated, it shows the
    /// Safe's implementation changing.
    #[test]
    fn a_safe_delegatecall_is_simulated_as_the_target_running_as_the_safe() {
        let mut request = safe_tx(OVERWRITES, "0", 1);
        let mut typed: Value =
            serde_json::from_str(request["params"][1].as_str().unwrap()).unwrap();
        // transfer(0x…bdd0, 0)
        typed["message"]["data"] = json!(format!("0xa9059cbb{:064x}{:064x}", 0xbdd0, 0));
        request["params"][1] = json!(typed.to_string());
        let sim = run(&request);
        assert!(sim.skipped.is_none(), "{:?}", sim.skipped);
        assert_eq!(fact(&sim, "Outcome"), Some("succeeds"));
        let [row] = sim.storage.as_slice() else {
            panic!("{:?}", sim.storage)
        };
        assert_eq!(row.slot, hex(&[0u8; 32]));
        assert_eq!(row.after, format!("0x{:064x}", 0xbdd0));
        assert!(row.meaning.as_deref().unwrap().contains("implementation"));
        assert!(titles(&sim.risks).contains(&"The Safe's implementation changes"));
        let risk = sim
            .risks
            .iter()
            .find(|r| r.title == "The Safe's implementation changes")
            .unwrap();
        assert!(matches!(risk.basis, Basis::Simulated { .. }));
        assert!(titles(&sim.unsupported).contains(&"DELEGATECALL, emulated"));
    }

    #[test]
    fn a_chain_specific_precompile_makes_the_run_inconclusive() {
        let request = json!({ "method": "eth_sendTransaction", "params": [{
            "from": SIGNER, "to": CALLS_ARBSYS, "data": "0x12345678", "chainId": "0xa4b1"
        }] });
        let sim = run(&request);
        assert_eq!(
            fact(&sim, "Outcome"),
            Some("inconclusive: neither a success nor a failure")
        );
        assert_eq!(titles(&sim.risks), ["The simulation is inconclusive"]);
        assert!(
            sim.risks[0]
                .detail
                .contains("0x0000000000000000000000000000000000000064")
        );
        assert!(matches!(sim.risks[0].basis, Basis::Inconclusive { .. }));
        // No effects are shown, and nothing reads as a failure or a success.
        assert!(sim.observed.is_empty() && sim.movements.is_empty() && sim.heuristics.is_empty());
        let rules = sim
            .facts
            .iter()
            .find(|f| f.label == "Chain rules")
            .expect("chain rules fact");
        // Arbitrum: its own rules (ArbOS 61), checked by replay, what is not
        // modelled named; the precompile is named as Arbitrum's.
        assert_eq!(
            rules.msg.as_ref().map(|m| m.id),
            Some(crate::inspect::msg::MsgId::NetworkRulesReplayed),
            "{}",
            rules.value
        );
        assert!(
            rules.value.starts_with("Arbitrum One's own rules"),
            "{}",
            rules.value
        );
        assert!(
            rules.value.contains("ArbOS 61, on Ethereum's Osaka rules"),
            "{}",
            rules.value
        );
        assert!(rules.value.contains("35 sampled transactions"));
        assert!(rules.value.contains("the gas charged for L1 data"));
        assert!(matches!(rules.basis, Basis::Inference));
        assert!(
            sim.risks[0]
                .detail
                .contains("one of Arbitrum's precompiles"),
            "{}",
            sim.risks[0].detail
        );

        // The same call on Ethereum: an ordinary account, a success.
        let mainnet = json!({ "method": "eth_sendTransaction", "params": [{
            "from": SIGNER, "to": CALLS_ARBSYS, "data": "0x12345678", "chainId": "0x1"
        }] });
        let sim = run(&mainnet);
        assert_eq!(fact(&sim, "Outcome"), Some("succeeds"));
        assert!(fact(&sim, "Chain rules").is_none());
    }

    /// Chains phase 1: every run on a network other than Ethereum states the
    /// rules it ran under, typed. A network Elume's table lacks runs under
    /// Ethereum's current rules, said as that; a known one names its fork and
    /// what is not modelled; a built-in the table lists is named.
    #[test]
    fn every_network_states_the_rules_it_ran_under() {
        use crate::inspect::msg::MsgId;
        let send = |chain: &str, to: &str| {
            json!({ "method": "eth_sendTransaction", "params": [{
                "from": SIGNER, "to": to, "value": "0x0", "data": "0x", "chainId": chain
            }] })
        };
        let rules_of = |sim: &SimulationSection| {
            sim.facts
                .iter()
                .find(|f| f.label == "Chain rules")
                .cloned()
                .expect("chain rules fact")
        };
        // Chain 12345: not in the table.
        let sim = run(&send("0x3039", SWEPT_TO));
        assert_eq!(fact(&sim, "Outcome"), Some("succeeds"));
        let rules = rules_of(&sim);
        assert_eq!(
            rules.msg.as_ref().map(|m| m.id),
            Some(MsgId::NetworkRulesUnknown)
        );
        assert!(
            rules.value.contains("the rules of chain 12345"),
            "{}",
            rules.value
        );
        assert!(matches!(rules.basis, Basis::Inconclusive { .. }));
        let env = sim
            .unsupported
            .iter()
            .find(|f| f.title == "Fees, nonce and block")
            .unwrap();
        assert!(
            env.detail
                .contains("(Ethereum's; chain 12345's own may differ)")
        );

        // Base: its own rules (Denim), the L1 data fee not modelled; its
        // B20Factory, with no code at all, is named, never a success.
        let sim = run(&send("0x2105", CALLS_B20_FACTORY));
        let rules = rules_of(&sim);
        assert_eq!(rules.msg.as_ref().map(|m| m.id), Some(MsgId::NetworkRules));
        assert!(
            rules.value.starts_with("Base's own rules at this block"),
            "{}",
            rules.value
        );
        assert!(
            rules.value.contains("Denim, on Ethereum's Osaka rules"),
            "{}",
            rules.value
        );
        assert!(rules.value.contains("the L1 data fee"), "{}", rules.value);
        assert_eq!(
            fact(&sim, "Outcome"),
            Some("inconclusive: neither a success nor a failure")
        );
        let risk = &sim.risks[0];
        assert_eq!(
            risk.msg.as_ref().map(|m| m.id),
            Some(MsgId::RunStoppedInNamedBuiltin)
        );
        assert!(
            risk.detail
                .contains("0xB20f000000000000000000000000000000000000"),
            "{}",
            risk.detail
        );
        assert!(risk.detail.contains("one of Base's system precompiles"));
        let env = sim
            .unsupported
            .iter()
            .find(|f| f.title == "Fees, nonce and block")
            .unwrap();
        assert!(!env.detail.contains("Ethereum's;"), "{}", env.detail);
        // On Ethereum the same call reaches an empty account: a success.
        let sim = run(&send("0x1", CALLS_B20_FACTORY));
        assert_eq!(fact(&sim, "Outcome"), Some("succeeds"));
    }

    fn delegating(delegate: &str) -> Value {
        json!({ "method": "eth_sendTransaction", "params": [{
            "from": SIGNER, "to": SIGNER, "data": "0x", "chainId": "0x1",
            "authorizationList": [{ "address": delegate, "chainId": "0x1" }]
        }] })
    }

    /// EIP-7702: the delegation applied (assumed), then probed. A sweeper
    /// is caught by where the ETH it receives goes; a backdoor by obeying a
    /// stranger; code that refuses everything shows as refusing.
    #[test]
    fn a_delegation_is_judged_by_what_its_code_does() {
        let sweeper = run(&delegating(SWEEPER));
        assert!(
            sweeper
                .unsupported
                .iter()
                .any(|u| u.title == "Delegation assumed"),
            "{:?}",
            sweeper.unsupported
        );
        let swept = sweeper
            .risks
            .iter()
            .find(|r| r.title == "ETH sent to the account afterwards leaves it")
            .expect("the sweeper is caught");
        assert!(swept.detail.contains(&SWEPT_TO[2..]), "{}", swept.detail);
        // The request itself already moves the signer's ETH out.
        assert!(
            sweeper
                .heuristics
                .iter()
                .any(|h| h.title == "Assets leave your account and nothing comes back")
        );

        let backdoor = run(&delegating(BACKDOOR));
        assert!(
            backdoor
                .risks
                .iter()
                .any(|r| r.title == "Anyone can make the account send its assets"),
            "{:?}",
            backdoor.risks
        );
        assert!(
            fact(&backdoor, "ETH sent to the account afterwards")
                .is_some_and(|f| f.starts_with("stays"))
        );

        // Obeys only the address its code names: strangers are refused, the
        // controller is not.
        let gated = run(&delegating(GATED));
        let controlled = gated
            .risks
            .iter()
            .find(|r| r.title == "Another address can make the account send its assets")
            .expect("the controller is caught");
        assert!(
            controlled.detail.contains(&CONTROLLER[2..]),
            "{}",
            controlled.detail
        );
        assert!(
            !gated
                .risks
                .iter()
                .any(|r| r.title == "Anyone can make the account send its assets")
        );

        // Obeys only the owner the account's storage names (its slot 0:
        // 0x…1111 in this chain), found by asking owner().
        let owned = run(&delegating(OWNED));
        let by_owner = owned
            .risks
            .iter()
            .find(|r| r.title == "Another address can make the account send its assets")
            .expect("the owner is caught");
        assert!(
            by_owner.detail.contains("the account names as its owner"),
            "{}",
            by_owner.detail
        );

        let refuses = run(&delegating(REVERTS));
        assert!(
            fact(&refuses, "ETH sent to the account afterwards")
                .is_some_and(|f| f.starts_with("is refused"))
        );
        assert!(
            fact(&refuses, "Orders from another address").is_some_and(|f| f.starts_with("refused"))
        );
        assert!(
            refuses
                .risks
                .iter()
                .all(|r| !r.title.contains("leaves it") && !r.title.starts_with("Anyone"))
        );
    }

    /// A user operation that hands the account to someone else: a new
    /// validator module, a new implementation, each read from the run.
    #[test]
    fn a_user_operation_that_takes_over_the_account_says_so() {
        let request = json!({ "method": "eth_sendUserOperation", "params": [{
            "sender": TAKEN_OVER, "nonce": "0x0", "callData": "0x12345678",
            "callGasLimit": "0x10000", "verificationGasLimit": "0x10000", "preVerificationGas": "0x1",
            "maxFeePerGas": "0x1", "maxPriorityFeePerGas": "0x1", "signature": "0x"
        }, ENTRY_POINT] });
        let sim = run(&request);
        let risks = titles(&sim.risks);
        assert!(
            risks.contains(&"Installs a module that can act for the account"),
            "{risks:?}"
        );
        assert!(
            risks.contains(&"The account's implementation changes"),
            "{risks:?}"
        );
        let module = sim
            .risks
            .iter()
            .find(|r| r.title == "Installs a module that can act for the account")
            .unwrap();
        assert!(module.detail.contains(&MODULE[2..]) && module.detail.contains("a validator"));
    }

    /// An authorization to the zero address clears a delegation: no code is
    /// handed the account, and none is probed.
    #[test]
    fn a_delegation_to_the_zero_address_clears_it() {
        let zero = format!("0x{}", "0".repeat(40));
        let request = delegating(&zero);
        let sim = run(&request);
        assert!(
            sim.unsupported
                .iter()
                .any(|u| u.title == "Revocation assumed")
        );
        assert!(fact(&sim, "ETH sent to the account afterwards").is_none());
        let classified = crate::sign_request::classify(&request.to_string()).unwrap();
        let report = super::super::report::report(&classified, &[]);
        assert!(
            !report
                .risks
                .iter()
                .any(|r| r.title == "Delegates the account (EIP-7702)")
        );
        assert!(
            report
                .facts
                .iter()
                .any(|f| f.value.starts_with("clear the account's delegation"))
        );
    }

    #[test]
    fn without_a_sender_there_is_no_simulation() {
        let request = json!({ "method": "eth_sendTransaction", "params": [{ "to": FEE, "data": "0x12345678", "chainId": "0x1" }] });
        let sim = run(&request);
        assert_eq!(
            sim.skipped.as_deref(),
            Some("the transaction names no sender (from), and a simulation needs one")
        );
    }
}
