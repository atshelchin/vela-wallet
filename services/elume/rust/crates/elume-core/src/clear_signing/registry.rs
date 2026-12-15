//! Finding a request's descriptor (`resolver.ts`, `github-registry-*.ts`):
//! the registry's prebuilt indexes map `eip155:<chain>:<address>` to a file;
//! a file may `includes` another, merged in. With no registry descriptor, an
//! ERC-20 `transfer` / `approve` selector gets the bundled ERC-20 template
//! (Elume's rule; the reference applies it only to listed tokens), and the
//! report says so.

use std::collections::{HashMap, HashSet};

use serde_json::{Map, Value, json};

use super::{Registry, Tx, TypedData, Warning, eip712, value, warn};

/// The registry repository, on GitHub's raw host.
pub const REGISTRY: &str =
    "https://raw.githubusercontent.com/ethereum/clear-signing-erc7730-registry/master";
pub const CALLDATA_INDEX: &str = "index.calldata.json";
pub const EIP712_INDEX: &str = "index.eip712.json";

/// By encoded primary type: each descriptor path and the field paths it formats.
pub type TypedEntries = HashMap<String, Vec<(String, Vec<String>)>>;

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Index {
    pub calldata: HashMap<String, String>,
    /// key → primaryType → [(path, encodeType hashes)]
    pub typed: HashMap<String, TypedEntries>,
}

impl Index {
    /// Parses the two prebuilt index files.
    ///
    /// # Errors
    /// When either does not have the registry's shape.
    pub fn parse(calldata: &Value, typed: &Value) -> Result<Self, String> {
        let calldata = calldata
            .as_object()
            .ok_or("the calldata index is not an object")?
            .iter()
            .filter_map(|(k, v)| Some((k.to_ascii_lowercase(), v.as_str()?.to_owned())))
            .collect();
        let typed = typed
            .as_object()
            .ok_or("the EIP-712 index is not an object")?
            .iter()
            .filter_map(|(key, by_type)| {
                let by_type = by_type
                    .as_object()?
                    .iter()
                    .map(|(primary, entries)| {
                        let entries = entries
                            .as_array()
                            .into_iter()
                            .flatten()
                            .filter_map(|e| {
                                let path = e.get("path")?.as_str()?.to_owned();
                                let hashes = e
                                    .get("encodeTypeHashes")?
                                    .as_array()?
                                    .iter()
                                    .filter_map(|h| h.as_str().map(str::to_ascii_lowercase))
                                    .collect();
                                Some((path, hashes))
                            })
                            .collect();
                        (primary.clone(), entries)
                    })
                    .collect();
                Some((key.to_ascii_lowercase(), by_type))
            })
            .collect();
        Ok(Self { calldata, typed })
    }
}

fn key(chain_id: u64, address: &str) -> String {
    format!("eip155:{chain_id}:{}", address.trim().to_ascii_lowercase())
}

/// Where the descriptor that rendered a request came from.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum DescriptorSource {
    /// A registry file (after its `includes` chain): `path` is the file the
    /// index named, `bound_via_implementation` when matched through a proxy's
    /// implementation address.
    Registry {
        path: String,
        bound_via_implementation: bool,
    },
    /// The bundled ERC-20 template, applied because the selector is ERC-20's.
    Erc20Template,
}

pub enum Resolution {
    Found {
        descriptor: Value,
        source: DescriptorSource,
    },
    Missing(Warning),
}

fn missing(chain_id: Option<u64>, address: Option<&str>) -> Resolution {
    Resolution::Missing(warn(
        "NO_DESCRIPTOR",
        format!(
            "No descriptor found for chain {} and address {}",
            chain_id.map_or_else(|| "undefined".into(), |c| c.to_string()),
            address.unwrap_or("undefined")
        ),
    ))
}

/// The calldata descriptor for `tx` (or its proxy's `implementation`).
///
/// # Errors
/// When a registry file cannot be fetched.
pub async fn resolve_calldata(
    index: &Index,
    registry: &dyn Registry,
    tx: &Tx,
    implementation: Option<&str>,
    use_erc20_template: bool,
) -> Result<Resolution, String> {
    let direct = index
        .calldata
        .get(&key(tx.chain_id, &tx.to))
        .map(|p| (p, false));
    let via =
        implementation.and_then(|i| index.calldata.get(&key(tx.chain_id, i)).map(|p| (p, true)));
    if let Some((path, bound_via_implementation)) = direct.or(via) {
        return Ok(match with_includes(registry, path).await? {
            Ok(descriptor) => Resolution::Found {
                descriptor,
                source: DescriptorSource::Registry {
                    path: path.clone(),
                    bound_via_implementation,
                },
            },
            Err(warning) => Resolution::Missing(warning),
        });
    }
    if let Some(selector) = tx.data.get(..4).filter(|_| use_erc20_template)
        && ERC20_SELECTORS.contains(&selector)
    {
        return Ok(Resolution::Found {
            descriptor: erc20_template(tx.chain_id, &tx.to),
            source: DescriptorSource::Erc20Template,
        });
    }
    Ok(missing(Some(tx.chain_id), Some(&tx.to)))
}

