//! Which RPCs a check reads the chain through, in order:
//!
//! 1. the user's own RPC for the chain;
//! 2. elume's private RPC (Alchemy, through the Worker);
//! 3. public RPCs from the chain directory at ethereum-data.getvela.app
//!    (`/chains/eip155-{id}.json`), which covers far more chains than any
//!    built-in list. Only `https://` URLs without a key placeholder; those
//!    the directory marks as not tracking first, then limited tracking, then
//!    unmarked; never those it marks as tracking. At most a few: each one
//!    that fails costs a round trip;
//! 4. the built-in public RPCs, should the directory be unreachable.
//!
//! An RPC's answers are claims either way; the report names which one gave
//! each. Many public RPCs refuse browsers (no CORS), so once one answers, the
//! check's later reads start from it instead of retrying the ones that failed.

use std::sync::Mutex;

use crux_core::command::CommandContext;
use serde_json::Value;

use super::{
    CheckEffects, HttpGet, HttpResponse, RpcCall, RpcEndpoint, RpcResponse, RpcUsed, Settings,
    rpc_name,
};

/// Only its `/chains/eip155-{id}.json` RPC lists are used. Not its ERC-7730
/// descriptors: those are being removed from it.
pub const CHAIN_DIRECTORY: &str = "https://ethereum-data.getvela.app";

/// How many of the directory's public RPCs a check will try.
pub const MAX_DIRECTORY_RPCS: usize = 4;

/// The built-in public RPCs (all serve CORS, none track): the fallback.
pub const BUILTIN_RPCS: [(u64, &str); 7] = [
    (1, "https://ethereum-rpc.publicnode.com"),
    (10, "https://optimism-rpc.publicnode.com"),
    (100, "https://gnosis-rpc.publicnode.com"),
    (137, "https://polygon-bor-rpc.publicnode.com"),
    (8453, "https://base-rpc.publicnode.com"),
    (42_161, "https://arbitrum-one-rpc.publicnode.com"),
    (11_155_111, "https://ethereum-sepolia-rpc.publicnode.com"),
];

#[must_use]
pub fn directory_url(chain_id: u64) -> String {
    format!("{CHAIN_DIRECTORY}/chains/eip155-{chain_id}.json")
}

/// The usable public RPCs in a directory answer, best first.
///
/// # Errors
/// Why the answer gives none: not found, not JSON (the site answers
/// unknown chains with its HTML page), or about another chain.
pub fn directory_rpcs(response: &HttpResponse, chain_id: u64) -> Result<Vec<String>, String> {
    let body = match response {
        HttpResponse::Failed { reason } => return Err(reason.clone()),
        HttpResponse::Ok { status: 200, body } => body,
        HttpResponse::Ok { status, .. } => return Err(format!("HTTP {status}")),
    };
    let Ok(Value::Object(chain)) = serde_json::from_str::<Value>(body) else {
        return Err("the directory does not list this chain".into());
    };
    if chain.get("chainId").and_then(Value::as_u64) != Some(chain_id) {
        return Err("the directory answered about another chain".into());
    }
    let tracking = |url: &str| {
        chain
            .get("rpcTracking")
            .and_then(|t| t.get(url))
            .and_then(Value::as_str)
            .unwrap_or("unspecified")
    };
    let mut urls: Vec<(u8, String)> = Vec::new();
    for url in chain
        .get("rpc")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let Some(url) = url.as_str().map(str::trim) else {
            continue;
        };
        let keyed = url.contains("${") || url.to_ascii_uppercase().contains("API_KEY");
        if !url.starts_with("https://") || keyed || urls.iter().any(|(_, u)| u == url) {
            continue;
        }
        let rank = match tracking(url) {
            "none" => 0,
            "limited" => 1,
            "yes" => continue,
            _ => 2,
        };
        urls.push((rank, url.to_owned()));
    }
    // Stable: the directory's own order within each rank.
    urls.sort_by_key(|(rank, _)| *rank);
    Ok(urls
        .into_iter()
        .map(|(_, url)| url)
        .take(MAX_DIRECTORY_RPCS)
        .collect())
}

/// Why no endpoint answered.
pub struct RpcFailure {
    pub attempts: Vec<String>,
    /// The node answered that the call reverted: an answer, not an outage.
    pub reverted: bool,
    pub last_rpc: Option<RpcUsed>,
}

/// One check's endpoints for one chain.
pub struct Rpcs {
    pub chain_id: u64,
    pub endpoints: Vec<RpcEndpoint>,
    /// Where the next call starts: the endpoint that answered last.
    start: Mutex<usize>,
}

impl Rpcs {
    #[must_use]
    pub fn new(chain_id: u64, endpoints: Vec<RpcEndpoint>) -> Self {
        Self {
            chain_id,
            endpoints,
            start: Mutex::new(0),
        }
    }

