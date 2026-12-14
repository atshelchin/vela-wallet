//! The three places verified sources come from, asked in this order:
//! Sourcify, then Blockscout. Each answer is a claim: it is parsed
//! defensively here, and believed only if the local compile reproduces it.
//!
//! Each channel turns its HTTP answer into one [`ChannelAnswer`]. "Unknown"
//! (no answer, rate limited, refused) is never read as "not verified": the
//! pipeline moves on, and the report says the channel could not be asked.

use serde_json::{Map, Value, json};

use super::solc::{Target, release_version};
use super::{HttpResponse, Language, SourceChannel};

#[derive(Debug, Clone, PartialEq)]
pub enum ChannelAnswer {
    Verified(Box<FoundSource>),
    NotVerified,
    Unknown(crate::inspect::msg::Msg),
}

/// What a channel claims about a contract's sources.
#[derive(Debug, Clone, PartialEq)]
pub struct FoundSource {
    pub channel: SourceChannel,
    pub language: Language,
    /// As the channel spells it.
    pub compiler_version: String,
    pub target: Target,
    /// Standard JSON input for solc. `None` for other languages.
    pub input: Option<Value>,
    /// The ABI as the channel serves it: a claim.
    pub abi: Option<Value>,
    /// The channel's own verdict, in its words.
    pub claim: String,
    /// What the channel says about the contract being a proxy: a claim,
    /// only ever compared with what Elume reads itself.
    pub proxy: Option<ProxyClaim>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProxyClaim {
    pub kind: String,
    /// Lowercase addresses.
    pub implementations: Vec<String>,
}

/// Implementations a channel lists, keeping only well-formed addresses.
fn implementations(list: Option<&Value>, key: &str) -> Vec<String> {
    list.and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|i| i.get(key)?.as_str())
        .filter(|a| {
            a.len() == 42 && a.starts_with("0x") && a[2..].bytes().all(|b| b.is_ascii_hexdigit())
        })
        .map(str::to_ascii_lowercase)
        .collect()
}

fn status(response: &HttpResponse) -> Result<(u16, &str), ChannelAnswer> {
    match response {
        HttpResponse::Failed { reason } => Err(ChannelAnswer::Unknown(crate::msg!(
            TransportSaid,
            reason: quote(reason, crate::inspect::msg::QuoteBy::Transport)
        ))),
        HttpResponse::Ok { status: 429, .. } => {
            Err(ChannelAnswer::Unknown(crate::msg!(ChannelRateLimited)))
        }
        HttpResponse::Ok { status, body } => Ok((*status, body)),
    }
}

fn json_object(body: &str) -> Option<Map<String, Value>> {
    match serde_json::from_str(body) {
        Ok(Value::Object(map)) => Some(map),
        _ => None,
    }
}

/// A channel's text field: capped and cleaned where it enters
/// (`untrusted::clean`: hidden characters taken out).
fn text(map: &Map<String, Value>, key: &str) -> Option<String> {
    map.get(key)
        .and_then(Value::as_str)
        .map(|s| crate::untrusted::cleaned(s, crate::untrusted::LABEL_CAP))
        .filter(|s| !s.is_empty())
}

fn unreadable() -> ChannelAnswer {
    ChannelAnswer::Unknown(crate::msg!(ChannelAnswerUnreadable))
}

fn language(raw: &str) -> Language {
    match raw.to_ascii_lowercase().as_str() {
        "solidity" => Language::Solidity,
        "vyper" => Language::Vyper,
        "yul" => Language::Yul,
        _ => Language::Other,
    }
}

// ---------------------------------------------------------------------------
// Sourcify
// ---------------------------------------------------------------------------

pub const SOURCIFY_SERVER: &str = "https://sourcify.dev/server";

#[must_use]
pub fn sourcify_url(chain_id: u64, address: &str) -> String {
    format!(
        "{SOURCIFY_SERVER}/v2/contract/{chain_id}/{address}?fields=stdJsonInput,compilation,abi,proxyResolution"
    )
}

