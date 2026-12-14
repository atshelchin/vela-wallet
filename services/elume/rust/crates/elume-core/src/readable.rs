//! ERC-7730 rendering wired to Crux effects: [`clear_signing`] supplied with
//! the registry over HTTP and chain data over the check's RPCs.
//!
//! Where each value a rendering shows comes from, all of it a claim:
//! - descriptors and attestations: the official registry on GitHub;
//! - token name/symbol/decimals and NFT collection names: the contract's
//!   own `name()` / `symbol()` / `decimals()`, over RPC;
//! - chain names and native currencies: the chain directory (chain data only);
//! - ENS names: the reverse record on mainnet, kept only if the name resolves
//!   forward to the same address (a reverse record alone can claim anything);
//! - block times, and "now" for attestation expiry: block headers over RPC.

use std::{collections::HashMap, sync::Arc, sync::Mutex};

use crux_core::command::CommandContext;
use num_bigint::BigInt;
use serde_json::{Value, json};

use crate::clear_signing::{
    self, BoxFut, ChainInfo, DescriptorSource, DisplayModel, Engine, External, Index, NameResult,
    Registry, TokenInfo, Tx, TypedData,
    attest::{self, Attestation},
    registry::{CALLDATA_INDEX, EIP712_INDEX, REGISTRY},
    value,
};
use crate::contract_source::{
    CheckEffects, HttpGet, HttpResponse, Settings,
    rpcs::{self, Rpcs},
};

/// What rendering one request established.
#[derive(Debug, Clone, PartialEq)]
pub struct Readable {
    pub model: DisplayModel,
    pub source: Option<DescriptorSource>,
    pub attestation: Attestation,
}

/// The registry's two indexes, fetched once per inspection.
pub async fn load_index<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
) -> Result<Index, String> {
    let get = |file: &'static str| {
        let url = format!("{REGISTRY}/{file}");
        let ctx = ctx.clone();
        async move {
            match ctx.request_from_shell(HttpGet { url }).await {
                HttpResponse::Ok { status: 200, body } => {
                    serde_json::from_str::<Value>(&body).map_err(|_| format!("{file} is not JSON"))
                }
                HttpResponse::Ok { status, .. } => Err(format!("{file}: HTTP {status}")),
                HttpResponse::Failed { reason } => Err(format!("{file}: {reason}")),
            }
        }
    };
    let (calldata, typed) = futures::join!(get(CALLDATA_INDEX), get(EIP712_INDEX));
    Index::parse(&calldata?, &typed?)
}

/// The effects-backed registry and external data for one inspection.
pub struct Live<'a, Eff, Ev> {
    ctx: &'a CommandContext<Eff, Ev>,
    settings: &'a Settings,
    rpcs: Mutex<HashMap<u64, Arc<Rpcs>>>,
    tokens: Mutex<HashMap<(u64, String), Option<TokenInfo>>>,
    chains: Mutex<HashMap<u64, Option<ChainInfo>>>,
}

impl<'a, Eff: CheckEffects, Ev: Send + 'static> Live<'a, Eff, Ev> {
    pub fn new(ctx: &'a CommandContext<Eff, Ev>, settings: &'a Settings) -> Self {
        Self {
            ctx,
            settings,
            rpcs: Mutex::new(HashMap::new()),
            tokens: Mutex::new(HashMap::new()),
            chains: Mutex::new(HashMap::new()),
        }
    }

    async fn rpcs(&self, chain_id: u64) -> Arc<Rpcs> {
        if let Some(r) = self
            .rpcs
            .lock()
            .ok()
            .and_then(|m| m.get(&chain_id).cloned())
        {
            return r;
        }
        let r = Arc::new(Rpcs::resolve(self.ctx, self.settings, chain_id).await);
        if let Ok(mut m) = self.rpcs.lock() {
            m.entry(chain_id).or_insert_with(|| r.clone());
        }
        r
    }

    async fn call(&self, chain_id: u64, to: &str, data: &str) -> Option<Vec<u8>> {
        let rpcs = self.rpcs(chain_id).await;
        let (json, _) = rpcs
            .call(
                self.ctx,
                "eth_call",
                &json!([{ "to": to, "data": data }, "latest"]),
            )
            .await
            .ok()?;
        value::decode_hex(serde_json::from_str::<Value>(&json).ok()?.as_str()?)
    }

    async fn block_time(&self, chain_id: u64, block: &str) -> Option<i64> {
        let rpcs = self.rpcs(chain_id).await;
        let (json, _) = rpcs
            .call(self.ctx, "eth_getBlockByNumber", &json!([block, false]))
            .await
            .ok()?;
        let header: Value = serde_json::from_str(&json).ok()?;
        i64::try_from(value::parse_bigint(header.get("timestamp")?.as_str()?)?).ok()
    }

    /// A token's own `name()` / `symbol()`: capped and cleaned where it
    /// enters (`untrusted::clean`).
    async fn read_string(&self, chain_id: u64, to: &str, selector: &str) -> Option<String> {
        let cap = if selector == "0x95d89b41" {
            crate::untrusted::SYMBOL_CAP
        } else {
            crate::untrusted::NAME_CAP
        };
        decode_string(&self.call(chain_id, to, selector).await?)
            .map(|s| crate::untrusted::cleaned(&s, cap))
            .filter(|s| !s.is_empty())
    }

    /// Renders one call.
    pub async fn format_call(
        &self,
        index: &Index,
        tx: &Tx,
        implementations: &[(u64, String, String)],
        auditors: &[String],
    ) -> Readable {
        let engine = Engine {
            index,
            registry: self,
            external: self,
            implementations,
            erc20_template: true,
        };
        let (model, source) = engine.format(tx).await;
        let attestation = self.attestation(source.as_ref(), auditors).await;
        Readable {
            model,
            source,
            attestation,
        }
    }

    /// Renders EIP-712 typed data.
    pub async fn format_typed(
        &self,
        index: &Index,
        typed: &TypedData,
        auditors: &[String],
    ) -> Readable {
        let engine = Engine {
            index,
            registry: self,
            external: self,
            implementations: &[],
            erc20_template: false,
        };
        let (model, source) = engine.format_typed(typed).await;
        let attestation = self.attestation(source.as_ref(), auditors).await;
        Readable {
            model,
            source,
            attestation,
        }
    }

    async fn attestation(
        &self,
        source: Option<&DescriptorSource>,
        auditors: &[String],
    ) -> Attestation {
        let Some(DescriptorSource::Registry { path, .. }) = source else {
            return Attestation::NoTrustedAuditors;
        };
        if auditors.is_empty() {
            return Attestation::NoTrustedAuditors;
        }
        let merged = match clear_signing::registry::with_includes(self, path).await {
            Ok(Ok(merged)) => merged,
            Ok(Err(w)) => return Attestation::Unchecked { reason: w.message },
            Err(reason) => return Attestation::Unchecked { reason },
        };
        let Some(now) = self
            .block_time(1, "latest")
            .await
            .and_then(|t| u64::try_from(t).ok())
        else {
            return Attestation::Unchecked {
                reason: "the time of the latest mainnet block could not be read".into(),
            };
        };
        attest::check(self, path, &merged, auditors, now).await
    }
}

