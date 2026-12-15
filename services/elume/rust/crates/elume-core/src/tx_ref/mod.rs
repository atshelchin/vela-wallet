//! A transaction named by its hash or by a link to it: what the input is,
//! before any lookup. A lone 32-byte hash, or one URL, is read here; text
//! around it is not (a hash inside prose is not taken).
//!
//! The network comes from the link only by exact host ([`hosts`]); a site
//! Elume does not know gives the hash, never the network. A test network
//! Elume does not run, a user operation's link and a Safe transaction's are
//! refused by name: a lookup on another network would answer about another
//! transaction, or about none.

mod hosts;
#[cfg(test)]
mod tests;

use facet::Facet;
use serde::{Deserialize, Serialize};

use hosts::{HOSTS, Host, Multi};

/// A transaction to look up.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TxRef {
    /// `0x` and 64 lowercase hex digits.
    pub hash: String,
    /// The network the link names; `None`: a bare hash, or a link that
    /// names none Elume takes.
    pub chain_id: Option<u64>,
    /// The link's host (lowercase, without `www.`); `None`: a bare hash.
    pub host: Option<String>,
    /// A link whose network is not taken from it, and why.
    pub chain_not_taken: Option<ChainNotTaken>,
    /// An Etherscan-family host: its `/tx/` page also shows user operations
    /// by their hash, so a hash not found there may be one.
    pub may_be_user_operation: bool,
}

/// Why a link's network is not taken from it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ChainNotTaken {
    /// The site's links name no network (blockscan, Tenderly without one).
    NoneInLink,
    /// A site Elume does not know: its network is never guessed.
    UnknownHost,
    /// The site names a network Elume does not know by that name.
    UnknownName { name: String },
}

/// A link that is not looked up, and why.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum LinkRefusal {
    /// A test network Elume does not run (never its mainnet instead).
    Testnet { host: String, network: String },
    /// An ERC-4337 user operation's page: its hash is not a transaction's.
    UserOperation { host: String },
    /// A Safe transaction (its hash is Safe's, not the chain's).
    SafeTransaction { host: String },
    /// A network, by its chain ID, that Elume does not run.
    NetworkNotRun { host: String, chain_id: u64 },
    /// A known explorer's page that is not a transaction's.
    NotATransaction { host: String },
}

/// What the input is.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Parsed {
    Tx(TxRef),
    Refused(LinkRefusal),
}

/// A lone transaction hash or one link; `None`: neither (a request, prose).
#[must_use]
pub fn parse(text: &str) -> Option<Parsed> {
    let text = text.trim();
    // A JSON string holding it, as a page may copy it.
    let text = text
        .strip_prefix('"')
        .and_then(|t| t.strip_suffix('"'))
        .map_or(text, str::trim);
    if let Some(hash) = lone_hash(text) {
        return Some(Parsed::Tx(TxRef {
            hash,
            chain_id: None,
            host: None,
            chain_not_taken: None,
            may_be_user_operation: false,
        }));
    }
    if text.chars().any(char::is_whitespace) {
        return None;
    }
    link(text)
}

/// `0x` and 64 hex digits (or the 64 alone), lowercase.
fn lone_hash(text: &str) -> Option<String> {
    let digits = text
        .strip_prefix("0x")
        .or_else(|| text.strip_prefix("0X"))
        .unwrap_or(text);
    (digits.len() == 64 && digits.bytes().all(|b| b.is_ascii_hexdigit()))
        .then(|| format!("0x{}", digits.to_ascii_lowercase()))
}

/// `0x` and 64 hex digits exactly, lowercase.
fn hash_of(segment: &str) -> Option<String> {
    segment
        .strip_prefix("0x")
        .or_else(|| segment.strip_prefix("0X"))
        .filter(|d| d.len() == 64 && d.bytes().all(|b| b.is_ascii_hexdigit()))
        .map(|d| format!("0x{}", d.to_ascii_lowercase()))
}

/// A URL's parts: host, path segments, query pairs.
struct Url<'a> {
    host: String,
    segments: Vec<&'a str>,
    query: Vec<(&'a str, &'a str)>,
}