/// The typed-data descriptor: by domain, primary type, and `encodeType` hash.
///
/// # Errors
/// When a registry file cannot be fetched.
pub async fn resolve_typed_data(
    index: &Index,
    registry: &dyn Registry,
    typed: &TypedData,
) -> Result<Resolution, String> {
    let chain_id = typed.domain.get("chainId").and_then(value::chain_id);
    let contract = typed
        .domain
        .get("verifyingContract")
        .and_then(Value::as_str);
    let (Some(chain_id), Some(contract)) = (chain_id, contract) else {
        return Ok(missing(chain_id, contract));
    };
    let entries = index
        .typed
        .get(&key(chain_id, contract))
        .and_then(|by_type| by_type.get(&typed.primary_type));
    let Some(entries) = entries.filter(|e| !e.is_empty()) else {
        return Ok(missing(Some(chain_id), Some(contract)));
    };
    let Some(encode_type) = eip712::encode_type(&typed.primary_type, &typed.types) else {
        return Ok(missing(Some(chain_id), Some(contract)));
    };
    let hash = value::hex(&value::keccak(encode_type.as_bytes()));
    let Some((path, _)) = entries.iter().find(|(_, hashes)| hashes.contains(&hash)) else {
        return Ok(missing(Some(chain_id), Some(contract)));
    };
    Ok(match with_includes(registry, path).await? {
        Ok(descriptor) => Resolution::Found {
            descriptor,
            source: DescriptorSource::Registry {
                path: path.clone(),
                bound_via_implementation: false,
            },
        },
        Err(warning) => Resolution::Missing(warning),
    })
}

/// The descriptor at `path` with its `includes` chain merged in.
pub(crate) async fn with_includes(
    registry: &dyn Registry,
    path: &str,
) -> Result<Result<Value, Warning>, String> {
    let mut chain = Vec::new();
    let mut visited = HashSet::new();
    let mut current = path.to_owned();
    loop {
        if !visited.insert(current.clone()) {
            return Ok(Err(warn(
                "CYCLIC_INCLUDES",
                format!("Cyclic includes detected for descriptor path '{current}'"),
            )));
        }
        let descriptor = registry
            .fetch(&current)
            .await?
            .ok_or_else(|| format!("HTTP 404 fetching {current}"))?;
        let includes = descriptor
            .get("includes")
            .and_then(Value::as_str)
            .map(str::to_owned);
        chain.push(descriptor);
        match includes {
            Some(includes) => current = include_path(&current, &includes),
            None => break,
        }
    }
    // Merge from the innermost include outwards.
    let mut merged = chain.pop().unwrap_or(Value::Null);
    while let Some(including) = chain.pop() {
        merged = merge_descriptors(&including, &merged);
    }
    Ok(Ok(merged))
}

/// `includes` relative to the including file's directory; `..` past the root is dropped.
#[must_use]
pub fn include_path(base: &str, includes: &str) -> String {
    let base_dir: Vec<&str> = base.split('/').collect();
    let mut out: Vec<&str> = Vec::new();
    for segment in base_dir[..base_dir.len().saturating_sub(1)]
        .iter()
        .copied()
        .chain(includes.split('/'))
    {
        match segment {
            "" | "." => {}
            ".." => {
                out.pop();
            }
            s => out.push(s),
        }
    }
    out.join("/")
}

fn deep_merge(including: &Map<String, Value>, included: &Map<String, Value>) -> Map<String, Value> {
    let mut result = included.clone();
    for (k, v) in including {
        let merged = match (v, result.get(k)) {
            (Value::Object(a), Some(Value::Object(b))) => Value::Object(deep_merge(a, b)),
            _ => v.clone(),
        };
        result.insert(k.clone(), merged);
    }
    result
}

/// The ERC-7730 merge: the including descriptor wins key by key; a format's
/// `fields` merge by `path`; `includes` itself is dropped.
#[must_use]
pub fn merge_descriptors(including: &Value, included: &Value) -> Value {
    let (Some(including), Some(included)) = (including.as_object(), included.as_object()) else {
        return including.clone();
    };
    let mut result = included.clone();
    for (key, value) in including {
        if key == "includes" {
            continue;
        }
        let merged = match (key.as_str(), value, included.get(key)) {
            ("display", Value::Object(a), Some(Value::Object(b))) => {
                Value::Object(merge_display(a, b))
            }
            (_, Value::Object(a), Some(Value::Object(b))) => Value::Object(deep_merge(a, b)),
            _ => value.clone(),
        };
        result.insert(key.clone(), merged);
    }
    Value::Object(result)
}