/// An ABI `string` return, or a `bytes32` one (old tokens such as MKR).
fn decode_string(bytes: &[u8]) -> Option<String> {
    if bytes.len() == 32 {
        let end = bytes.iter().position(|b| *b == 0).unwrap_or(32);
        return std::str::from_utf8(&bytes[..end])
            .ok()
            .map(str::to_owned)
            .filter(|s| !s.is_empty());
    }
    let offset = usize::try_from(value::unsigned(bytes.get(..32)?)).ok()?;
    let length =
        usize::try_from(value::unsigned(bytes.get(offset..offset.checked_add(32)?)?)).ok()?;
    let start = offset.checked_add(32)?;
    let text = bytes.get(start..start.checked_add(length)?)?;
    String::from_utf8(text.to_vec())
        .ok()
        .filter(|s| !s.is_empty())
}

/// ENS namehash.
fn namehash(name: &str) -> [u8; 32] {
    let mut node = [0u8; 32];
    for label in name.rsplit('.').filter(|l| !l.is_empty()) {
        node = value::keccak(&[node, value::keccak(label.as_bytes())].concat());
    }
    node
}

const ENS_REGISTRY: &str = "0x00000000000c2e074ec69a0dfb2997ba6c7d2e1e";

impl<Eff: CheckEffects, Ev: Send + 'static> Registry for Live<'_, Eff, Ev> {
    fn fetch<'a>(&'a self, path: &'a str) -> BoxFut<'a, Result<Option<Value>, String>> {
        Box::pin(async move {
            let url = format!("{REGISTRY}/{path}");
            match self.ctx.request_from_shell(HttpGet { url }).await {
                HttpResponse::Ok { status: 200, body } => serde_json::from_str(&body)
                    .map(Some)
                    .map_err(|_| format!("{path} is not JSON")),
                HttpResponse::Ok { status: 404, .. } => Ok(None),
                HttpResponse::Ok { status, .. } => {
                    Err(format!("the registry answered HTTP {status} for {path}"))
                }
                HttpResponse::Failed { reason } => {
                    Err(format!("the registry could not be reached: {reason}"))
                }
            }
        })
    }

    fn eth_call<'a>(
        &'a self,
        chain_id: u64,
        to: &'a str,
        data: &'a str,
    ) -> BoxFut<'a, Result<String, String>> {
        Box::pin(async move {
            self.call(chain_id, to, data)
                .await
                .map(|b| value::hex(&b))
                .ok_or_else(|| format!("eth_call to {to} on chain {chain_id} failed"))
        })
    }
}