#[must_use]
pub fn sourcify(response: &HttpResponse) -> ChannelAnswer {
    let (code, body) = match status(response) {
        Ok(ok) => ok,
        Err(answer) => return answer,
    };
    match code {
        404 => return ChannelAnswer::NotVerified,
        200 => {}
        other => return ChannelAnswer::Unknown(crate::msg!(HttpStatus, status: count(other))),
    }
    let Some(answer) = json_object(body) else {
        return unreadable();
    };
    let Some(claim) = text(&answer, "runtimeMatch").or_else(|| text(&answer, "match")) else {
        return ChannelAnswer::NotVerified;
    };
    let Some(compilation) = answer.get("compilation").and_then(Value::as_object) else {
        return unreadable();
    };
    // "path/File.sol:Name"
    let Some((path, name)) = text(compilation, "fullyQualifiedName")
        .as_deref()
        .and_then(|q| q.rsplit_once(':'))
        .filter(|(p, n)| !p.is_empty() && !n.is_empty())
        .map(|(p, n)| (p.to_owned(), n.to_owned()))
    else {
        return unreadable();
    };
    let (Some(lang), Some(compiler_version)) = (
        text(compilation, "language"),
        text(compilation, "compilerVersion"),
    ) else {
        return unreadable();
    };
    ChannelAnswer::Verified(Box::new(FoundSource {
        channel: SourceChannel::Sourcify,
        language: language(&lang),
        compiler_version,
        target: Target {
            path: Some(path),
            name,
        },
        input: answer
            .get("stdJsonInput")
            .filter(|v| v.is_object())
            .cloned(),
        abi: answer.get("abi").filter(|v| v.is_array()).cloned(),
        claim,
        // { isProxy, proxyType, implementations: [{ address, name }] }
        proxy: answer
            .get("proxyResolution")
            .filter(|p| p.get("isProxy") == Some(&Value::Bool(true)))
            .map(|p| ProxyClaim {
                kind: p
                    .get("proxyType")
                    .and_then(Value::as_str)
                    .unwrap_or("unknown")
                    .to_owned(),
                implementations: implementations(p.get("implementations"), "address"),
            }),
    }))
}

// ---------------------------------------------------------------------------
// Blockscout
// ---------------------------------------------------------------------------

/// The Blockscout instances by chain. A chain without one skips the channel.
pub const BLOCKSCOUT: [(u64, &str); 5] = [
    (1, "https://eth.blockscout.com"),
    (10, "https://explorer.optimism.io"),
    (8453, "https://base.blockscout.com"),
    (42_161, "https://arbitrum.blockscout.com"),
    (11_155_111, "https://eth-sepolia.blockscout.com"),
];

#[must_use]
pub fn blockscout_url(chain_id: u64, address: &str) -> Option<String> {
    BLOCKSCOUT
        .iter()
        .find(|(id, _)| *id == chain_id)
        .map(|(_, host)| format!("{host}/api/v2/smart-contracts/{address}"))
}

#[must_use]
pub fn blockscout(response: &HttpResponse) -> ChannelAnswer {
    let (code, body) = match status(response) {
        Ok(ok) => ok,
        Err(answer) => return answer,
    };
    let answer = json_object(body);
    match code {
        // An address without code; a 404 from a proxy has another body.
        404 if answer.as_ref().and_then(|a| text(a, "message")).as_deref() == Some("Not found") => {
            return ChannelAnswer::NotVerified;
        }
        403 => return ChannelAnswer::Unknown(crate::msg!(ChannelInstanceRefused)),
        200 => {}
        other => return ChannelAnswer::Unknown(crate::msg!(HttpStatus, status: count(other))),
    }
    let Some(answer) = answer else {
        return unreadable();
    };
    match answer.get("is_verified") {
        Some(Value::Bool(true)) => {}
        Some(Value::Bool(false)) => return ChannelAnswer::NotVerified,
        // A contract without sources: bytecode, and no `is_verified` at all.
        _ if answer
            .get("deployed_bytecode")
            .is_some_and(Value::is_string) =>
        {
            return ChannelAnswer::NotVerified;
        }
        _ => return unreadable(),
    }
    let (Some(lang), Some(compiler_version), Some(name)) = (
        text(&answer, "language"),
        text(&answer, "compiler_version"),
        text(&answer, "name"),
    ) else {
        return unreadable();
    };
    let language = language(&lang);
    let path = text(&answer, "file_path");
    let input = if language == Language::Solidity {
        blockscout_input(&answer, path.as_deref(), &name)
    } else {
        None
    };
    let full = answer.get("is_fully_verified") == Some(&Value::Bool(true));
    ChannelAnswer::Verified(Box::new(FoundSource {
        channel: SourceChannel::Blockscout,
        language,
        compiler_version,
        target: Target {
            path: path.or_else(|| Some(format!("{name}.sol"))),
            name,
        },
        input,
        abi: answer.get("abi").filter(|v| v.is_array()).cloned(),
        claim: if full { "full match" } else { "partial match" }.into(),
        // `proxy_type` and `implementations: [{ address_hash, name }]`
        proxy: text(&answer, "proxy_type").map(|kind| ProxyClaim {
            kind,
            implementations: implementations(answer.get("implementations"), "address_hash"),
        }),
    }))
}

