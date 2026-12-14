//! The pipeline against a fake shell that answers from real recordings:
//! Sourcify, Blockscout and 4byte answers, `eth_getCode` / `eth_getStorageAt`
//! / `eth_call` from mainnet, and solc's real output for the sources.

use crux_core::{Command, macros::effect};
use serde_json::{Value, json};

use super::*;

const ROUTER: &str = "0x7a250d5630b4cf539739df2c5dacb4c659f2488d";
const FACTORY: &str = "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f";
const SWAP: &str = "0x38ed1739";
const TRANSFER: &str = "0xa9059cbb";
const ZERO_WORD: &str = "0x0000000000000000000000000000000000000000000000000000000000000000";

#[effect]
pub enum Effect {
    Http(HttpGet),
    Rpc(RpcCall),
    Compile(CompileRequest),
}

#[derive(Debug)]
enum Event {
    Step(Step),
    Done(Box<ContractCheck>),
}

/// One request the fake shell saw, for asserting order.
#[derive(Debug, Clone, PartialEq, Eq)]
enum Seen {
    Http(String),
    Rpc(RpcEndpoint, String, Value),
    Compile,
}

type Http = Box<dyn Fn(&str) -> HttpResponse>;
type Rpc = Box<dyn Fn(&RpcEndpoint, &str, &Value) -> RpcResponse>;
type Compile = Box<dyn Fn(usize) -> CompileResponse>;

struct Fake {
    http: Http,
    rpc: Rpc,
    /// By call number: the second compile of a contract is the edited one.
    compile: Compile,
}

fn ok(body: &str) -> HttpResponse {
    HttpResponse::Ok {
        status: 200,
        body: body.to_owned(),
    }
}

fn status(status: u16, body: &str) -> HttpResponse {
    HttpResponse::Ok {
        status,
        body: body.to_owned(),
    }
}

fn result(value: &str) -> RpcResponse {
    RpcResponse::Result {
        json: format!("\"{}\"", value.trim()),
    }
}

fn result_json(json: &str) -> RpcResponse {
    RpcResponse::Result { json: json.into() }
}

fn reverted() -> RpcResponse {
    RpcResponse::Error {
        code: 3,
        message: "execution reverted".into(),
    }
}

fn word(address: &str) -> String {
    format!("0x{}{}", "0".repeat(24), &address[2..])
}

fn router_code() -> RpcResponse {
    result(include_str!("fixtures/router_code.hex"))
}

fn router_output() -> CompileResponse {
    CompileResponse::Output {
        json: include_str!("fixtures/router_solc_output.json").to_owned(),
    }
}

fn proxies() -> Value {
    serde_json::from_str(include_str!("fixtures/proxies.json")).unwrap()
}

/// `getStorageAt`/`eth_call` answers for a contract that is no proxy.
fn nothing(method: &str) -> RpcResponse {
    if method == "eth_call" {
        reverted()
    } else {
        result(ZERO_WORD)
    }
}