fn url(text: &str) -> Option<Url<'_>> {
    let rest = text
        .strip_prefix("https://")
        .or_else(|| text.strip_prefix("http://"))
        .or_else(|| {
            text.get(..8)
                .filter(|p| p.eq_ignore_ascii_case("https://"))
                .map(|_| &text[8..])
        })
        .unwrap_or(text);
    let end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let authority = &rest[..end];
    let after = &rest[end..];
    let host = authority.rsplit('@').next()?.split(':').next()?;
    let host = host.to_ascii_lowercase();
    let host = host.strip_prefix("www.").unwrap_or(&host).to_owned();
    // A host has a dot, and only a host's characters.
    if !host.contains('.')
        || host.starts_with('.')
        || !host
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-'))
    {
        return None;
    }
    let after = after.split('#').next().unwrap_or_default();
    let (path, query) = after.split_once('?').unwrap_or((after, ""));
    Some(Url {
        host,
        segments: path.split('/').filter(|s| !s.is_empty()).collect(),
        query: query
            .split('&')
            .filter_map(|kv| kv.split_once('='))
            .collect(),
    })
}

fn link(text: &str) -> Option<Parsed> {
    let u = url(text)?;
    let known = HOSTS.iter().find(|(h, _)| *h == u.host).map(|(_, k)| *k);
    let tx = |hash: String, chain_id: Option<u64>, why: Option<ChainNotTaken>| {
        Some(Parsed::Tx(TxRef {
            hash,
            chain_id,
            may_be_user_operation: chain_id.is_some()
                && hosts::ETHERSCAN_FAMILY.contains(&u.host.as_str()),
            host: Some(u.host.clone()),
            chain_not_taken: why,
        }))
    };
    let refuse = |r: LinkRefusal| Some(Parsed::Refused(r));
    let host = || u.host.clone();
    let Some(kind) = known else {
        // A site Elume does not know: its one hash, never its network.
        let mut found: Vec<String> = u
            .segments
            .iter()
            .copied()
            .chain(u.query.iter().map(|(_, v)| *v))
            .filter_map(hash_of)
            .collect();
        found.dedup();
        return match found.as_slice() {
            [one] => tx(one.clone(), None, Some(ChainNotTaken::UnknownHost)),
            _ => None,
        };
    };
    match kind {
        Host::Safe => refuse(LinkRefusal::SafeTransaction { host: host() }),
        Host::UserOps => refuse(LinkRefusal::UserOperation { host: host() }),
        Host::Testnet(network) => refuse(LinkRefusal::Testnet {
            host: host(),
            network: network.to_owned(),
        }),
        Host::NoChain => match tx_position(&u) {
            Some(Position::Tx(h)) => tx(h, None, Some(ChainNotTaken::NoneInLink)),
            Some(Position::UserOp) => refuse(LinkRefusal::UserOperation { host: host() }),
            None => refuse(LinkRefusal::NotATransaction { host: host() }),
        },
        Host::Chain(id) => match tx_position(&u) {
            Some(Position::Tx(h)) => tx(h, Some(id), None),
            Some(Position::UserOp) => refuse(LinkRefusal::UserOperation { host: host() }),
            None => refuse(LinkRefusal::NotATransaction { host: host() }),
        },
        Host::Multi(m) => multi(&u, m),
    }
}

/// Where a transaction's hash is in an explorer's link.
enum Position {
    Tx(String),
    /// Blockscout's `/op/<hash>`: a user operation.
    UserOp,
}

/// `/tx/<hash>[/…]`, Tempo's `/receipt/<hash>`, Blockscout's `/op/<hash>`,
/// and Etherscan's tools that take the hash in the query (`/vmtrace`,
/// `/inputdatadecoder`, `/getRawTx`).
fn tx_position(u: &Url) -> Option<Position> {
    for w in u.segments.windows(2) {
        match (w[0], hash_of(w[1])) {
            ("tx" | "receipt", Some(h)) => return Some(Position::Tx(h)),
            ("op", Some(_)) => return Some(Position::UserOp),
            _ => {}
        }
    }
    let tool = u.segments.last().copied().unwrap_or_default();
    if ["vmtrace", "inputdatadecoder", "getrawtx", "tx-decoder"]
        .contains(&tool.to_ascii_lowercase().as_str())
    {
        return u
            .query
            .iter()
            .find(|(k, _)| matches!(k.to_ascii_lowercase().as_str(), "txhash" | "tx" | "hash"))
            .and_then(|(_, v)| hash_of(v))
            .map(Position::Tx);
    }
    None
}

