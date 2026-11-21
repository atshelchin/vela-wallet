//! A statement's values, typed (round 21): what a finding's `detail` or a
//! fact's `value` says, as data, so the shell words it in any language
//! instead of showing the core's English sentence.

use facet::Facet;
use serde::{Deserialize, Serialize};

/// The values behind one finding's or fact's text.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum StatementDetail {
    /// A sign-in message's URI is on another host than its domain.
    SignInUriHost {
        domain: String,
        uri: String,
        uri_host: String,
    },
    /// A sign-in message grants resources on hosts other than its domain.
    SignInResourceHosts { domain: String, hosts: Vec<String> },
    /// A sign-in message states no expiration time.
    SignInNoExpiry,
    /// A sign-in lasts a year or more: its times as the message states
    /// them, and as unix seconds where they parse as RFC 3339.
    SignInLongExpiry {
        issued_at: String,
        expires_at: String,
        issued_unix: Option<i64>,
        expires_unix: Option<i64>,
    },
    /// Typed data whose domain names another chain than the request states.
    TypedDataOtherChain {
        request_chain: u64,
        domain_chain: u64,
    },
    /// A deadline or an allowance's expiration already past at the block
    /// read: what it is (the message's label), its token where it is one
    /// token's allowance, its time and the block's.
    PastDeadline {
        label: String,
        token: Option<String>,
        deadline_unix: String,
        block: u64,
        block_unix: u64,
    },
    /// Calls of a batch that are DELEGATECALLs, by target (checksummed).
    DelegatecallTargets { targets: Vec<String> },
    /// A creation's data is init code: its length.
    InitCode { bytes: u32 },
    /// A signature database has names for the selector, none of whose
    /// arguments fit the calldata.
    NoDatabaseNameFits { selector: String, candidates: u32 },
    /// A restricted Seaport order's zone has no code at the block read.
    ZoneWithoutCode { zone: String, block: u64 },
    /// An allowance as the chain answered it at `block` (the block the
    /// inspection reads: a past one when a position is pinned), not now.
    AllowanceAtBlock {
        /// Who may spend (as the view names it: `Permit2`, a spender).
        spender: String,
        /// The token (checksummed).
        token: String,
        /// Raw units; "0" with `expiration_unix` "0" is no allowance.
        amount_raw: String,
        /// Permit2's expiration (unix seconds), where the allowance has one.
        expiration_unix: Option<String>,
        block: u64,
    },
    /// A source channel's proxy reading and elume's differ: each reading,
    /// and when each is from.
    ProxyReadingsDisagree {
        channel: String,
        /// The proxy kind the channel names.
        channel_kind: String,
        channel_implementations: Vec<String>,
        /// elume's: the implementation it read; `None`: no standard proxy.
        elume_implementation: Option<String>,
        /// The block elume read at.
        elume_block: Option<u64>,
        when: ReadingsWhen,
    },
    /// Whether the block's earlier transactions are laid over the state a
    /// run starts from: how many, what they changed, and from which block's
    /// trace; or not, and why (the providers' answers, as text).
    EarlierInBlock {
        applied: bool,
        transactions: u32,
        accounts: Option<u32>,
        storage_slots: Option<u32>,
        block: u64,
        why_not: Option<String>,
        /// The providers' refusals in `why_not`, typed.
        refusals: Vec<RpcRefusal>,
    },
    /// An authorization for chain ID 0: valid on every chain.
    AuthorizationAllChains { delegate: String },
    /// An authorization's nonce beside its signer's current one.
    AuthorizationNonce {
        signed: String,
        /// The account's nonce at the block read; `None`: not determined.
        current: Option<u64>,
        standing: NonceStanding,
        block: Option<u64>,
    },
    /// The run assumes the sender signs the authorization (none signed is
    /// carried): the delegate whose code the account runs in the run.
    DelegationAssumed { delegate: String },
    /// Logs of the run that are no standard token event.
    OtherEvents { logs: u32 },
    /// The ERC-7730 registry did not answer: why, as the fetch reported it.
    RegistryUnread { reason: String },
    /// What the run does not model of fees, nonce and block: whether it ran
    /// in the transaction's own block (its header) or after the state's
    /// block (its time shifted by `time_shift_seconds`), and the rules.
    RunEnvironment {
        own_header: bool,
        time_shift_seconds: Option<u64>,
        /// The EVM rules the run applies (revm's spec id, as named).
        rules: String,
        chain: u64,
        /// Ethereum's rules applied on another chain.
        rules_are_ethereums: bool,
    },
    /// The delegate's code, probed: an address that is not the account asked
    /// it to send 1 wei through these functions, and it refused; and how many
    /// addresses its code names were tried too.
    OrdersRefused {
        tried: Vec<String>,
        named_controllers: u32,
        named_controllers_tried: bool,
    },
    /// An address has no code at the block read (a party a signature
    /// names: the spender, the verifying contract).
    NoCodeAt {
        role: String,
        address: String,
        block: u64,
    },
}

/// A node's or provider's refusal of a read or a trace: who refused, of
/// what kind, and its own message (the provider's text, shown attributed).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RpcRefusal {
    /// As the statement names it ("elume's RPC service", "1rpc", a host).
    pub endpoint: String,
    pub kind: RefusalKind,
    pub message: String,
}

/// What kind of refusal, by JSON-RPC code and well-known phrases.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RefusalKind {
    /// A usage, rate or quota limit (HTTP 429 included).
    UsageLimit,
    /// The method is not offered (not found, not allowed, -32601).
    MethodNotOffered,
    /// The state asked for is not kept (pruned, missing trie node).
    StatePruned,
    /// The answer would be too large.
    AnswerTooLarge,
    /// No answer in time.
    Timeout,
    Other,
}