impl<Eff: CheckEffects, Ev: Send + 'static> External for Live<'_, Eff, Ev> {
    fn token<'a>(&'a self, chain_id: u64, address: &'a str) -> BoxFut<'a, Option<TokenInfo>> {
        Box::pin(async move {
            let key = (chain_id, address.to_owned());
            if let Some(hit) = self.tokens.lock().ok().and_then(|m| m.get(&key).cloned()) {
                return hit;
            }
            let (name, symbol, decimals) = futures::join!(
                self.read_string(chain_id, address, "0x06fdde03"),
                self.read_string(chain_id, address, "0x95d89b41"),
                self.call(chain_id, address, "0x313ce567"),
            );
            let decimals = decimals
                .filter(|d| d.len() == 32)
                .and_then(|d| u32::try_from(value::unsigned(&d)).ok())
                .filter(|d| *d <= 77);
            let token = match (symbol, decimals) {
                (Some(symbol), Some(decimals)) => Some(TokenInfo {
                    name: name.unwrap_or_else(|| symbol.clone()),
                    symbol,
                    decimals,
                }),
                _ => None,
            };
            if let Ok(mut m) = self.tokens.lock() {
                m.insert(key, token.clone());
            }
            token
        })
    }

    fn chain<'a>(&'a self, chain_id: u64) -> BoxFut<'a, Option<ChainInfo>> {
        Box::pin(async move {
            if let Some(hit) = self
                .chains
                .lock()
                .ok()
                .and_then(|m| m.get(&chain_id).cloned())
            {
                return hit;
            }
            // The inspection's one request for this chain's file.
            let response = rpcs::directory_file(self.ctx, chain_id, self.settings.inspection).await;
            let info = match response {
                HttpResponse::Ok { status: 200, body } => {
                    serde_json::from_str::<Value>(&body).ok().and_then(|d| {
                        (d.get("chainId")?.as_u64()? == chain_id).then_some(())?;
                        let native = d.get("nativeCurrency")?;
                        Some(ChainInfo {
                            name: d.get("name")?.as_str()?.to_owned(),
                            native: TokenInfo {
                                name: native.get("name")?.as_str()?.to_owned(),
                                symbol: native.get("symbol")?.as_str()?.to_owned(),
                                decimals: crate::clear_signing::value::usable_decimals(
                                    native.get("decimals")?.as_u64()?,
                                )?,
                            },
                        })
                    })
                }
                _ => None,
            };
            if let Ok(mut m) = self.chains.lock() {
                m.insert(chain_id, info.clone());
            }
            info
        })
    }

    fn local_name<'a>(&'a self, _: &'a str, _: &'a [String]) -> BoxFut<'a, Option<NameResult>> {
        // No address book yet.
        Box::pin(async { None })
    }

    fn ens_name<'a>(
        &'a self,
        address: &'a str,
        _types: &'a [String],
    ) -> BoxFut<'a, Option<NameResult>> {
        Box::pin(async move {
            let reverse = namehash(&format!(
                "{}.addr.reverse",
                address.trim_start_matches("0x")
            ));
            let resolver_of = |node: [u8; 32]| async move {
                let data = format!(
                    "0x0178b8bf{}",
                    crate::contract_source::bytecode::to_hex(&node)
                );
                let word = self.call(1, ENS_REGISTRY, &data).await?;
                value::address_from_bytes(word.get(..32)?).filter(|a| a.iter().any(|b| *b != 0))
            };
            let resolver = resolver_of(reverse).await?;
            let data = format!(
                "0x691f3431{}",
                crate::contract_source::bytecode::to_hex(&reverse)
            );
            let name = decode_string(&self.call(1, &value::hex(&resolver), &data).await?)?;
            // Forward check: the name must resolve to the same address.
            let forward = namehash(&name);
            let forward_resolver = resolver_of(forward).await?;
            let data = format!(
                "0x3b3b57de{}",
                crate::contract_source::bytecode::to_hex(&forward)
            );
            let resolved = self.call(1, &value::hex(&forward_resolver), &data).await?;
            let resolved = value::address_from_bytes(resolved.get(..32)?)?;
            value::hex(&resolved)
                .eq_ignore_ascii_case(address)
                .then_some(NameResult {
                    name,
                    type_match: true,
                })
        })
    }

    fn nft_collection<'a>(&'a self, chain_id: u64, address: &'a str) -> BoxFut<'a, Option<String>> {
        Box::pin(async move { self.read_string(chain_id, address, "0x06fdde03").await })
    }

    fn block_timestamp<'a>(&'a self, chain_id: u64, height: &'a BigInt) -> BoxFut<'a, Option<i64>> {
        Box::pin(async move { self.block_time(chain_id, &format!("0x{height:x}")).await })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn namehash_of_known_names() {
        assert_eq!(namehash(""), [0u8; 32]);
        assert_eq!(
            value::hex(&namehash("eth")),
            "0x93cdeb708b7545dc668eb9280176169d1c33cfd8ed6f04690a0bcc88a93fc4ae"
        );
    }

    #[test]
    fn strings_and_bytes32() {
        let mut abi = vec![0u8; 31];
        abi.push(0x20);
        abi.extend(vec![0u8; 31]);
        abi.push(4);
        abi.extend(b"USDC");
        abi.extend(vec![0u8; 28]);
        assert_eq!(decode_string(&abi).as_deref(), Some("USDC"));
        let mut b32 = b"MKR".to_vec();
        b32.resize(32, 0);
        assert_eq!(decode_string(&b32).as_deref(), Some("MKR"));
    }
}