fn merge_display(
    including: &Map<String, Value>,
    included: &Map<String, Value>,
) -> Map<String, Value> {
    let mut result = included.clone();
    for (key, value) in including {
        let merged = match (key.as_str(), value, included.get(key)) {
            ("formats", Value::Object(a), Some(Value::Object(b))) => {
                let mut formats = b.clone();
                for (selector, format) in a {
                    let merged = match (format, b.get(selector)) {
                        (Value::Object(x), Some(Value::Object(y))) => {
                            Value::Object(merge_format(x, y))
                        }
                        _ => format.clone(),
                    };
                    formats.insert(selector.clone(), merged);
                }
                Value::Object(formats)
            }
            (_, Value::Object(a), Some(Value::Object(b))) => Value::Object(deep_merge(a, b)),
            _ => value.clone(),
        };
        result.insert(key.clone(), merged);
    }
    result
}

fn merge_format(
    including: &Map<String, Value>,
    included: &Map<String, Value>,
) -> Map<String, Value> {
    let mut result = included.clone();
    for (key, value) in including {
        let merged = match (key.as_str(), value, included.get(key)) {
            ("fields", Value::Array(a), Some(Value::Array(b))) => {
                let mut fields = b.clone();
                for field in a {
                    let path = field.get("path");
                    match fields.iter().position(|f| f.get("path") == path) {
                        Some(i) => {
                            fields[i] = match (field, &fields[i]) {
                                (Value::Object(x), Value::Object(y)) => {
                                    Value::Object(deep_merge(x, y))
                                }
                                _ => field.clone(),
                            };
                        }
                        None => fields.push(field.clone()),
                    }
                }
                Value::Array(fields)
            }
            (_, Value::Object(a), Some(Value::Object(b))) => Value::Object(deep_merge(a, b)),
            _ => value.clone(),
        };
        result.insert(key.clone(), merged);
    }
    result
}

/// `transfer(address,uint256)`, `approve(address,uint256)`.
const ERC20_SELECTORS: [&[u8]; 2] = [&[0xa9, 0x05, 0x9c, 0xbb], &[0x09, 0x5e, 0xa7, 0xb3]];

/// The registry's `ercs/calldata-erc20-tokens.json`, as the reference bundles
/// it, bound to this one deployment.
#[must_use]
pub fn erc20_template(chain_id: u64, address: &str) -> Value {
    json!({
        "context": { "contract": { "deployments": [{ "chainId": chain_id, "address": address }] } },
        "display": { "formats": {
            "transfer(address _to, uint256 _value)": {
                "intent": "Send",
                "fields": [
                    { "path": "_value", "label": "Amount", "format": "tokenAmount", "params": { "tokenPath": "@.to" }, "visible": "always" },
                    { "path": "_to", "label": "To", "format": "addressName", "params": { "types": ["eoa"], "sources": ["local", "ens"] }, "visible": "always" }
                ]
            },
            "approve(address _spender, uint256 _value)": {
                "intent": "Approve",
                "fields": [
                    { "path": "_spender", "label": "Spender", "format": "addressName", "params": { "types": ["eoa", "contract"] }, "visible": "always" },
                    { "path": "_value", "label": "Amount", "format": "tokenAmount", "params": {
                        "tokenPath": "@.to",
                        "threshold": "0x8000000000000000000000000000000000000000000000000000000000000000"
                    }, "visible": "always" }
                ]
            }
        } }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn include_paths() {
        assert_eq!(
            include_path("registry/a/calldata-x.json", "../../ercs/erc20.json"),
            "ercs/erc20.json"
        );
        assert_eq!(
            include_path("registry/a/calldata-x.json", "common.json"),
            "registry/a/common.json"
        );
        assert_eq!(include_path("x.json", "../../../y.json"), "y.json");
    }

    #[test]
    fn merging_fields_by_path() {
        let included = json!({ "metadata": { "owner": "A", "info": { "url": "u" } }, "display": { "formats": { "f()": { "intent": "Old", "fields": [{ "path": "a", "label": "A" }, { "path": "b", "label": "B" }] } } } });
        let including = json!({ "includes": "x.json", "metadata": { "owner": "B" }, "display": { "formats": { "f()": { "fields": [{ "path": "b", "label": "B2" }, { "path": "c", "label": "C" }] } } } });
        let merged = merge_descriptors(&including, &included);
        assert!(merged.get("includes").is_none());
        assert_eq!(
            merged["metadata"],
            json!({ "owner": "B", "info": { "url": "u" } })
        );
        let fields = &merged["display"]["formats"]["f()"]["fields"];
        assert_eq!(
            fields,
            &json!([{ "path": "a", "label": "A" }, { "path": "b", "label": "B2" }, { "path": "c", "label": "C" }])
        );
        assert_eq!(merged["display"]["formats"]["f()"]["intent"], "Old");
    }
}