/// The kind of a refusal message.
#[must_use]
pub fn refusal_kind(message: &str) -> RefusalKind {
    let m = message.to_ascii_lowercase();
    let has = |w: &str| m.contains(w);
    if has("usage limit")
        || has("rate limit")
        || has("429")
        || has("quota")
        || has("too many requests")
    {
        RefusalKind::UsageLimit
    } else if has("method not found")
        || has("does not exist")
        || has("not allowed")
        || has("not supported")
        || has("-32601")
        || has("method not available")
        || has("not whitelisted")
    {
        RefusalKind::MethodNotOffered
    } else if has("missing trie node")
        || has("pruned")
        || has("historical state")
        || has("not available for block")
    {
        RefusalKind::StatePruned
    } else if has("too large") || has("response size") || has("exceeds") {
        RefusalKind::AnswerTooLarge
    } else if has("timeout") || has("timed out") || has("no answer in time") {
        RefusalKind::Timeout
    } else {
        RefusalKind::Other
    }
}

/// The refusals a reason text lists (`endpoint: message; endpoint: message`).
#[must_use]
pub fn refusals_in(text: &str) -> Vec<RpcRefusal> {
    text.split("; ")
        .filter_map(|part| {
            let (endpoint, message) = part.split_once(": ")?;
            Some(RpcRefusal {
                endpoint: endpoint.trim().to_owned(),
                kind: refusal_kind(message),
                message: message.trim().to_owned(),
            })
        })
        .collect()
}

/// An authorization's nonce against its signer's account.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NonceStanding {
    /// Below the account's nonce: already used, the tuple is skipped.
    AlreadyUsed,
    /// The account's nonce: usable in a transaction another account sends.
    UsableNow,
    /// The account's nonce + 1: usable in a transaction the signer sends
    /// itself (its own nonce is spent first).
    UsableInOwnTransaction,
    /// Above that: usable only after the account sends more transactions.
    LaterNonce,
    /// The signer is not known (the tuple is unsigned and no account is
    /// named), or its nonce was not read.
    NotDetermined,
}

/// When two disagreeing readings are from.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ReadingsWhen {
    /// The channel's is today's; elume's is at the pinned past block: an
    /// implementation changed since then reads this way.
    ChannelTodayElumeAtPinnedBlock,
    /// Both are of now: one of them is stale or wrong.
    BothNow,
    /// Not known.
    Unknown,
}

/// Unix seconds of an RFC 3339 time (`2026-01-02T03:04:05Z`, fractions and
/// offsets allowed); `None` when it does not parse.
#[must_use]
pub fn rfc3339_unix(t: &str) -> Option<i64> {
    let b = t.as_bytes();
    let num = |r: std::ops::Range<usize>| -> Option<i64> {
        std::str::from_utf8(b.get(r)?).ok()?.parse().ok()
    };
    if b.len() < 20 || b[4] != b'-' || b[7] != b'-' || !matches!(b[10], b'T' | b't' | b' ') {
        return None;
    }
    let (y, mo, d) = (num(0..4)?, num(5..7)?, num(8..10)?);
    let (h, mi, s) = (num(11..13)?, num(14..16)?, num(17..19)?);
    if !(1..=12).contains(&mo) || !(1..=31).contains(&d) || h > 23 || mi > 59 || s > 60 {
        return None;
    }
    let mut i = 19;
    if b.get(i) == Some(&b'.') {
        i += 1;
        while b.get(i).is_some_and(u8::is_ascii_digit) {
            i += 1;
        }
    }
    let offset = match b.get(i)? {
        b'Z' | b'z' if i + 1 == b.len() => 0,
        sign @ (b'+' | b'-') if i + 6 == b.len() && b[i + 3] == b':' => {
            let o = num(i + 1..i + 3)? * 3600 + num(i + 4..i + 6)? * 60;
            if *sign == b'+' { o } else { -o }
        }
        _ => return None,
    };
    // Days from the civil date (Howard Hinnant's algorithm).
    let y = if mo <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (mo + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    Some(days * 86_400 + h * 3600 + mi * 60 + s - offset)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc3339_times_parse() {
        assert_eq!(rfc3339_unix("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(rfc3339_unix("2025-11-24T16:00:00Z"), Some(1_764_000_000));
        assert_eq!(
            rfc3339_unix("2025-11-24T17:00:00.123+01:00"),
            Some(1_764_000_000)
        );
        assert_eq!(rfc3339_unix("2000-03-01T00:00:00Z"), Some(951_868_800));
        assert_eq!(rfc3339_unix("tomorrow"), None);
        assert_eq!(rfc3339_unix("2025-13-01T00:00:00Z"), None);
    }

    #[test]
    fn refusals_are_typed_by_kind() {
        let r = refusals_in(
            "elume's RPC service: method not allowed; 1rpc: You've reached the usage limit of the free plan; \
             node: missing trie node abc; other: response size exceeded; slow: no answer in time; x: hm",
        );
        let kinds: Vec<RefusalKind> = r.iter().map(|x| x.kind).collect();
        assert_eq!(
            kinds,
            [
                RefusalKind::MethodNotOffered,
                RefusalKind::UsageLimit,
                RefusalKind::StatePruned,
                RefusalKind::AnswerTooLarge,
                RefusalKind::Timeout,
                RefusalKind::Other
            ]
        );
        assert_eq!(r[1].endpoint, "1rpc");
        assert!(r[1].message.starts_with("You've reached"));
    }
}
