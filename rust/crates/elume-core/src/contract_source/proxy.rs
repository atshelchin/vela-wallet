//! Which code a proxy runs, read statically: from the bytecode, the standard
//! storage slots, and the standard getters. The layouts are the ones Sourcify
//! itself detects:
//!
//! | kind                 | where the implementation is                          |
//! |----------------------|------------------------------------------------------|
//! | EIP-1167, EIP-7511   | embedded in the proxy's code (cannot change)         |
//! | EIP-1967             | slot `eip1967.proxy.implementation` − 1              |
//! | EIP-1967 beacon      | slot `eip1967.proxy.beacon` − 1, then `implementation()` on the beacon |
//! | EIP-1822 (UUPS)      | slot `keccak("PROXIABLE")`                           |
//! | ZeppelinOS           | slot `keccak("org.zeppelinos.proxy.implementation")` |
//! | EIP-2535 diamond     | `facetAddress(selector)`: the facet for *this* call  |
//! | Safe                 | `masterCopy()`                                       |
//! | EIP-897              | `implementation()`, the contract's own answer        |
//!
//! Code without `DELEGATECALL` (or `CALLCODE`) cannot run another contract's
//! code in its own context, so it is not a proxy, and nothing is read. A
//! proxy of another kind, or a contract that delegates for other reasons,
//! shows as "unrecognized": the generic answer, following every delegate
//! call, needs a simulation.
//!
//! Reads go to `context`: the address whose storage the code runs on, which
//! for an EIP-7702 account is the account, not its delegate.

use futures::future::join_all;
use serde_json::{Value, json};

use super::{CheckEffects, ProxyKind, ProxyView, RpcUsed, rpc_name, rpcs::Rpcs};
use crux_core::command::CommandContext;

/// keccak256("eip1967.proxy.implementation") − 1
pub const EIP1967_IMPLEMENTATION: &str =
    "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
/// keccak256("eip1967.proxy.beacon") − 1
pub const EIP1967_BEACON: &str =
    "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50";
/// keccak256("PROXIABLE")
pub const EIP1822_PROXIABLE: &str =
    "0xc5f16f0fcc639fa48a6947836d9850f504798523bf8c9a3a87d5876cf622bcf7";
/// keccak256("org.zeppelinos.proxy.implementation")
pub const ZEPPELINOS: &str = "0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3";

/// implementation()
pub const IMPLEMENTATION: &str = "0x5c60da1b";
/// masterCopy()
pub const MASTER_COPY: &str = "0xa619486e";
/// facetAddress(bytes4)
pub const FACET_ADDRESS: &str = "0xcdffacc6";
/// comptrollerImplementation(): Compound's Unitroller.
pub const COMPTROLLER_IMPLEMENTATION: &str = "0xbb82aa5e";

/// The code's instructions that can run, with their offsets: PUSH1–PUSH32
/// immediates are data, not instructions; after STOP, JUMP, RETURN,
/// REVERT, INVALID or SELFDESTRUCT nothing runs until the next JUMPDEST
/// (the bytes between are data: constants, tables); and the Solidity
/// metadata trailer (CBOR, its length in the last two bytes) is no code.
#[must_use]
pub fn instructions(code: &[u8]) -> Vec<(usize, u8)> {
    let end = metadata_start(code).unwrap_or(code.len());
    let mut out = Vec::new();
    let (mut i, mut live) = (0, true);
    while i < end {
        let op = code[i];
        if op == 0x5b {
            live = true;
        }
        if live {
            out.push((i, op));
        }
        if matches!(op, 0x00 | 0x56 | 0xf3 | 0xfd | 0xfe | 0xff) {
            live = false;
        }
        if (0x60..=0x7f).contains(&op) {
            i += usize::from(op - 0x5f);
        }
        i += 1;
    }
    out
}

/// Where Solidity's CBOR metadata begins: the last two bytes give its
/// length, and it opens with a CBOR map (0xa1–0xa5) holding `ipfs`, `bzzr0`,
/// `bzzr1` or `solc`.
fn metadata_start(code: &[u8]) -> Option<usize> {
    let n = code.len();
    let len = usize::from(u16::from_be_bytes([
        *code.get(n.checked_sub(2)?)?,
        code[n - 1],
    ]));
    let start = n.checked_sub(len + 2)?;
    let cbor = &code[start..n - 2];
    let names = [&b"ipfs"[..], b"bzzr0", b"bzzr1", b"solc"];
    ((0xa1..=0xa5).contains(cbor.first()?)
        && names.iter().any(|k| cbor.windows(k.len()).any(|w| w == *k)))
    .then_some(start)
}

