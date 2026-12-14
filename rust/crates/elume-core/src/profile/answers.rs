//! The parsers of each answer a profile reads: Sourcify's deployment
//! record, Blockscout's address, counters, tokens and first transactions,
//! GoPlus's address security answer, and the JSON-RPC results. Every field
//! is checked; a field that does not read is left out, not guessed.

use facet::Facet;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::clear_signing::value;
use crate::contract_source::{HttpResponse, RpcResponse};

pub(super) fn json_ok(r: &HttpResponse) -> Result<Value, String> {
    match r {
        HttpResponse::Ok { status: 200, body } => {
            serde_json::from_str(body).map_err(|_| "the answer is not JSON".into())
        }
        HttpResponse::Ok { status, .. } => Err(format!("HTTP {status}")),
        HttpResponse::Failed { reason } => Err(reason.clone()),
    }
}

pub(super) fn rpc_ok(r: &RpcResponse) -> Result<Value, String> {
    match r {
        RpcResponse::Result { json } => {
            serde_json::from_str(json).map_err(|_| "the answer is not JSON".into())
        }
        RpcResponse::Error { message, .. } => Err(message.clone()),
        RpcResponse::Failed { reason } => Err(reason.clone()),
    }
}

pub(super) fn quantity(v: &Value) -> Option<u128> {
    let s = v.as_str()?.strip_prefix("0x")?;
    if s.is_empty() || s.len() > 32 {
        return None;
    }
    u128::from_str_radix(s, 16).ok()
}

/// A count or amount Blockscout or Sourcify gives as a decimal string or a number.
pub(super) fn decimal(v: Option<&Value>) -> Option<u128> {
    match v? {
        Value::Number(n) => n.as_u64().map(u128::from),
        Value::String(s)
            if !s.is_empty() && s.len() <= 39 && s.bytes().all(|b| b.is_ascii_digit()) =>
        {
            s.parse().ok()
        }
        _ => None,
    }
}

pub(super) fn address(v: Option<&Value>) -> Option<[u8; 20]> {
    v?.as_str()
        .filter(|s| s.len() == 42)
        .and_then(value::address)
}

pub(super) fn hash(v: Option<&Value>) -> Option<String> {
    let s = v?.as_str()?;
    (s.len() == 66 && value::decode_hex(s).is_some()).then(|| s.to_ascii_lowercase())
}

/// An explorer's text: capped at `max` characters and cleaned where it
/// enters (`untrusted::clean`: hidden characters taken out).
fn text(v: Option<&Value>, max: usize) -> Option<String> {
    let s = crate::untrusted::cleaned(v?.as_str()?, max);
    (!s.is_empty()).then_some(s)
}

/// Sourcify's `deployment` field (v2 API, `fields=deployment`).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SourcifyDeployment {
    pub transaction: String,
    pub block: Option<u64>,
    /// The sender of the creation transaction, as Sourcify names it.
    pub deployer: Option<[u8; 20]>,
}

/// `Ok(None)`: Sourcify has no record (404, or no deployment field).
pub fn sourcify_deployment(r: &HttpResponse) -> Result<Option<SourcifyDeployment>, String> {
    if matches!(r, HttpResponse::Ok { status: 404, .. }) {
        return Ok(None);
    }
    let v = json_ok(r)?;
    let Some(d) = v.get("deployment").filter(|d| d.is_object()) else {
        return Ok(None);
    };
    let Some(transaction) = hash(d.get("transactionHash")) else {
        return Ok(None);
    };
    Ok(Some(SourcifyDeployment {
        transaction,
        block: decimal(d.get("blockNumber")).and_then(|b| u64::try_from(b).ok()),
        deployer: address(d.get("deployer")),
    }))
}

/// Blockscout's `/api/v2/addresses/{a}`.
#[derive(Clone, Debug, PartialEq, Eq, Default)]
pub struct ExplorerAddress {
    pub name: Option<String>,
    pub is_contract: Option<bool>,
    /// The address that created the contract (a factory, for CREATE2 from one).
    pub creator: Option<[u8; 20]>,
    pub creation_transaction: Option<String>,
    pub is_scam: bool,
    pub reputation: Option<String>,
}

/// `Ok(None)`: the explorer does not know the address (404 "Not found").
pub fn explorer_address(r: &HttpResponse) -> Result<Option<ExplorerAddress>, String> {
    if matches!(r, HttpResponse::Ok { status: 404, .. }) {
        return Ok(None);
    }
    let v = json_ok(r)?;
    if !v.is_object() {
        return Err("an answer that does not read".into());
    }
    Ok(Some(ExplorerAddress {
        name: text(v.get("name"), 80),
        is_contract: v.get("is_contract").and_then(Value::as_bool),
        creator: address(v.get("creator_address_hash")),
        creation_transaction: hash(v.get("creation_transaction_hash"))
            .or_else(|| hash(v.get("creation_tx_hash"))),
        is_scam: v.get("is_scam") == Some(&Value::Bool(true)),
        reputation: text(v.get("reputation"), 20),
    }))
}