/// The segment after `tx`, and the one before it (the network's name, for
/// the sites that put it there).
fn around_tx<'a>(u: &Url<'a>) -> Option<(usize, String)> {
    u.segments
        .windows(2)
        .position(|w| w[0] == "tx" && hash_of(w[1]).is_some())
        .and_then(|i| Some((i, hash_of(u.segments[i + 1])?)))
}

fn named(table: &[(&str, u64)], name: &str) -> Option<u64> {
    let name = name.to_ascii_lowercase();
    table.iter().find(|(n, _)| *n == name).map(|(_, id)| *id)
}

fn multi(u: &Url, m: Multi) -> Option<Parsed> {
    let host = u.host.clone();
    let tx = |hash: String, chain_id: Option<u64>, why: Option<ChainNotTaken>| {
        Some(Parsed::Tx(TxRef {
            hash,
            chain_id,
            host: Some(host.clone()),
            chain_not_taken: why,
            may_be_user_operation: false,
        }))
    };
    let unknown = |name: &str| {
        Some(ChainNotTaken::UnknownName {
            name: name.to_owned(),
        })
    };
    let not_tx = || {
        Some(Parsed::Refused(LinkRefusal::NotATransaction {
            host: host.clone(),
        }))
    };
    match m {
        // `/[lang/]{slug}[/evm]/tx/<hash>`.
        Multi::OkLink => {
            let Some((i, hash)) = around_tx(u) else {
                return not_tx();
            };
            let mut k = i;
            if k > 0 && u.segments[k - 1] == "evm" {
                k -= 1;
            }
            let slug = if k > 0 { u.segments[k - 1] } else { "" };
            if let Some((_, network)) = hosts::OKLINK_TESTNETS
                .iter()
                .find(|(n, _)| n.eq_ignore_ascii_case(slug))
            {
                return Some(Parsed::Refused(LinkRefusal::Testnet {
                    host: host.clone(),
                    network: (*network).to_owned(),
                }));
            }
            match named(hosts::OKLINK, slug) {
                Some(id) => tx(hash, Some(id), None),
                None => tx(hash, None, unknown(slug)),
            }
        }
        // `/[lang/]explorer/{slug}/tx/<hash>`.
        Multi::OkxWeb3 => {
            let Some((i, hash)) = around_tx(u) else {
                return not_tx();
            };
            let slug = if i > 0 { u.segments[i - 1] } else { "" };
            if let Some((_, network)) = hosts::OKLINK_TESTNETS
                .iter()
                .find(|(n, _)| n.eq_ignore_ascii_case(slug))
            {
                return Some(Parsed::Refused(LinkRefusal::Testnet {
                    host: host.clone(),
                    network: (*network).to_owned(),
                }));
            }
            match named(hosts::OKX_WEB3, slug) {
                Some(id) => tx(hash, Some(id), None),
                None => tx(hash, None, unknown(slug)),
            }
        }
        // `/chain/{id}/tx/<hash>`: a number Elume runs; a name is not taken.
        Multi::BlockscoutHub => {
            let Some((i, hash)) = around_tx(u) else {
                return not_tx();
            };
            let name = if i >= 2 && u.segments[i - 2] == "chain" {
                u.segments[i - 1]
            } else {
                ""
            };
            match name.parse::<u64>() {
                Ok(id) if crate::simulate::chains::network(id).is_some() => {
                    tx(hash, Some(id), None)
                }
                Ok(id) => Some(Parsed::Refused(LinkRefusal::NetworkNotRun {
                    host: host.clone(),
                    chain_id: id,
                })),
                Err(_) if name.is_empty() => tx(hash, None, Some(ChainNotTaken::NoneInLink)),
                Err(_) => tx(hash, None, unknown(name)),
            }
        }
        // The C-Chain, unless `?chainid=` names another Avalanche L1.
        Multi::Snowtrace => {
            let Some((_, hash)) = around_tx(u) else {
                return not_tx();
            };
            match u
                .query
                .iter()
                .find(|(k, _)| k.eq_ignore_ascii_case("chainid"))
                .map(|(_, v)| v.parse::<u64>())
            {
                None | Some(Ok(43_114)) => tx(hash, Some(43_114), None),
                Some(Ok(id)) => Some(Parsed::Refused(LinkRefusal::NetworkNotRun {
                    host: host.clone(),
                    chain_id: id,
                })),
                Some(Err(_)) => not_tx(),
            }
        }
        // `/explorer/{mainnet|fuji}/c-chain/tx/<hash>`.
        Multi::AvaxBuild => {
            let Some((i, hash)) = around_tx(u) else {
                return not_tx();
            };
            match (
                u.segments.get(1).copied(),
                i.checked_sub(1).map(|k| u.segments[k]),
            ) {
                (Some("mainnet"), Some("c-chain")) => tx(hash, Some(43_114), None),
                (Some("fuji"), _) => Some(Parsed::Refused(LinkRefusal::Testnet {
                    host: host.clone(),
                    network: "Avalanche Fuji".into(),
                })),
                (_, Some(name)) => tx(hash, None, unknown(name)),
                _ => tx(hash, None, Some(ChainNotTaken::NoneInLink)),
            }
        }
        // `/[org/project/]tx/{slug or id}/<hash>[/…]`, or `/tx/<hash>`.
        Multi::Tenderly => {
            if let Some((_, hash)) = around_tx(u) {
                return tx(hash, None, Some(ChainNotTaken::NoneInLink));
            }
            let Some(i) = u.segments.iter().position(|s| *s == "tx") else {
                return not_tx();
            };
            let (Some(name), Some(hash)) = (
                u.segments.get(i + 1),
                u.segments.get(i + 2).and_then(|s| hash_of(s)),
            ) else {
                return not_tx();
            };
            match name.parse::<u64>() {
                Ok(id) if crate::simulate::chains::network(id).is_some() => {
                    tx(hash, Some(id), None)
                }
                Ok(id) => Some(Parsed::Refused(LinkRefusal::NetworkNotRun {
                    host: host.clone(),
                    chain_id: id,
                })),
                Err(_) => match named(hosts::TENDERLY, name) {
                    Some(id) => tx(hash, Some(id), None),
                    None => tx(hash, None, unknown(name)),
                },
            }
        }
        // `/[phalcon/]explorer/tx/{slug}/<hash>`.
        Multi::Phalcon => slug_then_hash(u, "tx", hosts::PHALCON, &host),
        // `/trace/{slug}/<hash>`.
        Multi::OpenChain => slug_then_hash(u, "trace", hosts::OPENCHAIN, &host),
        // `/{mainnet|…}/tx/<hash>`.
        Multi::CeloExplorer => {
            let Some((i, hash)) = around_tx(u) else {
                return not_tx();
            };
            match i.checked_sub(1).map(|k| u.segments[k]) {
                Some("mainnet") | None => tx(hash, Some(42_220), None),
                Some(name @ ("alfajores" | "baklava")) => {
                    Some(Parsed::Refused(LinkRefusal::Testnet {
                        host: host.clone(),
                        network: format!("Celo {}{}", name[..1].to_uppercase(), &name[1..]),
                    }))
                }
                Some(name) => tx(hash, None, unknown(name)),
            }
        }
    }
}