/// Whether the code contains `DELEGATECALL` or `CALLCODE` as an instruction
/// that can run (not as push data, data after a halt, or metadata).
#[must_use]
pub fn delegates(code: &[u8]) -> bool {
    instructions(code)
        .iter()
        .any(|(_, op)| matches!(op, 0xf4 | 0xf2))
}

/// An EIP-1167 or EIP-7511 minimal proxy, and the address in its code.
#[must_use]
pub fn minimal_proxy(code: &[u8]) -> Option<(ProxyKind, String)> {
    let address = |bytes: &[u8]| {
        let mut padded = [0u8; 20];
        padded[20 - bytes.len()..].copy_from_slice(bytes);
        format!("0x{}", super::bytecode::to_hex(&padded))
    };
    // EIP-1167: 363d3d373d3d3d363d PUSHn <address> 5af43d82803e903d91 60xx 57fd5bf3
    // (shorter pushes are the vanity-address variants).
    if let Some(rest) =
        code.strip_prefix(&[0x36, 0x3d, 0x3d, 0x37, 0x3d, 0x3d, 0x3d, 0x36, 0x3d][..])
    {
        let (&push, rest) = rest.split_first()?;
        let n = usize::from(push.checked_sub(0x5f)?);
        if (1..=20).contains(&n) && rest.len() == n + 15 {
            let (addr, tail) = rest.split_at(n);
            let shape = [0x5a, 0xf4, 0x3d, 0x82, 0x80, 0x3e, 0x90, 0x3d, 0x91, 0x60];
            if tail.starts_with(&shape) && tail.ends_with(&[0x57, 0xfd, 0x5b, 0xf3]) {
                return Some((ProxyKind::Eip1167, address(addr)));
            }
        }
    }
    // EIP-7511: 365f5f375f5f365f73 <address> 5af43d5f5f3e5f3d91602a57fd5bf3
    let prefix = [0x36, 0x5f, 0x5f, 0x37, 0x5f, 0x5f, 0x36, 0x5f, 0x73];
    let suffix = [
        0x5a, 0xf4, 0x3d, 0x5f, 0x5f, 0x3e, 0x5f, 0x3d, 0x91, 0x60, 0x2a, 0x57, 0xfd, 0x5b, 0xf3,
    ];
    if code.len() == prefix.len() + 20 + suffix.len()
        && code.starts_with(&prefix)
        && code.ends_with(&suffix)
    {
        return Some((ProxyKind::Eip7511, address(&code[9..29])));
    }
    None
}

/// A 32-byte word holding an address (12 zero bytes, then a non-zero address).
#[must_use]
pub fn word_address(json: &str) -> Option<String> {
    let Ok(Value::String(hex)) = serde_json::from_str::<Value>(json) else {
        return None;
    };
    let digits = hex.strip_prefix("0x")?.to_ascii_lowercase();
    if digits.len() != 64 || !digits.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    let (high, low) = digits.split_at(24);
    (high.bytes().all(|b| b == b'0') && low.bytes().any(|b| b != b'0')).then(|| format!("0x{low}"))
}

enum Read {
    Slot(&'static str),
    Call(String),
}

/// What one read returned: an address, nothing, or no answer.
type Answer = Result<(Option<String>, RpcUsed), String>;

async fn read<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    to: &str,
    what: &Read,
) -> Answer {
    // Lowercase, as the simulation asks (one slot at one block, one read).
    let to = &to.to_ascii_lowercase();
    let (method, params) = match what {
        Read::Slot(slot) => ("eth_getStorageAt", json!([to, slot, rpcs.at])),
        Read::Call(data) => ("eth_call", json!([{ "to": to, "data": data }, rpcs.at])),
    };
    match rpcs.call(ctx, method, &params).await {
        Ok((json, used)) => Ok((word_address(&json), used)),
        // A revert is an answer: no such getter.
        Err(failure) if failure.reverted => {
            Ok((None, failure.last_rpc.unwrap_or(RpcUsed::Private)))
        }
        Err(failure) => Err(failure.attempts.join("; ")),
    }
}