    /// The endpoints for `chain_id`, reading the directory once.
    pub async fn resolve<Eff: CheckEffects, Ev: Send + 'static>(
        ctx: &CommandContext<Eff, Ev>,
        settings: &Settings,
        chain_id: u64,
    ) -> Self {
        let mut endpoints: Vec<RpcEndpoint> = settings
            .user_rpcs
            .iter()
            .filter(|(id, _)| *id == chain_id)
            .map(|(_, url)| RpcEndpoint::User { url: url.clone() })
            .collect();
        if settings.private_rpc {
            endpoints.push(RpcEndpoint::Private);
        }
        let response = ctx
            .request_from_shell(HttpGet {
                url: directory_url(chain_id),
            })
            .await;
        let mut public = directory_rpcs(&response, chain_id).unwrap_or_default();
        for (_, url) in BUILTIN_RPCS.iter().filter(|(id, _)| *id == chain_id) {
            if !public.iter().any(|u| u == url) {
                public.push((*url).to_owned());
            }
        }
        endpoints.extend(public.into_iter().map(|url| RpcEndpoint::Public { url }));
        Self::new(chain_id, endpoints)
    }

    /// One JSON-RPC call, through each endpoint until one answers.
    pub async fn call<Eff: CheckEffects, Ev: Send + 'static>(
        &self,
        ctx: &CommandContext<Eff, Ev>,
        method: &str,
        params: &Value,
    ) -> Result<(String, RpcUsed), RpcFailure> {
        let mut attempts = Vec::new();
        if self.endpoints.is_empty() {
            attempts.push(format!(
                "no RPC is known for chain {}: add one",
                self.chain_id
            ));
        }
        let start = *self
            .start
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        let n = self.endpoints.len();
        for index in (0..n).map(|i| (start + i) % n) {
            let endpoint = self.endpoints[index].clone();
            let used = match &endpoint {
                RpcEndpoint::User { url } => RpcUsed::User { url: url.clone() },
                RpcEndpoint::Private => RpcUsed::Private,
                RpcEndpoint::Public { url } => RpcUsed::Public { url: url.clone() },
            };
            let response = ctx
                .request_from_shell(RpcCall {
                    endpoint,
                    chain_id: self.chain_id,
                    method: method.into(),
                    params: params.to_string(),
                })
                .await;
            match response {
                RpcResponse::Result { json } => {
                    *self
                        .start
                        .lock()
                        .unwrap_or_else(std::sync::PoisonError::into_inner) = index;
                    return Ok((json, used));
                }
                RpcResponse::Error { code, message } => {
                    // Code 3 / "execution reverted": the call ran and reverted.
                    if code == 3 || message.to_ascii_lowercase().contains("revert") {
                        *self
                            .start
                            .lock()
                            .unwrap_or_else(std::sync::PoisonError::into_inner) = index;
                        return Err(RpcFailure {
                            attempts,
                            reverted: true,
                            last_rpc: Some(used),
                        });
                    }
                    attempts.push(format!("{}: error {code}: {message}", rpc_name(&used)));
                }
                RpcResponse::Failed { reason } => {
                    attempts.push(format!("{}: {reason}", rpc_name(&used)));
                }
            }
        }
        Err(RpcFailure {
            attempts,
            reverted: false,
            last_rpc: None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(body: &str) -> HttpResponse {
        HttpResponse::Ok {
            status: 200,
            body: body.to_owned(),
        }
    }

    #[test]
    fn the_real_directory_answer_for_mainnet() {
        let rpcs = directory_rpcs(&ok(include_str!("fixtures/chain_directory_1.json")), 1).unwrap();
        assert_eq!(rpcs.len(), MAX_DIRECTORY_RPCS);
        assert_eq!(rpcs[0], "https://ethereum-rpc.publicnode.com");
        // Its own order among the non-tracking ones; never one marked as tracking.
        let directory: Value =
            serde_json::from_str(include_str!("fixtures/chain_directory_1.json")).unwrap();
        for url in &rpcs {
            assert_eq!(directory["rpcTracking"][url], "none", "{url}");
        }
        assert!(
            !rpcs
                .iter()
                .any(|u| u.contains("tenderly") || u.contains("cloudflare-eth"))
        );
    }

    #[test]
    fn filters_and_ranks() {
        let body = r#"{"chainId":5,"rpc":[
            "wss://a.example", "http://b.example", "https://c.example/${KEY}",
            "https://d.example/v3/API_KEY", "https://tracks.example", "https://limited.example",
            "https://plain.example", "https://quiet.example", "https://quiet.example"],
            "rpcTracking":{"https://tracks.example":"yes","https://limited.example":"limited","https://quiet.example":"none"}}"#;
        assert_eq!(
            directory_rpcs(&ok(body), 5).unwrap(),
            [
                "https://quiet.example",
                "https://limited.example",
                "https://plain.example"
            ]
        );
    }

    #[test]
    fn unknown_chains_and_mismatches_give_none() {
        assert!(directory_rpcs(&ok("<!doctype html><html>"), 5).is_err());
        assert!(directory_rpcs(&ok(r#"{"chainId":6,"rpc":["https://x.example"]}"#), 5).is_err());
        assert!(
            directory_rpcs(
                &HttpResponse::Ok {
                    status: 404,
                    body: String::new()
                },
                5
            )
            .is_err()
        );
    }
}
