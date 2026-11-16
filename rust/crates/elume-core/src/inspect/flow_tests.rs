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
            contract: SourceCheck {
                address: address.into(),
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

mod simulation {
    use std::collections::BTreeMap;

    use super::*;
    use crate::clear_signing::value::{hex, keccak};

    const SIGNER: &str = "0x1111111111111111111111111111111111111111";
    const SPENDER: [u8; 20] = [0x44; 20];
    const DRAIN: [u8; 20] = [0x55; 20];
    const TOKEN_AT: &str = "0x7070707070707070707070707070707070707070";

    /// Any call: Approval(caller, SPENDER, max), then Transfer(caller, DRAIN, 7).
    fn drainer() -> Vec<u8> {
        // PUSH32 max; PUSH1 0; MSTORE
        let mut code = vec![0x7f];
        code.extend([0xff; 32]);
        code.extend([0x60, 0x00, 0x52]);
        // PUSH20 SPENDER; CALLER; PUSH32 Approval; PUSH1 32; PUSH1 0; LOG3
        code.push(0x73);
        code.extend(SPENDER);
        code.push(0x33);
        code.push(0x7f);
        code.extend(keccak(b"Approval(address,address,uint256)"));
        code.extend([0x60, 0x20, 0x60, 0x00, 0xa3]);
        // PUSH1 7; PUSH1 0; MSTORE; PUSH20 DRAIN; CALLER; PUSH32 Transfer; PUSH1 32; PUSH1 0; LOG3; STOP
        code.extend([0x60, 0x07, 0x60, 0x00, 0x52]);
        code.push(0x73);
        code.extend(DRAIN);
        code.push(0x33);
        code.push(0x7f);
        code.extend(keccak(b"Transfer(address,address,uint256)"));
        code.extend([0x60, 0x20, 0x60, 0x00, 0xa3, 0x00]);
        code
    }

    fn chain() -> BTreeMap<String, (String, String)> {
        // address → (balance, code)
        BTreeMap::from([
            (
                SIGNER.to_owned(),
                ("0xde0b6b3a7640000".to_owned(), "0x".to_owned()),
            ),
            (TOKEN_AT.to_owned(), ("0x0".to_owned(), hex(&drainer()))),
        ])
    }

    fn answer(method: &str, params: &Value) -> RpcResponse {
        let ok = |v: Value| RpcResponse::Result {
            json: v.to_string(),
        };
        let chain = chain();
        let account = |i: usize| {
            let a = params[i].as_str().unwrap_or_default().to_ascii_lowercase();
            chain
                .get(&a)
                .cloned()
                .unwrap_or(("0x0".into(), "0x".into()))
        };
        match method {
            "eth_getBlockByNumber" => ok(json!({
                "number": "0x100", "timestamp": "0x6b49d200", "gasLimit": "0x2aea540",
                "miner": hex(&[0u8; 20]), "mixHash": hex(&[0u8; 32]), "hash": hex(&[1u8; 32])
            })),
            "eth_getBalance" => ok(json!(account(0).0)),
            "eth_getTransactionCount" => ok(json!("0x0")),
            "eth_getCode" => ok(json!(account(0).1)),
            "eth_getStorageAt" => ok(json!(hex(&[0u8; 32]))),
            _ => RpcResponse::Error {
                code: 3,
                message: "execution reverted".into(),
            },
        }
    }

    fn run(request: &str) -> Report {
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(request.into()), &mut model);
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
                            let out = if r.operation.url.contains("/chains/") {
                                HttpResponse::Ok {
                                    status: 200,
                                    body: json!({ "chainId": 1, "rpc": [] }).to_string(),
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
                            r.resolve(answer(&r.operation.method, &params)).unwrap();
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

    #[test]
    fn a_simulation_shows_changes_allowances_and_what_it_cannot_promise() {
        let request = json!({ "method": "eth_sendTransaction", "params": [{
            "from": SIGNER, "to": TOKEN_AT, "data": "0x12345678", "chainId": "0x1"
        }] });
        let report = run(&request.to_string());
        let sim = report.simulation.expect("simulated");
        assert_eq!(sim.status, SectionStatus::Done);
        let fact = |label: &str| {
            sim.facts
                .iter()
                .find(|f| f.label == label)
                .map(|f| f.value.as_str())
        };
        assert_eq!(fact("Outcome (simulated)"), Some("succeeds"));
        assert!(
            fact("Simulated")
                .unwrap()
                .starts_with("in block 257 on the state of block 256")
        );
        // The signer first: 7 tokens out (no symbol or decimals: the code answers neither).
        let first = &sim.changes[0];
        assert!(first.signer);
        assert_eq!(first.change, "-7");
        assert!(sim.changes.iter().any(|r| r.account
            == crate::clear_signing::value::checksum(&DRAIN)
            && r.change == "+7"));
        let titles: Vec<&str> = sim.risks.iter().map(|r| r.title.as_str()).collect();
        assert!(titles.contains(&"Grants an allowance"), "{titles:?}");
        assert!(
            sim.risks
                .iter()
                .any(|r| r.detail.contains("an unlimited amount"))
        );
        assert!(titles.contains(&"Assets leave your account and nothing comes back"));
        let inferences: Vec<&str> = sim.inferences.iter().map(|r| r.title.as_str()).collect();
        assert!(inferences.contains(&"What a simulation cannot promise"));
        assert!(inferences.contains(&"Token movements are the tokens' own logs"));
    }

    #[test]
    fn without_a_sender_there_is_no_simulation() {
        let request = json!({ "method": "eth_sendTransaction", "params": [{ "to": TOKEN_AT, "data": "0x12345678", "chainId": "0x1" }] });
        let sim = run(&request.to_string()).simulation.expect("section");
        assert_eq!(
            sim.skipped.as_deref(),
            Some("the transaction names no sender (from), and a simulation needs one")
        );
    }

    #[test]
    fn messages_are_not_simulated() {
        let report = run(
            r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        );
        assert!(report.simulation.is_none());
    }
}