/// Resolves the proxy at `context` running `code`.
pub async fn resolve<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    context: &str,
    code: &[u8],
    selector: Option<&str>,
) -> ProxyView {
    if let Some((kind, implementation)) = minimal_proxy(code) {
        return ProxyView::Proxy {
            kind,
            implementation,
            evidence: "the address is embedded in the proxy's code".into(),
            upgradeable: false,
        };
    }
    if !delegates(code) {
        return ProxyView::NoDelegation;
    }

    let mut reads = vec![
        Read::Slot(EIP1967_IMPLEMENTATION),
        Read::Slot(EIP1967_BEACON),
        Read::Slot(EIP1822_PROXIABLE),
        Read::Slot(ZEPPELINOS),
        Read::Call(MASTER_COPY.into()),
        Read::Call(IMPLEMENTATION.into()),
        Read::Call(COMPTROLLER_IMPLEMENTATION.into()),
    ];
    if let Some(selector) = selector {
        reads.push(Read::Call(format!(
            "{FACET_ADDRESS}{}{}",
            &selector[2..],
            "0".repeat(56)
        )));
    }
    let answers: Vec<Answer> = join_all(reads.iter().map(|r| read(ctx, rpcs, context, r))).await;
    if let Some(failure) = answers
        .iter()
        .find_map(|a| a.as_ref().err())
        .filter(|_| answers.iter().all(Result::is_err))
    {
        return ProxyView::Unreadable {
            reason: failure.clone(),
        };
    }
    let found = |i: usize| match answers.get(i) {
        Some(Ok((Some(address), used))) => Some((address.clone(), used.clone())),
        _ => None,
    };
    let slot = |name: &str, value: &str, used: &RpcUsed| {
        format!(
            "storage slot {name} ({}…), as returned by {} (not proven)",
            &value[..10],
            rpc_name(used)
        )
    };

    if let Some((implementation, used)) = found(0) {
        return ProxyView::Proxy {
            kind: ProxyKind::Eip1967,
            implementation,
            evidence: slot(
                "eip1967.proxy.implementation",
                EIP1967_IMPLEMENTATION,
                &used,
            ),
            upgradeable: true,
        };
    }
    if let Some((beacon, used)) = found(1) {
        return match read(ctx, rpcs, &beacon, &Read::Call(IMPLEMENTATION.into())).await {
            Ok((Some(implementation), _)) => ProxyView::Proxy {
                kind: ProxyKind::Eip1967Beacon {
                    beacon: beacon.clone(),
                },
                implementation,
                evidence: format!(
                    "{}, then implementation() on the beacon {beacon}",
                    slot("eip1967.proxy.beacon", EIP1967_BEACON, &used)
                ),
                upgradeable: true,
            },
            Ok((None, _)) => ProxyView::Unreadable {
                reason: format!("the beacon {beacon} gave no implementation()"),
            },
            Err(reason) => ProxyView::Unreadable { reason },
        };
    }
    for (index, kind, name, value) in [
        (2, ProxyKind::Eip1822, "PROXIABLE", EIP1822_PROXIABLE),
        (
            3,
            ProxyKind::ZeppelinOs,
            "org.zeppelinos.proxy.implementation",
            ZEPPELINOS,
        ),
    ] {
        if let Some((implementation, used)) = found(index) {
            return ProxyView::Proxy {
                kind,
                implementation,
                evidence: slot(name, value, &used),
                upgradeable: true,
            };
        }
    }
    // The diamond's facet is specific to the call, so it comes before the general getters.
    if let Some((implementation, used)) = found(7) {
        return ProxyView::Proxy {
            kind: ProxyKind::Eip2535Diamond,
            implementation,
            evidence: format!(
                "facetAddress({}) on the diamond, as returned by {} (not proven)",
                selector.unwrap_or("?"),
                rpc_name(&used)
            ),
            upgradeable: true,
        };
    }
    for (index, kind, getter) in [
        (4, ProxyKind::Safe, "masterCopy()"),
        (5, ProxyKind::Eip897, "implementation()"),
        (
            6,
            ProxyKind::CompoundUnitroller,
            "comptrollerImplementation()",
        ),
    ] {
        if let Some((implementation, used)) = found(index) {
            return ProxyView::Proxy {
                kind,
                implementation,
                evidence: format!(
                    "the contract's own {getter} answer, as returned by {} (not proven)",
                    rpc_name(&used)
                ),
                upgradeable: true,
            };
        }
    }
    ProxyView::Unrecognized
}

#[cfg(test)]
mod tests {
    use super::super::abi::selector_of;
    use super::*;
    use tiny_keccak::{Hasher, Keccak};

    fn keccak(text: &str) -> [u8; 32] {
        let mut out = [0u8; 32];
        let mut k = Keccak::v256();
        k.update(text.as_bytes());
        k.finalize(&mut out);
        out
    }