/// A token Blockscout says the address holds (its claim, not re-read).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TokenHolding {
    /// Checksummed.
    pub token: String,
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    /// In the token's smallest unit, decimal.
    pub raw: String,
    /// What the token lists loaded for the chain say of it (round 21):
    /// on none, or its symbol like a listed token's at another address.
    /// Empty until the lists are compared (or when none is loaded).
    pub markers: Vec<crate::lists::holdings::HoldingMarker>,
}

/// The most tokens a profile lists.
pub const MAX_TOKENS: usize = 10;

/// Blockscout's `/tokens?type=ERC-20`: up to [`MAX_TOKENS`], and whether it knows more.
pub fn explorer_tokens(r: &HttpResponse) -> Result<(Vec<TokenHolding>, bool), String> {
    if matches!(r, HttpResponse::Ok { status: 404, .. }) {
        return Ok((Vec::new(), false));
    }
    let v = json_ok(r)?;
    let items = v
        .get("items")
        .and_then(Value::as_array)
        .ok_or("no list of tokens")?;
    let mut out: Vec<TokenHolding> = Vec::new();
    for i in items {
        let t = i.get("token");
        let Some(token) =
            address(t.and_then(|t| t.get("address_hash").or_else(|| t.get("address"))))
        else {
            continue;
        };
        let Some(raw) = decimal(i.get("value")).map(|n| n.to_string()).or_else(|| {
            i.get("value")
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty() && s.len() <= 78 && s.bytes().all(|b| b.is_ascii_digit()))
                .map(str::to_owned)
        }) else {
            continue;
        };
        let token = value::checksum(&token);
        if out.iter().any(|h| h.token == token) {
            continue;
        }
        out.push(TokenHolding {
            token,
            symbol: text(t.and_then(|t| t.get("symbol")), 20),
            decimals: decimal(t.and_then(|t| t.get("decimals"))).and_then(|d| u8::try_from(d).ok()),
            raw,
            markers: Vec::new(),
        });
    }
    let more = out.len() > MAX_TOKENS || v.get("next_page_params").is_some_and(|n| !n.is_null());
    out.truncate(MAX_TOKENS);
    Ok((out, more))
}

/// The oldest transaction of an address, as Blockscout lists it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct FirstTransaction {
    pub hash: String,
    pub block: Option<u64>,
    /// As Blockscout gives it (ISO 8601).
    pub time: Option<String>,
}

/// The first page of an address's transactions, oldest first: its first
/// transaction (`None`: none), how many the page lists, and whether
/// Blockscout has more. Checked by Onay on 2026-10-29: without a filter
/// the list holds the transactions from and to the address, 50 a page; for
/// a contract the first is its creation. Blockscout's `/counters` is not
/// used: it answered `"0"` for USDC on 2026-11-21.
pub type FirstPage = (Option<FirstTransaction>, u64, bool);

pub fn explorer_first(r: &HttpResponse) -> Result<FirstPage, String> {
    if matches!(r, HttpResponse::Ok { status: 404, .. }) {
        return Ok((None, 0, false));
    }
    let v = json_ok(r)?;
    let items = v
        .get("items")
        .and_then(Value::as_array)
        .ok_or("no list of transactions")?;
    let more = v.get("next_page_params").is_some_and(|n| !n.is_null());
    let seen = items.len() as u64;
    let Some(first) = items.first() else {
        return Ok((None, 0, more));
    };
    let hash = hash(first.get("hash")).ok_or("a transaction that does not read")?;
    Ok((
        Some(FirstTransaction {
            hash,
            block: decimal(first.get("block_number").or_else(|| first.get("block")))
                .and_then(|b| u64::try_from(b).ok()),
            time: text(first.get("timestamp"), 40),
        }),
        seen,
        more,
    ))
}

/// One flag GoPlus reports: typed (`kind`), and as it names it
/// (`phishing_activities`), with the value it gave (`"1"`).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GoPlusFlag {
    pub kind: GoPlusKind,
    pub field: String,
    pub answer: String,
}

/// The flags GoPlus's address security API sets, a closed set (its own
/// field names), and any other field it may add.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GoPlusKind {
    Cybercrime,
    MoneyLaundering,
    FinancialCrime,
    DarkwebTransactions,
    PhishingActivities,
    StealingAttack,
    BlackmailActivities,
    Sanctioned,
    Mixer,
    FakeKyc,
    FakeToken,
    FakeStandardInterface,
    HoneypotRelatedAddress,
    MaliciousMiningActivities,
    GasAbuse,
    Reinit,
    BlacklistDoubt,
    Other { name: String },
}

