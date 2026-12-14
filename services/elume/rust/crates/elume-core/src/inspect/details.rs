//! A statement's values, typed (round 21): what a finding's `detail` or a
//! fact's `value` says, as data, so the shell words it in any language
//! instead of showing the core's English sentence.

use facet::Facet;
use serde::{Deserialize, Serialize};

/// The values behind one finding's or fact's text.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum StatementDetail {
    /// A precompile at the address (Elume's table of the chain's
    /// precompiles): code runs there, nothing can be deployed there, value
    /// sent to it is not recoverable.
    Precompile { address: String, name: String },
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
        /// Round 23: the message states no Issued At (`issued_at` empty):
        /// the span is measured from this block and its time instead.
        from_block: Option<u64>,
        from_block_unix: Option<u64>,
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
        /// `label`, as a message (a title: `The allowance for 0x…`).
        #[serde(default)]
        label_msg: Option<super::msg::Msg>,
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
    ZoneWithoutCode {
        zone: String,
        block: u64,
        /// Round 23: which Seaport the order is for ("1.1", "1.4", "1.5",
        /// "1.6"): 1.1 lets the offerer fulfil without the zone, later ones
        /// only the zone itself.
        seaport: Option<String>,
    },
    /// An allowance as the chain answered it at `block` (the block the
    /// inspection reads: a past one when a position is pinned), not now.
    AllowanceAtBlock {
        /// Who may spend (as the view names it: `Permit2`, a spender).
        spender: String,
        /// `spender`, as a message (a proper name or a word).
        #[serde(default)]
        spender_msg: Option<super::msg::Msg>,
        /// The token (checksummed).
        token: String,
        /// Raw units; "0" with `expiration_unix` "0" is no allowance.
        amount_raw: String,
        /// Permit2's expiration (unix seconds), where the allowance has one.
        expiration_unix: Option<String>,
        block: u64,
    },
    /// A source channel's proxy reading and Elume's differ: each reading,
    /// and when each is from.
    ProxyReadingsDisagree {
        channel: String,
        /// The proxy kind the channel names.
        channel_kind: String,
        channel_implementations: Vec<String>,
        /// Elume's: the implementation it read; `None`: no standard proxy.
        elume_implementation: Option<String>,
        /// The block Elume read at.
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
        /// Round 23: the chain the nonce was read on, for a chain-0 tuple
        /// (valid on every chain: its standing holds on this chain only).
        on_chain: Option<u64>,
    },
    /// The run assumes the sender signs the authorization (none signed is
    /// carried): the delegate whose code the account runs in the run.
    DelegationAssumed { delegate: String },
    /// Logs of the run that are no standard token event.
    OtherEvents { logs: u32 },
    /// The ERC-7730 registry did not answer: why, as the fetch reported it.
    RegistryUnread {
        reason: String,
        /// `reason`, as a message where the core words it (`<file>: HTTP 404`).
        #[serde(default)]
        reason_msg: Option<super::msg::Msg>,
    },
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
    /// addresses its code names.
    OrdersRefused {
        tried: Vec<String>,
        /// How many addresses the delegate's code names (each tried too).
        named_controllers: u32,
        /// The named addresses were tried AND every one was refused (at
        /// least one is named, and none was obeyed): only then may a
        /// sentence say "nor for the N addresses its code names". False
        /// when none is named, or when one of them was obeyed (that one is
        /// its own finding, "Another address can make the account send its
        /// assets").
        named_controllers_tried: bool,
    },
    /// An address has no code at the block read (a party a signature
    /// names: the spender, the verifying contract).
    NoCodeAt {
        role: String,
        /// `role`, as a message (a title: `The spender`, `Party 0x…`).
        #[serde(default)]
        role_msg: Option<super::msg::Msg>,
        address: String,
        block: u64,
    },
    /// Round 23. Who an EIP-7702 authorization's signature recovers to
    /// (computed here), the tuple's position (1-based), whether that is the
    /// transaction's sender (`None`: no transaction, or no sender), and the
    /// form the signature was given in.
    AuthorizationSigner {
        index: u32,
        signer: String,
        is_sender: Option<bool>,
        form: SignatureForm,
    },
    /// Round 23. An authorization signed with a high s: the protocol refuses
    /// it as written (EIP-2), but its standard s-flip (s → n − s, parity
    /// flipped), which anyone holding it can make, is `signer`'s valid
    /// authorization: the delegation can follow. `in_transaction`: the
    /// tuple is in a transaction, which as written skips it.
    AuthorizationHighS {
        index: u32,
        signer: String,
        in_transaction: bool,
    },
    /// Round 23: a Safe transaction that DELEGATECALLs Safe's SignMessageLib
    /// `signMessage(bytes)`: executed, the Safe marks `message_hash` (the
    /// SafeMessage hash of a `message_bytes`-byte message) as signed, so its
    /// ERC-1271 check accepts that message. `may_be_hash`: the message is 32
    /// bytes (it may be the hash of anything).
    SafeSignsMessage {
        safe: String,
        message_bytes: u32,
        message_hash: String,
        may_be_hash: bool,
    },
    /// Round 23: `bytes` of calldata after every argument a rendering
    /// reads, which no rendering shows.
    TrailingBytes { bytes: u32 },
    /// Round 23: a Seaport consideration item whose amount changes over
    /// time (a Dutch auction): its signed start and end (raw units of
    /// `token`, the zero address for the native coin) and times (unix
    /// seconds, as signed); `falls_to_zero`: its end amount is 0; at the
    /// block read (chain view), the amount then (`now_raw`).
    /// Round 23: an order's outputs paid to other addresses beside the
    /// signer's, per token (minimums, raw units), and whether the share is
    /// material (`signature::proceeds_share_is_material`: more than 1% of
    /// the token's outputs, or the signer is paid none of it): a material
    /// share is the finding "Part of the proceeds goes to another address", a
    /// fee the fact "A fee output to another address".
    ProceedsShare {
        outputs: Vec<ProceedsOutput>,
        material: bool,
    },
    /// Round 23: each source channel's answer for a contract (or, with
    /// `implementation`, its proxy's implementation), as the channel gave it.
    SourceChannels {
        implementation: bool,
        channels: Vec<ChannelAnswer>,
    },
    /// Round 23: the sources a channel serves: the contract (path:name),
    /// the channel, the language and the compiler, as the channel states.
    SourcesFound {
        implementation: bool,
        contract: String,
        channel: String,
        language: String,
        compiler: String,
    },
    /// Round 23: the called function, by its ABI: its signature and
    /// selector, the channel whose ABI names it (`None`: the reproduced
    /// sources'), whether from the implementation's ABI, and whether that
    /// ABI is reproduced here (then a fact, else the channel's claim).
    CalledFunction {
        signature: String,
        selector: String,
        channel: Option<String>,
        in_implementation: bool,
        reproduced: bool,
    },
    /// Round 23: the arguments, decoded with the reproduced ABI or with a
    /// channel's (its claim).
    ArgumentsDecoded {
        channel: Option<String>,
        reproduced: bool,
    },
    /// Round 23: where the chain was read ("Read at"): the block and its
    /// hash, the chain where stated; `latest`: the latest block when the
    /// inspection started; `before_tx` / `tx_index`: the state is the
    /// parent of that transaction's block (its index there), with
    /// `earlier_applied` saying whether the block's earlier transactions
    /// are laid over it.
    ReadAt {
        block: u64,
        hash: Option<String>,
        chain: Option<u64>,
        latest: bool,
        before_tx: Option<String>,
        tx_index: Option<u64>,
        earlier_applied: Option<bool>,
    },
    /// Round 23: a profile row of `address` (its deployer's, with
    /// `deployer`): its value is the profile's typed field (`field`), on
    /// the party's `context.profile` (or `context.deployer`).
    ProfileRow {
        address: String,
        field: crate::profile::ProfileField,
        deployer: bool,
    },
    /// Round 23: a profile field not known: the profile's `gaps` entry for
    /// `field` holds its typed reason.
    ProfileGap {
        address: String,
        field: crate::profile::ProfileField,
        deployer: bool,
    },
    /// Round 23: the signer's own account runs `delegate`'s code under
    /// EIP-7702 at `block` (the block read).
    SignerDelegated {
        account: String,
        delegate: String,
        block: Option<u64>,
    },
    DutchAuction {
        item: u32,
        token: String,
        start_raw: String,
        end_raw: String,
        start_unix: String,
        end_unix: String,
        falls_to_zero: bool,
        at_block: Option<u64>,
        block_unix: Option<u64>,
        now_raw: Option<String>,
    },
}