    fn minus_one(mut word: [u8; 32]) -> String {
        for byte in word.iter_mut().rev() {
            if *byte == 0 {
                *byte = 0xff;
            } else {
                *byte -= 1;
                break;
            }
        }
        format!("0x{}", super::super::bytecode::to_hex(&word))
    }

    #[test]
    fn the_slots_and_selectors_are_the_standard_ones() {
        assert_eq!(
            minus_one(keccak("eip1967.proxy.implementation")),
            EIP1967_IMPLEMENTATION
        );
        assert_eq!(minus_one(keccak("eip1967.proxy.beacon")), EIP1967_BEACON);
        let hash = |t| format!("0x{}", super::super::bytecode::to_hex(&keccak(t)));
        assert_eq!(hash("PROXIABLE"), EIP1822_PROXIABLE);
        assert_eq!(hash("org.zeppelinos.proxy.implementation"), ZEPPELINOS);
        assert_eq!(selector_of("implementation()"), IMPLEMENTATION);
        assert_eq!(selector_of("masterCopy()"), MASTER_COPY);
        assert_eq!(selector_of("facetAddress(bytes4)"), FACET_ADDRESS);
        assert_eq!(
            selector_of("comptrollerImplementation()"),
            COMPTROLLER_IMPLEMENTATION
        );
    }

    #[test]
    fn minimal_proxies() {
        let impl_ = "bebebebebebebebebebebebebebebebebebebebe";
        let eip1167 = super::super::bytecode::decode_hex(&format!(
            "363d3d373d3d3d363d73{impl_}5af43d82803e903d91602b57fd5bf3"
        ))
        .unwrap();
        assert_eq!(
            minimal_proxy(&eip1167),
            Some((ProxyKind::Eip1167, format!("0x{impl_}")))
        );
        // Vanity: a 0x00…-prefixed address pushed with PUSH19.
        let short = super::super::bytecode::decode_hex(&format!(
            "363d3d373d3d3d363d72{}5af43d82803e903d91602a57fd5bf3",
            &impl_[2..]
        ))
        .unwrap();
        assert_eq!(
            minimal_proxy(&short),
            Some((ProxyKind::Eip1167, format!("0x00{}", &impl_[2..])))
        );
        let eip7511 = super::super::bytecode::decode_hex(&format!(
            "365f5f375f5f365f73{impl_}5af43d5f5f3e5f3d91602a57fd5bf3"
        ))
        .unwrap();
        assert_eq!(
            minimal_proxy(&eip7511),
            Some((ProxyKind::Eip7511, format!("0x{impl_}")))
        );
        assert!(delegates(&eip1167));
    }

    #[test]
    fn delegatecall_as_an_instruction_only() {
        // PUSH2 0xf4f4: the bytes are data, not an instruction.
        assert!(!delegates(&[0x61, 0xf4, 0xf4, 0x00]));
        assert!(delegates(&[0x61, 0x00, 0x00, 0xf4]));
        let router =
            super::super::bytecode::decode_hex(include_str!("fixtures/router_code.hex").trim())
                .unwrap();
        assert!(!delegates(&router), "the Uniswap V2 router never delegates");
        // Seaport 1.1 has no DELEGATECALL: its one 0xf2 byte is in the
        // metadata trailer's IPFS hash.
        let seaport =
            super::super::bytecode::decode_hex(include_str!("fixtures/seaport11_code.hex").trim())
                .unwrap();
        assert!(!delegates(&seaport), "Seaport 1.1 never delegates");
        // Data after a halt, until a JUMPDEST, is not code.
        assert!(!delegates(&[0x00, 0xf4]));
        assert!(delegates(&[0x00, 0x5b, 0xf4]));
        let proxies: Value = serde_json::from_str(include_str!("fixtures/proxies.json")).unwrap();
        for name in ["usdc", "aave_pool", "lifi_diamond"] {
            let code = super::super::bytecode::decode_hex(proxies[name]["code"].as_str().unwrap())
                .unwrap();
            assert!(delegates(&code), "{name}");
        }
    }

    #[test]
    fn words_that_hold_addresses() {
        let word = |s: &str| format!("\"{s}\"");
        assert_eq!(
            word_address(&word(
                "0x00000000000000000000000043506849d7c04f9138d1a2050bbf3a0c054402dd"
            ))
            .as_deref(),
            Some("0x43506849d7c04f9138d1a2050bbf3a0c054402dd")
        );
        assert_eq!(word_address(&word(&format!("0x{}", "0".repeat(64)))), None);
        assert_eq!(word_address(&word(&format!("0x{}", "f".repeat(64)))), None);
        assert_eq!(word_address(&word("0x")), None);
    }
}