impl Fake {
    /// Router on Sourcify; nothing anywhere else; 4byte as recorded.
    fn router() -> Self {
        Self {
            http: Box::new(|url| {
                if url.starts_with(channels::SOURCIFY_SERVER) && url.contains(ROUTER) {
                    ok(include_str!("fixtures/sourcify_router.json"))
                } else if url.starts_with(channels::FOUR_BYTE) {
                    ok(include_str!("fixtures/four_byte.json"))
                } else if url.starts_with(channels::SOURCIFY_SERVER) {
                    status(404, include_str!("fixtures/sourcify_404.json"))
                } else {
                    status(404, r#"{"message":"Not found"}"#)
                }
            }),
            rpc: Box::new(|_, method, _| {
                if method == "eth_getCode" {
                    router_code()
                } else {
                    nothing(method)
                }
            }),
            compile: Box::new(|_| router_output()),
        }
    }

    fn run(
        &self,
        settings: &Settings,
        chain_id: u64,
        address: &str,
        selector: Option<&str>,
    ) -> (ContractCheck, Vec<Step>, Vec<Seen>) {
        let (settings, address, selector) = (
            settings.clone(),
            address.to_owned(),
            selector.map(str::to_owned),
        );
        let mut cmd: Command<Effect, Event> = Command::new(|ctx| async move {
            let result = check(&ctx, &settings, chain_id, address, selector, Event::Step).await;
            ctx.send_event(Event::Done(Box::new(result)));
        });
        let (mut seen, mut events, mut compiles) = (Vec::new(), Vec::new(), 0);
        loop {
            events.extend(cmd.events());
            let effects: Vec<Effect> = cmd.effects().collect();
            if effects.is_empty() {
                break;
            }
            for effect in effects {
                match effect {
                    Effect::Http(mut r) => {
                        seen.push(Seen::Http(r.operation.url.clone()));
                        let out = (self.http)(&r.operation.url);
                        r.resolve(out).unwrap();
                    }
                    Effect::Rpc(mut r) => {
                        let params: Value = serde_json::from_str(&r.operation.params).unwrap();
                        seen.push(Seen::Rpc(
                            r.operation.endpoint.clone(),
                            r.operation.method.clone(),
                            params.clone(),
                        ));
                        let out = (self.rpc)(&r.operation.endpoint, &r.operation.method, &params);
                        r.resolve(out).unwrap();
                    }
                    Effect::Compile(mut r) => {
                        seen.push(Seen::Compile);
                        let input: Value = serde_json::from_str(&r.operation.input).unwrap();
                        assert!(input["settings"]["outputSelection"].is_object());
                        let out = (self.compile)(compiles);
                        compiles += 1;
                        r.resolve(out).unwrap();
                    }
                }
            }
        }
        events.extend(cmd.events());
        let mut steps = Vec::new();
        let mut done = None;
        for event in events {
            match event {
                Event::Step(step) => steps.push(step),
                Event::Done(result) => done = Some(*result),
            }
        }
        (done.expect("the check finishes"), steps, seen)
    }
}

fn mainnet() -> Settings {
    Settings {
        private_rpc: false,
        ..Settings::default()
    }
}

fn address_of(params: &Value) -> String {
    match &params[0] {
        Value::String(a) => a.to_lowercase(),
        call => call["to"].as_str().unwrap().to_lowercase(),
    }
}

#[test]
fn sourcify_sources_reproduced_locally_give_the_abi() {
    let (result, steps, seen) = Fake::router().run(&mainnet(), 1, ROUTER, Some(SWAP));
    let c = &result.contract;

    assert!(matches!(
        c.code,
        CodeView::Contract {
            bytes: 21_943,
            rpc: RpcUsed::Public { .. }
        }
    ));
    assert_eq!(
        c.channels,
        vec![
            ChannelAttempt {
                channel: SourceChannel::Sourcify,
                outcome: ChannelOutcome::Verified {
                    claim: "match".into()
                }
            },
            ChannelAttempt {
                channel: SourceChannel::Blockscout,
                outcome: ChannelOutcome::NotAsked
            },
        ]
    );
    let CompileView::Reproduced {
        matched,
        immutables,
        metadata_sections,
        ..
    } = &c.compile
    else {
        panic!("{:?}", c.compile)
    };
    assert_eq!(
        (*matched, *immutables, *metadata_sections),
        (Match::Partial, 54, 1)
    );
    assert_eq!(c.abi.origin, AbiOrigin::LocalCompile);
    assert_eq!(result.proxy, ProxyView::NoDelegation);
    assert_eq!(result.proxy_claim, ProxyClaimView::None);
    assert!(result.implementation.is_none());
    assert_eq!(
        result.function,
        FunctionView::FromAbi {
            signature: "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)".into(),
            in_implementation: false
        }
    );
    // The directory, the latest block (the reads' pin), getCode, Sourcify,
    // one compile: no proxy reads for code that cannot delegate.
    assert_eq!(seen.len(), 5, "{seen:?}");
    assert!(matches!(&seen[0], Seen::Http(url) if url == &rpcs::directory_url(1)));
    assert!(matches!(&seen[1], Seen::Rpc(_, m, _) if m == "eth_getBlockByNumber"));
    assert_eq!(seen[4], Seen::Compile);
    assert_eq!(steps[0], Step::ReadingCode);
    assert!(steps.contains(&Step::ResolvingProxy));
}

#[test]
fn trusting_the_channel_compiles_nothing() {
    let settings = Settings {
        compile: CompileMode::TrustChannel,
        ..mainnet()
    };
    let (result, _, seen) = Fake::router().run(&settings, 1, ROUTER, Some(SWAP));
    assert!(
        matches!(&result.contract.compile, CompileView::NotAttempted { reason } if reason.text().contains("trust the channel"))
    );
    assert_eq!(result.contract.abi.origin, AbiOrigin::ChannelClaim);
    assert!(matches!(result.function, FunctionView::FromAbi { .. }));
    assert!(!seen.contains(&Seen::Compile));
}

#[test]
fn a_mismatch_keeps_only_the_channels_claim() {
    let mut fake = Fake::router();
    fake.compile = Box::new(|_| CompileResponse::Output {
        json: include_str!("fixtures/router_solc_output.json").replacen(
            "\"object\":\"6080",
            "\"object\":\"6081",
            1,
        ),
    });
    let (result, ..) = fake.run(&mainnet(), 1, ROUTER, Some(SWAP));
    assert!(
        matches!(&result.contract.compile, CompileView::NotReproduced { reason, .. } if reason.text().contains("differs"))
    );
    assert_eq!(result.contract.abi.origin, AbiOrigin::ChannelClaim);
}

#[test]
fn a_compiler_that_cannot_run_fails_the_compile() {
    let mut fake = Fake::router();
    fake.compile = Box::new(|_| CompileResponse::Unavailable {
        reason: "hash mismatch".into(),
    });
    let (result, ..) = fake.run(&mainnet(), 1, ROUTER, Some(SWAP));
    assert!(
        matches!(&result.contract.compile, CompileView::Failed { reason } if reason.text().contains("hash mismatch"))
    );
    assert_eq!(result.contract.abi.origin, AbiOrigin::ChannelClaim);
}

#[test]
fn a_factory_is_reproduced_with_its_embedded_metadata() {
    let mut fake = Fake::router();
    fake.http = Box::new(|url| {
        if url.starts_with(channels::SOURCIFY_SERVER) {
            ok(include_str!("fixtures/sourcify_factory.json"))
        } else {
            status(500, "")
        }
    });
    fake.rpc = Box::new(|_, method, _| {
        if method == "eth_getCode" {
            result(include_str!("fixtures/factory_code.hex"))
        } else {
            nothing(method)
        }
    });
    fake.compile = Box::new(|call| CompileResponse::Output {
        json: if call == 0 {
            include_str!("fixtures/factory_solc_output.json")
        } else {
            include_str!("fixtures/factory_solc_output_edited.json")
        }
        .to_owned(),
    });
    let (result, _, seen) = fake.run(&mainnet(), 1, FACTORY, Some("0xc9c65396"));
    let CompileView::Reproduced {
        matched,
        metadata_sections,
        ..
    } = &result.contract.compile
    else {
        panic!("{:?}", result.contract.compile)
    };
    assert_eq!((*matched, *metadata_sections), (Match::Partial, 2));
    assert_eq!(
        seen.iter().filter(|s| **s == Seen::Compile).count(),
        2,
        "the edited compile ran"
    );
    assert_eq!(
        result.function,
        FunctionView::FromAbi {
            signature: "createPair(address,address)".into(),
            in_implementation: false
        }
    );
}

#[test]
fn falls_through_to_blockscout_when_sourcify_has_nothing() {
    let mut fake = Fake::router();
    fake.http = Box::new(|url| {
        if url.starts_with(channels::SOURCIFY_SERVER) {
            status(404, include_str!("fixtures/sourcify_404.json"))
        } else if url.contains("blockscout") {
            ok(include_str!("fixtures/blockscout_router.json"))
        } else {
            status(500, "")
        }
    });
    fake.compile = Box::new(|_| CompileResponse::Output {
        json: include_str!("fixtures/router_solc_output.json").replace(
            "\"UniswapV2Router02.sol\"",
            "\"contracts/UniswapV2Router02.sol\"",
        ),
    });
    let (result, ..) = fake.run(&mainnet(), 1, ROUTER, Some(SWAP));
    let c = &result.contract;
    assert_eq!(c.channels[0].outcome, ChannelOutcome::NotVerified);
    assert_eq!(
        c.channels[1].outcome,
        ChannelOutcome::Verified {
            claim: "full match".into()
        }
    );
    assert_eq!(
        c.source.as_ref().unwrap().contract,
        "contracts/UniswapV2Router02.sol:UniswapV2Router02"
    );
    assert!(matches!(c.compile, CompileView::Reproduced { .. }));
}

#[test]
fn unknown_is_not_unverified_and_4byte_names_the_function() {
    let mut fake = Fake::router();
    fake.http = Box::new(|url| {
        if url.starts_with(channels::FOUR_BYTE) {
            ok(include_str!("fixtures/four_byte.json"))
        } else {
            HttpResponse::Failed {
                reason: "offline".into(),
            }
        }
    });
    // BNB Chain: no Blockscout instance known, no public RPC built in: the user's.
    let settings = Settings {
        user_rpcs: vec![(56, "https://bsc.example/rpc".into())],
        ..mainnet()
    };
    let (result, ..) = fake.run(&settings, 56, ROUTER, Some(SWAP));
    let c = &result.contract;
    assert!(matches!(
        &c.code,
        CodeView::Contract {
            rpc: RpcUsed::User { .. },
            ..
        }
    ));
    assert!(matches!(
        &c.channels[0].outcome,
        ChannelOutcome::Unknown { reason } if reason.text() == "offline"
    ));
    assert_eq!(c.channels[1].outcome, ChannelOutcome::NoInstance);
    assert_eq!(c.abi.origin, AbiOrigin::None);
    assert!(
        matches!(&result.function, FunctionView::FromDatabase { abi_lacks_it: false, candidates } if candidates.len() == 1)
    );
}

#[test]
fn a_selector_missing_from_the_abi_goes_to_4byte() {
    let (result, ..) = Fake::router().run(&mainnet(), 1, ROUTER, Some(TRANSFER));
    assert!(matches!(
        &result.function,
        FunctionView::FromDatabase { abi_lacks_it: true, candidates } if candidates[0].signature == "transfer(address,uint256)"
    ));
}

#[test]
fn no_code_stops_before_any_lookup() {
    let mut fake = Fake::router();
    fake.rpc = Box::new(|_, _, _| result("0x"));
    let (result, _, seen) = fake.run(&mainnet(), 1, ROUTER, Some(SWAP));
    assert!(matches!(result.contract.code, CodeView::NoCode { .. }));
    assert!(result.contract.channels.is_empty());
    assert_eq!(result.proxy, ProxyView::NotChecked);
    assert_eq!(result.function, FunctionView::NoSelector);
    assert_eq!(
        seen.len(),
        3,
        "the directory, the latest block (the reads' pin), then getCode: {seen:?}"
    );
}

#[test]
fn an_eip7702_account_is_checked_through_its_delegate() {
    let eoa = "0x1111111111111111111111111111111111111111";
    let mut fake = Fake::router();
    fake.rpc = Box::new(|_, method, params| match method {
        "eth_getCode" if address_of(params) == "0x1111111111111111111111111111111111111111" => {
            result(&format!("0xef0100{}", &ROUTER[2..]))
        }
        "eth_getCode" => router_code(),
        other => nothing(other),
    });
    let (result, _, seen) = fake.run(&mainnet(), 1, eoa, Some(SWAP));
    assert!(
        matches!(&result.contract.code, CodeView::Delegated { delegate, bytes: 21_943, .. } if delegate == ROUTER)
    );
    assert_eq!(
        result.contract.address, ROUTER,
        "sources are the delegate's"
    );
    assert!(matches!(
        result.contract.compile,
        CompileView::Reproduced { .. }
    ));
    assert!(seen.iter().any(|s| matches!(s, Seen::Http(url) if url.starts_with(channels::SOURCIFY_SERVER) && url.contains(ROUTER))));
}

#[test]
fn rpcs_are_tried_user_then_private_then_public() {
    let mut fake = Fake::router();
    fake.rpc = Box::new(|endpoint, method, _| match endpoint {
        RpcEndpoint::User { .. } => RpcResponse::Failed {
            reason: "timeout".into(),
        },
        RpcEndpoint::Private => RpcResponse::Failed {
            reason: "not configured for this chain".into(),
        },
        RpcEndpoint::Public { .. } if method == "eth_getCode" => router_code(),
        RpcEndpoint::Public { .. } => nothing(method),
    });
    let settings = Settings {
        user_rpcs: vec![(1, "https://my.node/rpc".into())],
        private_rpc: true,
        at: StateAt::Latest,
        compile: CompileMode::Browser,
        inspection: 0,
    };
    let (result, _, seen) = fake.run(&settings, 1, ROUTER, None);
    let order: Vec<&RpcEndpoint> = seen
        .iter()
        .filter_map(|s| {
            if let Seen::Rpc(e, ..) = s {
                Some(e)
            } else {
                None
            }
        })
        .collect();
    assert!(matches!(
        order[..3],
        [
            RpcEndpoint::User { .. },
            RpcEndpoint::Private,
            RpcEndpoint::Public { .. }
        ]
    ));
    assert!(matches!(
        result.contract.code,
        CodeView::Contract {
            rpc: RpcUsed::Public { .. },
            ..
        }
    ));

    fake.rpc = Box::new(|_, _, _| RpcResponse::Error {
        code: -32000,
        message: "boom".into(),
    });
    let (result, ..) = fake.run(&settings, 1, ROUTER, Some(SWAP));
    let CodeView::Unreadable { attempts } = &result.contract.code else {
        panic!()
    };
    assert_eq!(attempts.len(), 3);
    assert!(attempts[0].text().starts_with("your RPC (my.node)"));
    assert!(
        matches!(&result.contract.compile, CompileView::NotAttempted { reason } if reason.text().contains("could not be read"))
    );
    assert!(matches!(result.proxy, ProxyView::Unreadable { .. }));
}

/// A method Elume's relay does not carry is refused, not a relay that is
/// down: its next call (one it carries) still goes to it first; only a
/// failure to answer sends the rest of the inspection to the public RPCs.
#[test]
fn a_method_the_relay_refuses_does_not_mark_it_down() {
    let fake = || {
        let mut fake = Fake::router();
        fake.rpc = Box::new(|endpoint, method, _| match (endpoint, method) {
            (RpcEndpoint::Private, "eth_getCode") => RpcResponse::Failed {
                reason: "method not allowed".into(),
            },
            (_, "eth_getCode") => router_code(),
            (_, other) => nothing(other),
        });
        fake
    };
    let first_asked = |seen: &[Seen]| {
        seen.iter().find_map(|s| match s {
            Seen::Rpc(e, ..) => Some(e.clone()),
            _ => None,
        })
    };
    let relay = Settings {
        inspection: super::rpcs::inspection_started(),
        ..Settings::default()
    };
    let (_, _, seen) = fake().run(&relay, 1, ROUTER, None);
    assert!(matches!(first_asked(&seen), Some(RpcEndpoint::Private)));
    // The next check of the same inspection asks the relay first again.
    let (_, _, seen) = fake().run(&relay, 1, ROUTER, None);
    assert!(
        matches!(first_asked(&seen), Some(RpcEndpoint::Private)),
        "a refused method is not a relay that is down"
    );
    // A relay that does not answer is asked last for the rest of the inspection.
    let mut down = Fake::router();
    down.rpc = Box::new(|endpoint, method, _| match (endpoint, method) {
        (RpcEndpoint::Private, _) => RpcResponse::Failed {
            reason: "no answer in time".into(),
        },
        (_, "eth_getCode") => router_code(),
        (_, other) => nothing(other),
    });
    down.run(&relay, 1, ROUTER, None);
    let (_, _, seen) = fake().run(&relay, 1, ROUTER, None);
    assert!(matches!(
        first_asked(&seen),
        Some(RpcEndpoint::Public { .. })
    ));
}

/// Review 5, 4: two inspections overlapping in one instance (the server
/// runs every core in one) each keep their own latest block: one started
/// later never re-pins the earlier one's reads, nor shares its relay state.
#[test]
fn overlapping_inspections_keep_their_own_head() {
    let header = |n: u64, b: &str| {
        format!(
            r#"{{"number":"0x{n:x}","hash":"0x{}","timestamp":"0x1"}}"#,
            b.repeat(32)
        )
    };
    let fake_at = |h: String| {
        let mut fake = Fake::router();
        fake.rpc = Box::new(move |_, method, params| match method {
            "eth_getBlockByNumber" if params[0] == "latest" => result_json(&h),
            "eth_getCode" => router_code(),
            other => nothing(other),
        });
        fake
    };
    let a = Settings {
        inspection: super::rpcs::inspection_started(),
        ..mainnet()
    };
    let (first, ..) = fake_at(header(0x10, "aa")).run(&a, 1, ROUTER, None);
    // B starts (a later core), its head another block.
    let b = Settings {
        inspection: super::rpcs::inspection_started(),
        ..mainnet()
    };
    let (other, ..) = fake_at(header(0x20, "bb")).run(&b, 1, ROUTER, None);
    // A's next check, after B started: still A's block, without asking.
    let (again, _, seen) = fake_at(header(0x30, "cc")).run(&a, 1, ROUTER, None);
    let block = |r: &ReadAtView| match r {
        ReadAtView::Head(at) => Some(at.number),
        _ => None,
    };
    assert_eq!(block(&first.read_at), Some(0x10));
    assert_eq!(block(&other.read_at), Some(0x20));
    assert_eq!(block(&again.read_at), Some(0x10), "A's own head");
    assert!(!seen.iter().any(
        |s| matches!(s, Seen::Rpc(_, m, p) if m == "eth_getBlockByNumber" && p[0] == "latest")
    ));
}

/// With no position asked for, a check reads at the inspection's one latest
/// block (the simulation's), by hash: every read pinned to it, the code read
/// lowercase as the simulation asks, so the two are one read.
#[test]
fn a_check_with_no_position_pins_to_the_latest_block() {
    let hash = format!("0x{}", "5e".repeat(32));
    let header = format!(r#"{{"number":"0x10","hash":"{hash}","timestamp":"0x1"}}"#);
    let mut fake = Fake::router();
    fake.rpc = Box::new(move |_, method, params| match method {
        "eth_getBlockByNumber" if params[0] == "latest" => result_json(&header),
        "eth_getCode" => router_code(),
        other => nothing(other),
    });
    let settings = Settings {
        inspection: super::rpcs::inspection_started(),
        ..mainnet()
    };
    let mixed = ROUTER.to_ascii_uppercase().replacen("0X", "0x", 1);
    let (result, _, seen) = fake.run(&settings, 1, &mixed, None);
    assert!(
        matches!(&result.read_at, ReadAtView::Head(at) if at.number == 16 && at.hash == hash),
        "{:?}",
        result.read_at
    );
    let code_reads: Vec<&Value> = seen
        .iter()
        .filter_map(|s| match s {
            Seen::Rpc(_, m, p) if m == "eth_getCode" => Some(p),
            _ => None,
        })
        .collect();
    assert!(!code_reads.is_empty());
    for p in code_reads {
        assert_eq!(p[1], serde_json::json!({ "blockHash": hash }));
        assert_eq!(
            p[0].as_str().unwrap(),
            p[0].as_str().unwrap().to_ascii_lowercase()
        );
    }
    // The latest block is asked once, however many readers.
    let heads = seen
        .iter()
        .filter(
            |s| matches!(s, Seen::Rpc(_, m, p) if m == "eth_getBlockByNumber" && p[0] == "latest"),
        )
        .count();
    assert_eq!(heads, 1);
}

#[test]
fn an_unknown_chain_without_rpc_says_so() {
    let (result, ..) = Fake::router().run(&mainnet(), 999_999, ROUTER, None);
    let CodeView::Unreadable { attempts } = &result.contract.code else {
        panic!()
    };
    let texts: Vec<String> = attempts
        .iter()
        .map(crate::inspect::msg::Msg::text)
        .collect();
    assert_eq!(texts, ["no RPC is known for chain 999999: add one"]);
}

#[test]
fn vyper_is_not_compiled_and_its_abi_is_a_claim() {
    let mut fake = Fake::router();
    fake.http = Box::new(|url| {
        if url.contains("blockscout") {
            ok(
                r##"{"is_verified":true,"is_fully_verified":true,"language":"vyper","compiler_version":"v0.3.7","name":"Token","file_path":"Token.vy","source_code":"# @version 0.3.7","abi":[{"type":"function","name":"transfer","inputs":[{"type":"address"},{"type":"uint256"}]}]}"##,
            )
        } else {
            status(404, r#"{"message":"Not found"}"#)
        }
    });
    let (result, _, seen) = fake.run(&mainnet(), 1, ROUTER, Some(TRANSFER));
    assert!(
        matches!(&result.contract.compile, CompileView::NotAttempted { reason } if reason.text().contains("Only Solidity"))
    );
    assert_eq!(result.contract.abi.origin, AbiOrigin::ChannelClaim);
    assert_eq!(result.contract.abi.channel, Some(SourceChannel::Blockscout));
    assert!(
        matches!(&result.function, FunctionView::FromAbi { signature, .. } if signature == "transfer(address,uint256)")
    );
    assert!(!seen.contains(&Seen::Compile));
}

// ---------------------------------------------------------------------------
// Proxies
// ---------------------------------------------------------------------------

/// A proxy with real recorded code, running the router as its
/// implementation; `reads` answers the storage slots and calls.
fn proxy_fake(code: String, reads: impl Fn(&str, &Value) -> Option<RpcResponse> + 'static) -> Fake {
    let mut fake = Fake::router();
    fake.rpc = Box::new(move |_, method, params| {
        if let Some(answer) = reads(method, params) {
            return answer;
        }
        match method {
            "eth_getCode" if address_of(params) == ROUTER => router_code(),
            "eth_getCode" => result(&code),
            other => nothing(other),
        }
    });
    fake
}

fn slot_is(params: &Value, slot: &str) -> bool {
    params[1].as_str() == Some(slot)
}

#[test]
fn a_zeppelinos_proxy_usdc_runs_its_implementation() {
    let usdc = proxies()["usdc"].clone();
    let address = usdc["address"].as_str().unwrap().to_owned();
    let fake = proxy_fake(
        usdc["code"].as_str().unwrap().to_owned(),
        move |method, params| {
            (method == "eth_getStorageAt" && slot_is(params, proxy::ZEPPELINOS))
                .then(|| result(&word(ROUTER)))
        },
    );
    let (result, steps, _) = fake.run(&mainnet(), 1, &address, Some(SWAP));
    let ProxyView::Proxy {
        kind,
        implementation,
        upgradeable,
        evidence,
    } = &result.proxy
    else {
        panic!("{:?}", result.proxy)
    };
    assert_eq!(
        (kind, implementation.as_str(), *upgradeable),
        (&ProxyKind::ZeppelinOs, ROUTER, true)
    );
    assert!(
        evidence
            .text()
            .contains("org.zeppelinos.proxy.implementation")
    );
    // The proxy itself has no sources here; the implementation does, and is reproduced.
    assert_eq!(
        result.contract.channels[0].outcome,
        ChannelOutcome::NotVerified
    );
    let implementation = result.implementation.as_ref().unwrap();
    assert_eq!(implementation.address, ROUTER);
    assert!(matches!(
        implementation.compile,
        CompileView::Reproduced { .. }
    ));
    assert_eq!(
        result.function,
        FunctionView::FromAbi {
            signature: "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)".into(),
            in_implementation: true
        }
    );
    assert!(steps.contains(&Step::ReadingImplementation));
}

#[test]
fn an_eip1967_proxy_aave_pool() {
    let pool = proxies()["aave_pool"].clone();
    let address = pool["address"].as_str().unwrap().to_owned();
    let fake = proxy_fake(
        pool["code"].as_str().unwrap().to_owned(),
        |method, params| {
            (method == "eth_getStorageAt" && slot_is(params, proxy::EIP1967_IMPLEMENTATION))
                .then(|| result(&word(ROUTER)))
        },
    );
    let (result, ..) = fake.run(&mainnet(), 1, &address, Some(SWAP));
    assert!(matches!(
        &result.proxy,
        ProxyView::Proxy {
            kind: ProxyKind::Eip1967,
            ..
        }
    ));
}

#[test]
fn a_diamond_names_the_facet_for_this_selector() {
    let diamond = proxies()["lifi_diamond"].clone();
    let address = diamond["address"].as_str().unwrap().to_owned();
    let fake = proxy_fake(
        diamond["code"].as_str().unwrap().to_owned(),
        |method, params| {
            let data = params[0]["data"].as_str().unwrap_or_default();
            (method == "eth_call"
                && data.starts_with(&format!("{}{}", proxy::FACET_ADDRESS, &SWAP[2..])))
            .then(|| result(&word(ROUTER)))
        },
    );
    let (result, _, seen) = fake.run(&mainnet(), 1, &address, Some(SWAP));
    let ProxyView::Proxy { kind, evidence, .. } = &result.proxy else {
        panic!("{:?}", result.proxy)
    };
    assert_eq!(kind, &ProxyKind::Eip2535Diamond);
    assert!(evidence.text().contains("facetAddress(0x38ed1739)"));
    assert!(matches!(
        &result.function,
        FunctionView::FromAbi {
            in_implementation: true,
            ..
        }
    ));
    // The facet lookup asked about exactly this selector.
    assert!(
        seen.iter()
            .any(|s| matches!(s, Seen::Rpc(_, m, p) if m == "eth_call"
        && p[0]["data"] == format!("{}{}{}", proxy::FACET_ADDRESS, &SWAP[2..], "0".repeat(56))))
    );
}

/// P1.7 Compound's Unitroller (Venus's too): its implementation is what
/// its own comptrollerImplementation() answers, a proxy kind of its own.
#[test]
fn a_unitroller_names_its_comptroller() {
    let fake = proxy_fake("0x6000f4".into(), |method, params| {
        (method == "eth_call" && params[0]["data"] == proxy::COMPTROLLER_IMPLEMENTATION)
            .then(|| result(&word(ROUTER)))
    });
    let (result, ..) = fake.run(
        &mainnet(),
        1,
        "0xfd36e2c2a6789db23113685031d7f16329158384",
        Some(SWAP),
    );
    let ProxyView::Proxy { kind, evidence, .. } = &result.proxy else {
        panic!("{:?}", result.proxy)
    };
    assert_eq!(kind, &ProxyKind::CompoundUnitroller);
    assert!(evidence.text().contains("comptrollerImplementation()"));
}

#[test]
fn a_beacon_proxy_asks_the_beacon() {
    let beacon = "0xbeac0000000000000000000000000000000000be";
    // Any code with a DELEGATECALL.
    let fake = proxy_fake("0x6000f4".into(), move |method, params| match method {
        "eth_getStorageAt" if slot_is(params, proxy::EIP1967_BEACON) => Some(result(&word(beacon))),
        "eth_call"
            if address_of(params) == beacon && params[0]["data"] == proxy::IMPLEMENTATION =>
        {
            Some(result(&word(ROUTER)))
        }
        _ => None,
    });
    let (result, ..) = fake.run(
        &mainnet(),
        1,
        "0x2222222222222222222222222222222222222222",
        Some(SWAP),
    );
    let ProxyView::Proxy {
        kind,
        implementation,
        ..
    } = &result.proxy
    else {
        panic!("{:?}", result.proxy)
    };
    assert_eq!(
        kind,
        &ProxyKind::Eip1967Beacon {
            beacon: beacon.into()
        }
    );
    assert_eq!(implementation, ROUTER);
}

#[test]
fn a_minimal_proxy_needs_no_reads() {
    let code = format!(
        "0x363d3d373d3d3d363d73{}5af43d82803e903d91602b57fd5bf3",
        &ROUTER[2..]
    );
    let fake = proxy_fake(code, |_, _| None);
    let (result, _, seen) = fake.run(
        &mainnet(),
        1,
        "0x2222222222222222222222222222222222222222",
        Some(SWAP),
    );
    assert!(matches!(
        &result.proxy,
        ProxyView::Proxy {
            kind: ProxyKind::Eip1167,
            upgradeable: false,
            ..
        }
    ));
    assert!(
        !seen
            .iter()
            .any(|s| matches!(s, Seen::Rpc(_, m, _) if m == "eth_getStorageAt"))
    );
}

#[test]
fn delegating_code_without_a_standard_layout_is_unrecognized() {
    let fake = proxy_fake("0x6000f4".into(), |_, _| None);
    let (result, ..) = fake.run(
        &mainnet(),
        1,
        "0x2222222222222222222222222222222222222222",
        Some(SWAP),
    );
    assert_eq!(result.proxy, ProxyView::Unrecognized);
    assert!(result.implementation.is_none());
}

#[test]
fn the_channels_proxy_claim_is_compared_with_what_elume_read() {
    let usdc = proxies()["usdc"].clone();
    let address = usdc["address"].as_str().unwrap().to_owned();
    for (claimed, agrees) in [
        (ROUTER, true),
        ("0x9999999999999999999999999999999999999999", false),
    ] {
        let mut sourcify: Value =
            serde_json::from_str(include_str!("fixtures/sourcify_router.json")).unwrap();
        sourcify["proxyResolution"] = json!({
            "isProxy": true,
            "proxyType": "ZeppelinOSProxy",
            "implementations": [{ "address": claimed }]
        });
        let body = sourcify.to_string();
        let mut fake = proxy_fake(
            usdc["code"].as_str().unwrap().to_owned(),
            |method, params| {
                (method == "eth_getStorageAt" && slot_is(params, proxy::ZEPPELINOS))
                    .then(|| result(&word(ROUTER)))
            },
        );
        let addr = address.clone();
        fake.http = Box::new(move |url| {
            if url.starts_with(channels::SOURCIFY_SERVER) && url.contains(&addr) {
                ok(&body)
            } else if url.starts_with(channels::SOURCIFY_SERVER) {
                ok(include_str!("fixtures/sourcify_router.json"))
            } else {
                status(404, "")
            }
        });
        let settings = Settings {
            compile: CompileMode::TrustChannel,
            ..mainnet()
        };
        let (result, ..) = fake.run(&settings, 1, &address, Some(SWAP));
        if agrees {
            assert!(matches!(
                result.proxy_claim,
                ProxyClaimView::Agrees {
                    channel: SourceChannel::Sourcify,
                    ..
                }
            ));
        } else {
            assert!(
                matches!(&result.proxy_claim, ProxyClaimView::Differs { implementations, .. } if implementations[0] == claimed)
            );
        }
    }
}

// ---------------------------------------------------------------------------
// Public RPCs from the chain directory
// ---------------------------------------------------------------------------

#[test]
fn public_rpcs_come_from_the_chain_directory_and_the_one_that_answers_is_kept() {
    let mut fake = Fake::router();
    fake.http = Box::new(|url| {
        if url == rpcs::directory_url(56) {
            ok(
                r#"{"chainId":56,"rpc":["https://no-cors.example","https://bsc.example","https://third.example"],"rpcTracking":{}}"#,
            )
        } else if url.starts_with(channels::SOURCIFY_SERVER) && url.contains(ROUTER) {
            ok(include_str!("fixtures/sourcify_router.json"))
        } else {
            status(404, r#"{"message":"Not found"}"#)
        }
    });
    // Like a browser: the first public RPC refuses (no CORS), the second answers.
    fake.rpc = Box::new(|endpoint, method, _| match endpoint {
        RpcEndpoint::Public { url } if url == "https://bsc.example" => {
            if method == "eth_getCode" {
                router_code()
            } else {
                nothing(method)
            }
        }
        RpcEndpoint::Public { .. } => RpcResponse::Failed {
            reason: "Failed to fetch".into(),
        },
        _ => RpcResponse::Failed {
            reason: "not configured for this chain".into(),
        },
    });
    // A proxy, so that there are many reads after the first.
    let usdc = proxies()["usdc"]["code"].as_str().unwrap().to_owned();
    fake.rpc = {
        let inner = fake.rpc;
        Box::new(move |endpoint, method, params| {
            if method == "eth_getCode"
                && address_of(params) != ROUTER
                && let RpcEndpoint::Public { url } = endpoint
                && url == "https://bsc.example"
            {
                return result(&usdc);
            }
            inner(endpoint, method, params)
        })
    };
    let (result, _, seen) = fake.run(
        &Settings::default(),
        56,
        "0x2222222222222222222222222222222222222222",
        Some(SWAP),
    );
    assert!(
        matches!(&result.contract.code, CodeView::Contract { rpc: RpcUsed::Public { url }, .. } if url == "https://bsc.example")
    );
    let tried = |url: &str| {
        seen.iter()
            .filter(|s| matches!(s, Seen::Rpc(RpcEndpoint::Public { url: u }, ..) if u == url))
            .count()
    };
    // The refusing RPC was tried once, for the first read only; every later
    // read (the proxy's slots and getters) went straight to the one that answered.
    assert_eq!(tried("https://no-cors.example"), 1, "{seen:?}");
    assert!(tried("https://bsc.example") > 5);
    assert_eq!(tried("https://third.example"), 0);
}

#[test]
fn without_the_directory_the_built_in_rpcs_remain() {
    let mut fake = Fake::router();
    fake.http = Box::new(|url| {
        if url.starts_with(rpcs::CHAIN_DIRECTORY) {
            HttpResponse::Failed {
                reason: "offline".into(),
            }
        } else if url.starts_with(channels::SOURCIFY_SERVER) && url.contains(ROUTER) {
            ok(include_str!("fixtures/sourcify_router.json"))
        } else {
            status(404, "")
        }
    });
    let (result, ..) = fake.run(&mainnet(), 1, ROUTER, None);
    assert!(
        matches!(&result.contract.code, CodeView::Contract { rpc: RpcUsed::Public { url }, .. } if url == "https://ethereum-rpc.publicnode.com")
    );
}