/// One source channel's answer (round 23): `text` is the channel's own
/// claim word (`exact_match`) or why it gave none.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChannelAnswer {
    pub channel: String,
    pub kind: ChannelAnswerKind,
    pub text: Option<String>,
    /// Stage 2: why it gave no answer, as a message (`NoAnswer` only).
    #[serde(default)]
    pub why_msg: Option<super::msg::Msg>,
}

/// What a source channel answered (round 23).
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ChannelAnswerKind {
    SaysVerified,
    NotVerified,
    NoAnswer,
    NotForThisChain,
    NotAsked,
}

/// One output of an order paid to another address (round 23).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ProceedsOutput {
    pub token: String,
    pub recipient: String,
    pub to_other_raw: String,
    /// What the signer is paid of the same token (minimum, raw).
    pub to_signer_raw: String,
    /// The other address's share of the token's outputs, in basis points.
    pub basis_points: u32,
}

/// How an EIP-7702 authorization's signature was given (round 23).
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SignatureForm {
    /// `yParity` 0 or 1, s in the low half: as the protocol takes it.
    YParity,
    /// The legacy `v` (27 / 28): read as parity `v − 27`.
    LegacyV { v: u8 },
    /// s in the upper half: refused as written; its s-flip is valid.
    HighS,
}

