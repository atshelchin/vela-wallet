//! The parsers of each list format. Fetched files are untrusted data: every
//! field read is checked, text is capped, and an entry that does not read
//! is skipped (counted), never guessed.

use serde_json::Value;

use super::ListEntry;

const MAX_TOKENS: usize = 10_000;

fn is_address(s: &str) -> bool {
    s.len() == 42 && s.starts_with("0x") && s[2..].bytes().all(|b| b.is_ascii_hexdigit())
}

fn text(v: Option<&Value>, max: usize) -> Option<String> {
    let s = v?.as_str()?.trim();
    (!s.is_empty()).then(|| s.chars().take(max).collect())
}

fn object<'a>(v: &'a Value, what: &str) -> Result<&'a serde_json::Map<String, Value>, String> {
    v.as_object()
        .ok_or_else(|| format!("{what} is not an object"))
}

/// A Uniswap Token Lists file: its tokens, how many entries were skipped,
/// and the list's own `name vX.Y.Z`.
///
/// # Errors
/// When the file is not a token list.
pub fn parse_token_list(v: &Value) -> Result<(Vec<ListEntry>, u32, String), String> {
    let list = object(v, "the list")?;
    let name = text(list.get("name"), 60).ok_or("the list has no name")?;
    let version = list
        .get("version")
        .and_then(Value::as_object)
        .and_then(|o| {
            Some(format!(
                "v{}.{}.{}",
                o.get("major")?.as_u64()?,
                o.get("minor")?.as_u64()?,
                o.get("patch")?.as_u64()?
            ))
        })
        .ok_or("the list has no version")?;
    let tokens = list
        .get("tokens")
        .and_then(Value::as_array)
        .ok_or("the list has no tokens array")?;
    if tokens.len() > MAX_TOKENS {
        return Err(format!("the list has more than {MAX_TOKENS} tokens"));
    }
    let mut out: Vec<ListEntry> = Vec::new();
    let mut skipped = 0u32;
    for t in tokens {
        let Some(t) = t.as_object() else {
            return Err("a token is not an object".into());
        };
        let chain = t.get("chainId").and_then(Value::as_u64).filter(|c| *c > 0);
        let address = t
            .get("address")
            .and_then(Value::as_str)
            .filter(|a| is_address(a));
        let decimals = t
            .get("decimals")
            .and_then(Value::as_u64)
            .and_then(|d| u8::try_from(d).ok());
        let (Some(chain), Some(address), Some(decimals)) = (chain, address, decimals) else {
            skipped += 1;
            continue;
        };
        let address = address.to_ascii_lowercase();
        if out
            .iter()
            .any(|e| e.chain == Some(chain) && e.address == address)
        {
            continue;
        }
        let symbol = text(t.get("symbol"), 20);
        out.push(ListEntry {
            chain: Some(chain),
            label: text(t.get("name"), 60)
                .or_else(|| symbol.clone())
                .unwrap_or_else(|| "token".into()),
            address,
            symbol,
            decimals: Some(decimals),
            logo: text(t.get("logoURI"), 300).filter(|u| u.starts_with("https://")),
        });
    }
    Ok((out, skipped, format!("{name} {version}")))
}

/// A safe-deployments asset file: for each chain asked about (none: every
/// chain it names), the addresses its `networkAddresses` names (one
/// deployment type, or several).
///
/// # Errors
/// When the file has no contract name, version or deployments.
pub fn parse_safe(v: &Value, chains: &[u64]) -> Result<Vec<ListEntry>, String> {
    let file = object(v, "the file")?;
    let name = text(file.get("contractName"), 40);
    let version = text(file.get("version"), 20);
    let (Some(name), Some(version)) = (name, version) else {
        return Err("the file has no contract name or version".into());
    };
    let deployments = object(
        file.get("deployments").unwrap_or(&Value::Null),
        "deployments",
    )?;
    let networks = object(
        file.get("networkAddresses").unwrap_or(&Value::Null),
        "networkAddresses",
    )?;
    let every: Vec<u64> = networks.keys().filter_map(|k| k.parse().ok()).collect();
    let chains = if chains.is_empty() {
        &every[..]
    } else {
        chains
    };
    let mut out = Vec::new();
    for chain in chains {
        let types: Vec<&str> = match networks.get(&chain.to_string()) {
            Some(Value::String(t)) => vec![t.as_str()],
            Some(Value::Array(ts)) => ts.iter().filter_map(Value::as_str).collect(),
            _ => Vec::new(),
        };
        for t in types {
            let Some(address) = deployments
                .get(t)
                .and_then(|d| d.get("address"))
                .and_then(Value::as_str)
                .filter(|a| is_address(a))
            else {
                continue;
            };
            out.push(ListEntry {
                chain: Some(*chain),
                address: address.to_ascii_lowercase(),
                label: format!("{name} v{version}"),
                symbol: None,
                decimals: None,
                logo: None,
            });
        }
    }
    Ok(out)
}

/// A Uniswap/contracts deployments file of one chain: the contracts of
/// `latest` only.
///
/// # Errors
/// When the file is for another chain or has no `latest`.
pub fn parse_uniswap(v: &Value, chain: u64) -> Result<Vec<ListEntry>, String> {
    let file = object(v, "the file")?;
    let stated = match file.get("chainId") {
        Some(Value::String(s)) => s.parse::<u64>().ok(),
        Some(Value::Number(n)) => n.as_u64(),
        _ => None,
    };
    if stated != Some(chain) {
        return Err("the file is for another chain".into());
    }
    let latest = object(file.get("latest").unwrap_or(&Value::Null), "latest")?;
    Ok(latest
        .iter()
        .filter_map(|(name, d)| {
            let address = d.get("address")?.as_str().filter(|a| is_address(a))?;
            Some(ListEntry {
                chain: Some(chain),
                address: address.to_ascii_lowercase(),
                label: name.chars().take(60).collect(),
                symbol: None,
                decimals: None,
                logo: None,
            })
        })
        .collect())
}

/// A plain array of addresses, every chain. Entries that are not EVM
/// addresses (TRON addresses in OFAC's USDT file) are skipped and counted.
///
/// # Errors
/// When the file is not an array.
pub fn parse_address_array(v: &Value, label: &str) -> Result<(Vec<ListEntry>, u32), String> {
    let items = v.as_array().ok_or("the file is not an array")?;
    let mut skipped = 0;
    let mut out = Vec::new();
    for a in items {
        match a.as_str().filter(|a| is_address(a)) {
            Some(a) => out.push(ListEntry {
                chain: None,
                address: a.to_ascii_lowercase(),
                label: label.into(),
                symbol: None,
                decimals: None,
                logo: None,
            }),
            None => skipped += 1,
        }
    }
    Ok((out, skipped))
}