/// `/…/{word}/{slug}/<hash>`: the slug from `table`, else not taken.
fn slug_then_hash(u: &Url, word: &str, table: &[(&str, u64)], host: &str) -> Option<Parsed> {
    let i = u.segments.iter().position(|s| *s == word);
    let (name, hash) = match i {
        Some(i) => match (
            u.segments.get(i + 1),
            u.segments.get(i + 2).and_then(|s| hash_of(s)),
        ) {
            (Some(n), Some(h)) => (Some(*n), h),
            (Some(n), None) => match hash_of(n) {
                Some(h) => (None, h),
                None => {
                    return Some(Parsed::Refused(LinkRefusal::NotATransaction {
                        host: host.to_owned(),
                    }));
                }
            },
            _ => {
                return Some(Parsed::Refused(LinkRefusal::NotATransaction {
                    host: host.to_owned(),
                }));
            }
        },
        None => {
            return Some(Parsed::Refused(LinkRefusal::NotATransaction {
                host: host.to_owned(),
            }));
        }
    };
    let (chain_id, why) = match name {
        None => (None, Some(ChainNotTaken::NoneInLink)),
        Some(n) => match named(table, n) {
            Some(id) => (Some(id), None),
            None => (
                None,
                Some(ChainNotTaken::UnknownName { name: n.to_owned() }),
            ),
        },
    };
    Some(Parsed::Tx(TxRef {
        hash,
        chain_id,
        host: Some(host.to_owned()),
        chain_not_taken: why,
        may_be_user_operation: false,
    }))
}