impl GoPlusKind {
    /// The kind GoPlus's field `name` is.
    #[must_use]
    pub fn of(name: &str) -> Self {
        match name {
            "cybercrime" => Self::Cybercrime,
            "money_laundering" => Self::MoneyLaundering,
            "financial_crime" => Self::FinancialCrime,
            "darkweb_transactions" => Self::DarkwebTransactions,
            "phishing_activities" => Self::PhishingActivities,
            "stealing_attack" => Self::StealingAttack,
            "blackmail_activities" => Self::BlackmailActivities,
            "sanctioned" => Self::Sanctioned,
            "mixer" => Self::Mixer,
            "fake_kyc" => Self::FakeKyc,
            "fake_token" => Self::FakeToken,
            "fake_standard_interface" => Self::FakeStandardInterface,
            "honeypot_related_address" => Self::HoneypotRelatedAddress,
            "malicious_mining_activities" => Self::MaliciousMiningActivities,
            "gas_abuse" => Self::GasAbuse,
            "reinit" => Self::Reinit,
            "blacklist_doubt" => Self::BlacklistDoubt,
            other => Self::Other {
                name: other.to_owned(),
            },
        }
    }
}

/// The flag fields of GoPlus's address security API that Onay reads
/// (`app/src/context/goplus.ts`), by GoPlus's own names.
pub const GOPLUS_FIELDS: [&str; 17] = [
    "cybercrime",
    "money_laundering",
    "financial_crime",
    "darkweb_transactions",
    "phishing_activities",
    "stealing_attack",
    "blackmail_activities",
    "sanctioned",
    "mixer",
    "fake_kyc",
    "fake_token",
    "fake_standard_interface",
    "honeypot_related_address",
    "malicious_mining_activities",
    "gas_abuse",
    "reinit",
    "blacklist_doubt",
];

/// GoPlus's answer, as returned.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GoPlusAnswer {
    /// Turned off in the settings.
    Off,
    /// Not asked yet.
    Pending,
    /// The fields GoPlus set to "1" (empty: it set none), and the sources it names.
    Answered {
        flags: Vec<GoPlusFlag>,
        /// GoPlus's own field, where it gives a count above 0.
        number_of_malicious_contracts_created: Option<u64>,
        data_source: Vec<String>,
    },
    /// GoPlus answers that it has no data for this address on this chain
    /// (code 1 with `contract_address: "-1"`, or no flag field set).
    NoData,
    NotAnswered {
        why: String,
    },
    /// Not asked, and why (the signer's own account).
    NotAsked {
        reason: super::GapReason,
    },
}

pub const GOPLUS_API: &str = "https://api.gopluslabs.io/api/v1/address_security";

#[must_use]
pub fn goplus_url(chain: u64, address: &[u8; 20]) -> String {
    format!("{GOPLUS_API}/{}?chain_id={chain}", value::hex(address))
}

/// Checked by Onay on 2026-10-27: for a chain or an address GoPlus does
/// not cover, it answers code 1, every flag "0" and `contract_address:
/// "-1"`: no data, not an absence of flags.
#[must_use]
pub fn goplus(r: &HttpResponse) -> GoPlusAnswer {
    let not = |why: String| GoPlusAnswer::NotAnswered { why };
    let v = match json_ok(r) {
        Ok(v) => v,
        Err(e) => return not(e),
    };
    if v.get("code").and_then(Value::as_i64) != Some(1) {
        return not(format!(
            "GoPlus says {}",
            text(v.get("message"), 120).unwrap_or_else(|| "no message".into())
        ));
    }
    let Some(result) = v.get("result").and_then(Value::as_object) else {
        return not("an answer without a result".into());
    };
    let read = GOPLUS_FIELDS.iter().any(|f| {
        result
            .get(*f)
            .and_then(Value::as_str)
            .is_some_and(|s| s == "0" || s == "1")
    });
    if result.get("contract_address").and_then(Value::as_str) == Some("-1") || !read {
        return GoPlusAnswer::NoData;
    }
    let flags = GOPLUS_FIELDS
        .iter()
        .filter(|f| result.get(**f).and_then(Value::as_str) == Some("1"))
        .map(|f| GoPlusFlag {
            kind: GoPlusKind::of(f),
            field: (*f).into(),
            answer: "1".into(),
        })
        .collect();
    let created = decimal(result.get("number_of_malicious_contracts_created"))
        .and_then(|n| u64::try_from(n).ok())
        .filter(|n| *n > 0);
    let data_source = result
        .get("data_source")
        .and_then(Value::as_str)
        .map(|s| {
            s.split(',')
                .map(|x| x.trim().chars().take(40).collect::<String>())
                .filter(|x| !x.is_empty())
                .collect()
        })
        .unwrap_or_default();
    GoPlusAnswer::Answered {
        flags,
        number_of_malicious_contracts_created: created,
        data_source,
    }
}