fn blockscout_input(answer: &Map<String, Value>, path: Option<&str>, name: &str) -> Option<Value> {
    let main = text(answer, "source_code")?;
    let main_path = path.map_or_else(|| format!("{name}.sol"), str::to_owned);
    let mut sources = Map::new();
    sources.insert(main_path, json!({ "content": main }));
    for extra in answer
        .get("additional_sources")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let extra = extra.as_object()?;
        sources.insert(
            text(extra, "file_path")?,
            json!({ "content": text(extra, "source_code")? }),
        );
    }
    let mut settings = answer
        .get("compiler_settings")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_else(|| {
            let mut s = Map::new();
            s.insert(
                "optimizer".into(),
                json!({
                    "enabled": answer.get("optimization_enabled").and_then(Value::as_bool).unwrap_or(false),
                    "runs": answer.get("optimization_runs").and_then(Value::as_u64).unwrap_or(200),
                }),
            );
            s
        });
    if !settings.contains_key("evmVersion")
        && let Some(evm) =
            text(answer, "evm_version").filter(|v| !v.eq_ignore_ascii_case("default"))
    {
        settings.insert("evmVersion".into(), json!(evm));
    }
    Some(json!({ "language": "Solidity", "sources": sources, "settings": settings }))
}

// ---------------------------------------------------------------------------
// 4byte.sourcify.dev
// ---------------------------------------------------------------------------

pub const FOUR_BYTE: &str = "https://api.4byte.sourcify.dev/signature-database/v1/lookup";

#[must_use]
pub fn four_byte_url(selector: &str) -> String {
    format!("{FOUR_BYTE}?function={selector}&filter=true")
}

/// A text signature the database knows for a selector.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Candidate {
    pub signature: String,
    /// The database has seen it in a verified contract.
    pub seen_verified: bool,
}

/// The candidates, keeping only those that really hash to the selector.
///
/// # Errors
/// Why the database could not be read.
pub fn four_byte(
    response: &HttpResponse,
    selector: &str,
) -> Result<Vec<Candidate>, crate::inspect::msg::Msg> {
    let (code, body) = status(response).map_err(|a| match a {
        ChannelAnswer::Unknown(reason) => reason,
        _ => crate::msg!(ChannelNoAnswer),
    })?;
    if code != 200 {
        return Err(crate::msg!(HttpStatus, status: count(code)));
    }
    let answer = json_object(body).ok_or_else(|| crate::msg!(ChannelAnswerUnreadable))?;
    let list = answer
        .get("result")
        .and_then(|r| r.get("function"))
        .and_then(|f| f.get(selector))
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice);
    Ok(list
        .iter()
        .filter_map(|entry| {
            let signature = entry.get("name")?.as_str()?.to_owned();
            (super::abi::selector_of(&signature) == selector).then(|| Candidate {
                seen_verified: entry.get("hasVerifiedContract") == Some(&Value::Bool(true)),
                signature,
            })
        })
        .collect())
}