/// A node's or provider's refusal of a read or a trace: who refused, of
/// what kind, and its own message (the provider's text, shown attributed).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RpcRefusal {
    /// As the statement names it ("Elume's RPC service", "1rpc", a host).
    pub endpoint: String,
    pub kind: RefusalKind,
    pub message: String,
    /// Round 23: its JSON-RPC error code, where it gave one (`None`: a
    /// fetch that failed, or a refusal read from text).
    pub code: Option<i64>,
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

/// The kind of a refusal: by its JSON-RPC code where that says it
/// (-32601 method not found, -32005 limit exceeded), else by its message.
#[must_use]
pub fn refusal_kind_of(code: Option<i64>, message: &str) -> RefusalKind {
    match code {
        Some(-32601) => RefusalKind::MethodNotOffered,
        Some(-32005) => RefusalKind::UsageLimit,
        _ => refusal_kind(message),
    }
}

/// `word` in `m` with no letter or digit on either side (so "429" inside
/// a hash or a block number is not HTTP 429).
fn has_word(m: &str, word: &str) -> bool {
    m.match_indices(word).any(|(i, _)| {
        let before = m[..i].chars().next_back();
        let after = m[i + word.len()..].chars().next();
        !before.is_some_and(char::is_alphanumeric) && !after.is_some_and(char::is_alphanumeric)
    })
}

/// The kind of a refusal message.
#[must_use]
pub fn refusal_kind(message: &str) -> RefusalKind {
    let m = message.to_ascii_lowercase();
    let has = |w: &str| m.contains(w);
    if has("usage limit")
        || has("rate limit")
        || has_word(&m, "429")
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
/// Kept for callers outside the core; the core itself carries each
/// refusal typed from the RPC layer (round 23, review 6 finding 9).
#[must_use]
pub fn refusals_in(text: &str) -> Vec<RpcRefusal> {
    text.split("; ")
        .filter_map(|part| {
            let (endpoint, message) = part.split_once(": ")?;
            Some(RpcRefusal {
                endpoint: endpoint.trim().to_owned(),
                kind: refusal_kind(message),
                message: message.trim().to_owned(),
                code: None,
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
    /// The channel's is today's; Elume's is at the pinned past block: an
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
            "Elume's RPC service: method not allowed; 1rpc: You've reached the usage limit of the free plan; \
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
        // "429" inside a hash or a block number is not HTTP 429.
        assert_eq!(
            refusal_kind("header for block 0x4291ab not found at 14290001"),
            RefusalKind::Other
        );
        assert_eq!(refusal_kind("HTTP 429"), RefusalKind::UsageLimit);
        assert_eq!(refusal_kind_of(Some(-32005), "x"), RefusalKind::UsageLimit);
        assert!(r[1].message.starts_with("You've reached"));
    }
}