#[must_use]
pub fn is_release(found: &FoundSource) -> bool {
    release_version(&found.compiler_version).is_some()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(status: u16, body: &str) -> HttpResponse {
        HttpResponse::Ok {
            status,
            body: body.to_owned(),
        }
    }

    #[test]
    fn sourcify_real_answers() {
        let ChannelAnswer::Verified(found) =
            sourcify(&ok(200, include_str!("fixtures/sourcify_router.json")))
        else {
            panic!()
        };
        assert_eq!(found.channel, SourceChannel::Sourcify);
        assert_eq!(found.language, Language::Solidity);
        assert_eq!(found.compiler_version, "0.6.6+commit.6c089d02");
        assert_eq!(
            found.target,
            Target {
                path: Some("UniswapV2Router02.sol".into()),
                name: "UniswapV2Router02".into()
            }
        );
        assert_eq!(found.claim, "match");
        assert!(found.input.is_some() && found.abi.is_some());

        assert_eq!(
            sourcify(&ok(404, include_str!("fixtures/sourcify_404.json"))),
            ChannelAnswer::NotVerified
        );
        assert_eq!(
            sourcify(&ok(429, "")),
            ChannelAnswer::Unknown(crate::msg!(ChannelRateLimited))
        );
        assert_eq!(sourcify(&ok(200, "[]")), unreadable());
        assert!(matches!(
            sourcify(&HttpResponse::Failed { reason: "offline".into() }),
            ChannelAnswer::Unknown(r) if r.text() == "offline"
        ));
    }

    #[test]
    fn blockscout_real_answer_builds_an_input() {
        let ChannelAnswer::Verified(found) =
            blockscout(&ok(200, include_str!("fixtures/blockscout_router.json")))
        else {
            panic!()
        };
        assert_eq!(found.channel, SourceChannel::Blockscout);
        assert_eq!(found.compiler_version, "v0.6.6+commit.6c089d02");
        assert_eq!(
            found.target.path.as_deref(),
            Some("contracts/UniswapV2Router02.sol")
        );
        assert_eq!(found.claim, "full match");
        let input = found.input.unwrap();
        // The main file and the nine additional ones.
        assert_eq!(input["sources"].as_object().unwrap().len(), 10);
        assert_eq!(input["settings"]["optimizer"]["runs"], 999_999);
        assert!(
            input["settings"].get("evmVersion").is_none(),
            "default is left to solc"
        );
    }

    #[test]
    fn blockscout_not_verified_and_refusals() {
        assert_eq!(
            blockscout(&ok(404, r#"{"message":"Not found"}"#)),
            ChannelAnswer::NotVerified
        );
        assert_eq!(
            blockscout(&ok(200, r#"{"deployed_bytecode":"0x60"}"#)),
            ChannelAnswer::NotVerified
        );
        assert_eq!(
            blockscout(&ok(200, r#"{"is_verified":false}"#)),
            ChannelAnswer::NotVerified
        );
        assert!(matches!(
            blockscout(&ok(404, "<html>")),
            ChannelAnswer::Unknown(_)
        ));
        assert!(matches!(
            blockscout(&ok(403, "")),
            ChannelAnswer::Unknown(_)
        ));
        assert_eq!(blockscout_url(56, "0x00"), None);
    }

    #[test]
    fn four_byte_candidates_are_rechecked() {
        let candidates = four_byte(
            &ok(200, include_str!("fixtures/four_byte.json")),
            "0x38ed1739",
        )
        .unwrap();
        assert_eq!(
            candidates,
            vec![Candidate {
                signature: "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)"
                    .into(),
                seen_verified: true
            }]
        );
        // A server answer that does not hash to the selector is dropped.
        let lying = r#"{"ok":true,"result":{"function":{"0x38ed1739":[{"name":"drain(address)","hasVerifiedContract":true}]}}}"#;
        assert!(four_byte(&ok(200, lying), "0x38ed1739").unwrap().is_empty());
        assert!(four_byte(&ok(500, ""), "0x38ed1739").is_err());
    }
}
