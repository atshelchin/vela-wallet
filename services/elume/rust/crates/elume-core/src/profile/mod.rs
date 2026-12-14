//! Address profiles: what is known about an address a request names, each
//! value with how it is known, each unknown with why — what Onay shows as
//! its Address Profile (`app/src/context/profile.ts`), in Elume's terms.
//!
//! For each subject: whether it has code (and an EIP-7702 delegate), its
//! nonce and native balance (RPC, pinned to the report's block); for a
//! contract, its creation — transaction, block and time, and who sent it
//! (Sourcify's deployment record first, then Blockscout's claim, the
//! transaction itself then read by RPC) — and its age relative to the
//! report's block (`age_days`, a number, never a word like "new"); the
//! transaction count and first transaction, its token holdings and the
//! explorer's name for it (Blockscout's claims); GoPlus's answer (when on);
//! and, for the called contract, its deployer's own shallow profile.
//!
//! No I/O: [`Plan::next`] says which reads to make given the answers so
//! far (a read whose input is not known yet waits), [`assemble`] builds
//! the profiles from the answers. The lists' answers are added by the
//! report ([`crate::lists::lookup`]). Nothing here is a verdict.

pub mod answers;
#[cfg(test)]
mod tests;

use std::collections::BTreeMap;

use facet::Facet;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::clear_signing::value;
use crate::contract_source::{HttpResponse, RpcResponse};
use crate::inspect::Basis;

pub use answers::{FirstTransaction, GoPlusAnswer, GoPlusFlag, GoPlusKind, TokenHolding};

/// Blockscout instances a profile may ask, by chain: the contract check's
/// (`contract_source::channels::BLOCKSCOUT`), and these.
pub const EXTRA_EXPLORERS: [(u64, &str, &str); 7] = [
    // Checked 2026-11-21: Arcscan (testnet.arcscan.app), which the chain
    // directory lists for Arc Testnet, redirects its API here, and this
    // host answers Blockscout's API v2.
    (
        5_042_002,
        "https://explorer.testnet.arc.io",
        "Arc Testnet's Blockscout (Arcscan)",
    ),
    // Checked 2026-11-22 (chains phase 1): each answers Blockscout's API v2
    // (`/api/v2/config/backend-version` v12.0.4, `/api/v2/addresses/<a>`)
    // with CORS `*`. Not found then for Polygon (a Cloudflare challenge),
    // Mantle and Robinhood (502), Arc mainnet (a challenge), Gnosis (moved to
    // Gnosisscan), BNB Chain, Avalanche, Monad, X Layer, Kaia and Tempo.
    (42_220, "https://celo.blockscout.com", "Celo's Blockscout"),
    (
        130,
        "https://unichain.blockscout.com",
        "Unichain's Blockscout",
    ),
    (
        1868,
        "https://soneium.blockscout.com",
        "Soneium's Blockscout",
    ),
    (
        57_073,
        "https://explorer.inkonchain.com",
        "Ink's Blockscout",
    ),
    (
        480,
        "https://worldchain-mainnet.explorer.alchemy.com",
        "World Chain's Blockscout",
    ),
    // Onay's table: Linea's Blockscout serves its API on its own host.
    (
        59_144,
        "https://api-explorer.linea.build",
        "Linea's Blockscout",
    ),
];

/// The Blockscout API base for `chain`, where Elume knows one.
#[must_use]
pub fn explorer(chain: u64) -> Option<String> {
    crate::contract_source::channels::BLOCKSCOUT
        .iter()
        .find(|(c, _)| *c == chain)
        .map(|(_, h)| (*h).to_owned())
        .or_else(|| {
            EXTRA_EXPLORERS
                .iter()
                .find(|(c, ..)| *c == chain)
                .map(|(_, h, _)| (*h).to_owned())
        })
}

pub const SOURCIFY_DEPLOYMENT: &str = "https://sourcify.dev/server/v2/contract";

/// Where state is read.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum At {
    Latest,
    Block(u64),
}

impl At {
    fn tag(self) -> Value {
        match self {
            Self::Latest => json!("latest"),
            Self::Block(n) => json!(format!("0x{n:x}")),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Subject {
    pub address: [u8; 20],
    /// Follow its deployer (the called contract): one shallow profile more.
    pub follow_deployer: bool,
    /// Listed in Elume's own tables with its code hash on file: its name
    /// and that hash. When the code read here has that hash, its creation
    /// and deployer are not asked: the address is identified by its code.
    /// Never set for a name from a list or a claim.
    pub listed_code: Option<(String, String)>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Plan {
    pub chain: u64,
    pub at: At,
    /// The Blockscout API base, `None`: no instance Elume knows covers the chain.
    pub explorer: Option<String>,
    pub goplus: bool,
    pub subjects: Vec<Subject>,
    /// The signer's own account, whatever role it has here (a named party,
    /// a contract's deployer): its on-chain reads (code, nonce, balance,
    /// delegation) only; no explorer pages, no GoPlus.
    pub signer: Option<[u8; 20]>,
}

/// One read to make.
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Read {
    Http { url: String },
    Rpc { method: String, params: String },
}

impl Read {
    fn rpc(method: &str, params: &Value) -> Self {
        Self::Rpc {
            method: method.into(),
            params: params.to_string(),
        }
    }

    /// The key its answer is kept under (`<method> <params>` for RPC, as
    /// the replay recordings key them without the chain).
    #[must_use]
    pub fn key(&self) -> String {
        match self {
            Self::Http { url } => url.clone(),
            Self::Rpc { method, params } => format!("{method} {params}"),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Answer {
    Http(HttpResponse),
    Rpc(RpcResponse),
}

/// The answers so far, by [`Read::key`], and the RPC that gave the RPC ones.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Reads {
    pub answers: BTreeMap<String, Answer>,
    /// The RPC's name for the basis (`a public RPC (https://…)`).
    pub rpc: String,
    /// `rpc`, as a message.
    pub rpc_msg: Option<crate::inspect::msg::Msg>,
}

impl Reads {
    pub fn put(&mut self, read: &Read, answer: Answer) {
        self.answers.insert(read.key(), answer);
    }

    fn http(&self, url: &str) -> Option<&HttpResponse> {
        match self.answers.get(url)? {
            Answer::Http(r) => Some(r),
            Answer::Rpc(_) => None,
        }
    }

    fn rpc(&self, read: &Read) -> Option<Result<Value, String>> {
        match self.answers.get(&read.key())? {
            Answer::Rpc(r) => Some(answers::rpc_ok(r)),
            Answer::Http(_) => None,
        }
    }
}

fn hexaddr(a: &[u8; 20]) -> String {
    value::hex(a)
}

// State reads name the block as the simulation does (`{"blockHash": …}`),
// so a profile's reads of an account the simulation read are the same reads.
fn code_read(a: &[u8; 20], at: &Value) -> Read {
    Read::rpc("eth_getCode", &json!([hexaddr(a), at]))
}
fn nonce_read(a: &[u8; 20], at: &Value) -> Read {
    Read::rpc("eth_getTransactionCount", &json!([hexaddr(a), at]))
}
fn balance_read(a: &[u8; 20], at: &Value) -> Read {
    Read::rpc("eth_getBalance", &json!([hexaddr(a), at]))
}
fn block_read(tag: &Value) -> Read {
    Read::rpc("eth_getBlockByNumber", &json!([tag, false]))
}
fn tx_read(hash: &str) -> Read {
    Read::rpc("eth_getTransactionByHash", &json!([hash]))
}

fn sourcify_url(chain: u64, a: &[u8; 20]) -> String {
    format!(
        "{SOURCIFY_DEPLOYMENT}/{chain}/{}?fields=deployment",
        value::checksum(a)
    )
}
fn explorer_urls(api: &str, a: &[u8; 20]) -> [String; 3] {
    let base = format!("{api}/api/v2/addresses/{}", value::checksum(a));
    [
        base.clone(),
        format!("{base}/tokens?type=ERC-20"),
        format!("{base}/transactions?sort=block_number&order=asc"),
    ]
}

/// What the code read says.
fn code_of(reads: &Reads, a: &[u8; 20], at: &Value) -> Option<Result<Vec<u8>, String>> {
    reads.rpc(&code_read(a, at)).map(|r| {
        r.and_then(|v| {
            v.as_str()
                .and_then(value::decode_hex)
                .ok_or_else(|| "eth_getCode gave no code".into())
        })
    })
}

/// The creation transaction a source names, and which source.
fn creation_claim(plan: &Plan, reads: &Reads, a: &[u8; 20]) -> Option<(String, &'static str)> {
    let s = reads
        .http(&sourcify_url(plan.chain, a))
        .and_then(|r| answers::sourcify_deployment(r).ok().flatten());
    if let Some(d) = s {
        return Some((d.transaction, "Sourcify"));
    }
    let api = plan.explorer.as_deref()?;
    let e = reads
        .http(&explorer_urls(api, a)[0])
        .and_then(|r| answers::explorer_address(r).ok().flatten())?;
    e.creation_transaction.map(|t| (t, "Blockscout"))
}

/// Who sent the creation transaction: the transaction read by RPC, else
/// Sourcify's word.
fn deployer_of(plan: &Plan, reads: &Reads, a: &[u8; 20]) -> Option<[u8; 20]> {
    let (hash, _) = creation_claim(plan, reads, a)?;
    if let Some(Ok(tx)) = reads.rpc(&tx_read(&hash))
        && let Some(from) = answers::address(tx.get("from"))
    {
        return Some(from);
    }
    reads
        .http(&sourcify_url(plan.chain, a))
        .and_then(|r| answers::sourcify_deployment(r).ok().flatten())
        .and_then(|d| d.deployer)
}

/// The block a creation is in: the transaction's, else Sourcify's word.
fn creation_block(plan: &Plan, reads: &Reads, a: &[u8; 20]) -> Option<(u64, bool)> {
    let (hash, _) = creation_claim(plan, reads, a)?;
    if let Some(Ok(tx)) = reads.rpc(&tx_read(&hash))
        && let Some(b) = tx.get("blockNumber").and_then(answers::quantity)
    {
        return u64::try_from(b).ok().map(|b| (b, true));
    }
    reads
        .http(&sourcify_url(plan.chain, a))
        .and_then(|r| answers::sourcify_deployment(r).ok().flatten())
        .and_then(|d| d.block)
        .map(|b| (b, false))
}

impl Plan {
    /// The block state is read at: the header's hash once the header is
    /// read (the report's block, pinned as the simulation pins it), its
    /// tag if the header could not be read; `None` until it answers.
    #[must_use]
    pub fn state(&self, reads: &Reads) -> Option<Value> {
        match reads.rpc(&block_read(&self.at.tag()))? {
            Ok(b) => Some(
                b.get("hash")
                    .and_then(Value::as_str)
                    .map_or_else(|| self.at.tag(), |h| json!({ "blockHash": h })),
            ),
            Err(_) => Some(self.at.tag()),
        }
    }

    /// A subject Elume's tables list whose code read here is the code on
    /// file for it: the table's name for it.
    fn identified_by_code<'s>(&self, s: &'s Subject, reads: &Reads) -> Option<&'s str> {
        let (name, expected) = s.listed_code.as_ref()?;
        let at = self.state(reads)?;
        match code_of(reads, &s.address, &at)? {
            Ok(code) if !code.is_empty() => {
                let hash = value::hex(&value::keccak(&code));
                hash.eq_ignore_ascii_case(expected).then_some(name.as_str())
            }
            _ => None,
        }
    }

    /// Every read each subject (and a followed deployer) needs, given the
    /// answers so far: the ones not answered yet. Empty: nothing left.
    #[must_use]
    pub fn next(&self, reads: &Reads) -> Vec<Read> {
        let mut want: Vec<Read> = vec![block_read(&self.at.tag())];
        let state = self.state(reads);
        let shallow = |a: &[u8; 20], want: &mut Vec<Read>, deep: bool, explorer: bool| {
            if let Some(at) = &state {
                want.extend([code_read(a, at), nonce_read(a, at), balance_read(a, at)]);
            }
            if !explorer {
                return;
            }
            if let Some(api) = &self.explorer {
                let [address, tokens, first] = explorer_urls(api, a);
                want.push(Read::Http { url: address });
                want.push(Read::Http { url: first });
                if deep {
                    want.push(Read::Http { url: tokens });
                }
            }
        };
        let mut deployers = Vec::new();
        for s in &self.subjects {
            let a = &s.address;
            let signer = self.signer == Some(*a);
            shallow(a, &mut want, true, !signer);
            if self.goplus && !signer {
                want.push(Read::Http {
                    url: answers::goplus_url(self.chain, a),
                });
            }
            let code = state.as_ref().and_then(|at| code_of(reads, a, at));
            let has_code = matches!(code, Some(Ok(ref c)) if !c.is_empty() && !is_designator(c));
            // Identified by its code hash: no creation, no deployer asked.
            if self.identified_by_code(s, reads).is_some() {
                continue;
            }
            if has_code {
                want.push(Read::Http {
                    url: sourcify_url(self.chain, a),
                });
            }
            // The creation: wait for the sources that may name it.
            let sourcify_done = !has_code || reads.http(&sourcify_url(self.chain, a)).is_some();
            let explorer_done = signer
                || self
                    .explorer
                    .as_ref()
                    .is_none_or(|api| reads.http(&explorer_urls(api, a)[0]).is_some());
            if has_code
                && sourcify_done
                && explorer_done
                && let Some((hash, _)) = creation_claim(self, reads, a)
            {
                want.push(tx_read(&hash));
                if let Some((b, _)) = creation_block(self, reads, a)
                    && reads.answers.contains_key(&tx_read(&hash).key())
                {
                    want.push(block_read(&json!(format!("0x{b:x}"))));
                }
                if s.follow_deployer
                    && reads.answers.contains_key(&tx_read(&hash).key())
                    && let Some(d) = deployer_of(self, reads, a)
                    && !self.subjects.iter().any(|x| x.address == d)
                {
                    deployers.push(d);
                }
            }
        }
        for d in deployers {
            shallow(&d, &mut want, false, self.signer != Some(d));
        }
        want.sort();
        want.dedup();
        want.retain(|r| !reads.answers.contains_key(&r.key()));
        want
    }
}

fn is_designator(code: &[u8]) -> bool {
    code.len() == 23 && code.starts_with(&[0xef, 0x01, 0x00])
}

// --- The profile ---------------------------------------------------------------------

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ProfileRole {
    /// An address the request names.
    Named,
    /// The sender of the creation transaction of a named contract.
    Deployer,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ProfileField {
    Code,
    Nonce,
    Balance,
    Name,
    Creation,
    Age,
    Deployer,
    Transactions,
    FirstTransaction,
    Tokens,
    ExplorerMark,
    GoPlus,
}

/// One statement of a profile: what the UI shows and the layers place.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ProfileRow {
    pub field: ProfileField,
    pub label: String,
    /// `label`, as a message: its field's title.
    #[serde(default)]
    pub label_msg: Option<crate::inspect::msg::Msg>,
    pub text: String,
    pub basis: Basis,
}

/// What could not be established, and why.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ProfileGap {
    pub field: ProfileField,
    pub why: String,
    /// `why`, as a message (`None` where it is not one yet).
    #[serde(default)]
    pub why_msg: Option<crate::inspect::msg::Msg>,
    /// The same, typed.
    pub reason: GapReason,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ProfileCreation {
    pub transaction: String,
    pub block: Option<u64>,
    /// Unix seconds, from the block's header.
    pub time: Option<u64>,
    pub time_utc: Option<String>,
    /// Who sent the creation transaction (checksummed).
    pub sender: Option<String>,
    /// The contract the creation transaction called (`None`: a direct
    /// creation, the transaction has no recipient).
    pub called: Option<String>,
    /// The address Blockscout names as the creator (the one that ran
    /// CREATE / CREATE2: a factory, when not the sender), its claim.
    pub creator: Option<String>,
    /// Which source named the transaction: `Sourcify` or `Blockscout`.
    pub named_by: String,
}

/// How long before the report's block the contract was created: a number
/// of days and blocks, never a word. A UI flags young contracts with a
/// threshold of its own, stated as such.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Age {
    pub days: u64,
    pub blocks: u64,
    /// The report's block, and its time (unix seconds).
    pub at_block: u64,
    pub at_time: u64,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AddressProfile {
    /// Checksummed.
    pub address: String,
    pub chain: u64,
    pub role: ProfileRole,
    /// For a deployer: the contract it deployed.
    pub deployer_of: Option<String>,
    /// The block state was read at.
    pub at_block: Option<u64>,
    pub is_contract: Option<bool>,
    pub code_size: Option<u64>,
    /// An EIP-7702 designator's delegate (checksummed).
    pub delegated_to: Option<String>,
    pub nonce: Option<u64>,
    /// Wei, decimal.
    pub balance: Option<String>,
    /// Blockscout's name for it.
    pub name: Option<String>,
    pub creation: Option<ProfileCreation>,
    pub age: Option<Age>,
    /// The deployer (checksummed): the creation transaction's sender.
    pub deployer: Option<String>,
    /// How many transactions Blockscout's first page lists (50 a page).
    pub transactions: Option<u64>,
    /// Blockscout has more than `transactions`.
    pub transactions_at_least: bool,
    pub first_transaction: Option<FirstTransaction>,
    pub tokens: Option<Vec<TokenHolding>>,
    /// Blockscout knows more tokens than these.
    pub more_tokens: bool,
    /// Blockscout marks it as a scam (`is_scam`, or its `reputation`), as returned.
    pub explorer_mark: Option<String>,
    pub goplus: GoPlusAnswer,
    pub rows: Vec<ProfileRow>,
    pub gaps: Vec<ProfileGap>,
    /// Sources that disagree (Sourcify's deployer and Blockscout's creator).
    pub differences: Vec<String>,
    /// The same disagreement, typed: who each source names, and what each is.
    pub creator_difference: Option<CreatorDifference>,
    /// What kind of address it is at the block read, from its code and
    /// nonce, and how that is known.
    pub address_kind: Option<AddressKind>,
    pub address_kind_basis: Option<Basis>,
    /// Round 23: the time (unix seconds) of the block state was read at,
    /// from its header, where read.
    pub at_time: Option<u64>,
}

/// What an address is at the block read.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AddressKind {
    /// No code, and a nonce above 0: an externally owned account that has
    /// sent transactions.
    Eoa,
    /// No code at the block, and a nonce of 0: it may still get code there
    /// later (a counterfactual address). A nonce not read gives no kind.
    NoCodeYet,
    /// Its code is an EIP-7702 delegation designator.
    Delegated,
    Contract,
}

/// Why a profile field is not known, typed.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GapReason {
    /// Asked, and no answer has come yet.
    NotAnsweredYet,
    /// The provider or RPC could not be reached, or gave no usable answer.
    NoAnswer,
    /// The provider answered with an error status (HTTP 4xx / 5xx).
    ErrorStatus,
    /// The RPC answered null (it may not index the object asked for).
    RpcNull,
    /// The provider knows nothing of it (no record, no name).
    NoRecord,
    /// No provider Elume knows covers the chain.
    ChainNotCovered,
    /// Turned off in the settings.
    SwitchedOff,
    /// Not asked: beyond the profiles a request gets.
    SkippedForBudget,
    /// The inputs it needs are not read.
    NotRead,
    /// Not asked: the address is in Elume's own tables and the code read
    /// here is the code on file for it, so its creation and deployer are
    /// not looked up.
    IdentifiedByCodeHash,
    /// Not asked: the signer's own account (only its on-chain state is read).
    SignersOwnAccount,
}

impl GapReason {
    /// The reason a gap's own sentence states.
    #[must_use]
    pub fn of(why: &str) -> Self {
        let w = why.to_lowercase();
        if w.contains("identified by its code hash") {
            Self::IdentifiedByCodeHash
        } else if w.contains("the signer's own account") {
            Self::SignersOwnAccount
        } else if w.contains("not answered yet") {
            Self::NotAnsweredYet
        } else if w.contains("no blockscout instance") || w.contains("knows no explorer") {
            Self::ChainNotCovered
        } else if w.contains("answered null") {
            Self::RpcNull
        } else if w.contains("http 4") || w.contains("http 5") || w.contains("http 3") {
            Self::ErrorStatus
        } else if w.contains("does not know")
            || w.contains("no deployment record")
            || w.contains("names no")
            || w.contains("gives it no")
        {
            Self::NoRecord
        } else if w.contains("switched off") || w.contains("turned off") {
            Self::SwitchedOff
        } else if w.contains("not read") {
            Self::NotRead
        } else {
            Self::NoAnswer
        }
    }
}

/// Sourcify's deployer and Blockscout's creator, where they differ: two
/// answers to different questions.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CreatorDifference {
    /// The creation transaction's sender, as Sourcify names it (checksummed).
    pub deployer: String,
    /// The address that ran the creation inside the transaction (a factory,
    /// where a contract created it), as Blockscout names it (checksummed).
    pub creator: String,
    /// The creator is the contract the creation transaction called.
    pub creator_was_called: bool,
}

/// `YYYY-MM-DD HH:MM:SS UTC`.
#[must_use]
pub fn utc(secs: u64) -> String {
    let days = i64::try_from(secs / 86_400).unwrap_or(0);
    let rem = secs % 86_400;
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!(
        "{y:04}-{m:02}-{d:02} {:02}:{:02}:{:02} UTC",
        rem / 3600,
        (rem % 3600) / 60,
        rem % 60
    )
}

fn header(reads: &Reads, tag: &Value) -> Option<Result<(u64, u64), String>> {
    reads.rpc(&block_read(tag)).map(|r| {
        r.and_then(|b| {
            let n = b.get("number").and_then(answers::quantity);
            let t = b.get("timestamp").and_then(answers::quantity);
            match (n, t) {
                (Some(n), Some(t)) => Ok((
                    u64::try_from(n).map_err(|_| "a block number out of range")?,
                    u64::try_from(t).map_err(|_| "a block time out of range")?,
                )),
                _ => Err("the block has no number or time".into()),
            }
        })
    })
}

/// A provider's failure (`who: why`), typed where the core words `why`.
fn provider_failed(who: &str, why: &str) -> crate::inspect::msg::Said {
    let text = format!("{who}: {why}");
    match crate::inspect::msg::failure_msg(why) {
        Some(m) => crate::inspect::msg::Said::checked(
            crate::msg!(ProviderFailed, who: name(who), why: nested(m)),
            &text,
        ),
        None => text.into(),
    }
}

struct Builder {
    p: AddressProfile,
}

impl Builder {
    fn row(&mut self, field: ProfileField, label: &str, text: String, basis: Basis) {
        let title = match field {
            ProfileField::Code => crate::msg!(TitleProfileCode),
            ProfileField::Nonce => crate::msg!(TitleNonce),
            ProfileField::Balance => crate::msg!(TitleProfileNativeBalance),
            ProfileField::Name => crate::msg!(TitleProfileName),
            ProfileField::Creation => crate::msg!(TitleProfileCreated),
            ProfileField::Age => crate::msg!(TitleProfileAge),
            ProfileField::Deployer => crate::msg!(TitleProfileDeployer),
            ProfileField::Transactions => crate::msg!(TitleProfileTransactions),
            ProfileField::FirstTransaction => crate::msg!(TitleProfileFirstTransaction),
            ProfileField::Tokens => crate::msg!(TitleProfileTokenHoldings),
            ProfileField::ExplorerMark => crate::msg!(TitleProfileExplorerMark),
            ProfileField::GoPlus => crate::msg!(TitleProfileGoPlus),
        };
        self.p.rows.push(ProfileRow {
            field,
            label_msg: Some(title).filter(|m| m.text() == label),
            label: label.into(),
            text,
            basis,
        });
    }
    fn gap_as(
        &mut self,
        field: ProfileField,
        why: impl Into<crate::inspect::msg::Said>,
        reason: GapReason,
    ) {
        let why = why.into();
        self.p.gaps.push(ProfileGap {
            field,
            reason,
            why: why.text,
            why_msg: why.msg,
        });
    }
    fn gap(&mut self, field: ProfileField, why: impl Into<crate::inspect::msg::Said>) {
        let why = why.into();
        self.p.gaps.push(ProfileGap {
            field,
            reason: GapReason::of(&why.text),
            why: why.text,
            why_msg: why.msg,
        });
    }
}

/// The profiles: one per subject, then one per followed deployer.
#[must_use]
pub fn assemble(plan: &Plan, reads: &Reads) -> Vec<AddressProfile> {
    let at_block = header(reads, &plan.at.tag()).and_then(Result::ok);
    let at_text = at_block.map_or_else(
        || match plan.at {
            At::Block(n) => format!("block {n}"),
            At::Latest => "the latest block".into(),
        },
        |(n, _)| format!("block {n}"),
    );
    // Where the reads were made, as a message: the block, the RPC.
    let at_msg = match (at_block, plan.at) {
        (Some((n, _)), _) | (None, At::Block(n)) => crate::msg!(AtBlockN, block: block(n)),
        (None, At::Latest) => crate::msg!(AtLatestBlock),
    };
    let rpc_msg = reads.rpc_msg.clone().unwrap_or_else(|| crate::msg!(TheRpc));
    // `what`: what was read (its own message, a noun phrase: "its code").
    let rpc_basis = |what: crate::inspect::msg::Msg| {
        let text = format!(
            "{}, read on chain {} at {at_text} ({})",
            what.text(),
            plan.chain,
            if reads.rpc.is_empty() {
                "the RPC"
            } else {
                &reads.rpc
            }
        );
        Basis::rpc(crate::inspect::msg::Said::checked(
            crate::msg!(ReadOnChainAt,
                what: nested(what),
                chain: ident(plan.chain),
                at: nested(at_msg.clone()),
                rpc: nested(rpc_msg.clone())
            ),
            &text,
        ))
    };
    let explorer_basis = || {
        Basis::claim(crate::msg!(BlockscoutAnswerFor,
            url: ident(plan.explorer.as_deref().unwrap_or(""))
        ))
    };
    let mut out = Vec::new();
    let mut followed: Vec<([u8; 20], [u8; 20])> = Vec::new();
    for s in &plan.subjects {
        out.push(one(
            plan,
            reads,
            &s.address,
            ProfileRole::Named,
            None,
            Some(s),
            at_block,
            &rpc_basis,
            &explorer_basis,
        ));
        if s.follow_deployer
            && let Some(d) = deployer_of(plan, reads, &s.address)
            && !plan.subjects.iter().any(|x| x.address == d)
        {
            followed.push((d, s.address));
        }
    }
    for (d, of) in followed {
        out.push(one(
            plan,
            reads,
            &d,
            ProfileRole::Deployer,
            Some(of),
            None,
            at_block,
            &rpc_basis,
            &explorer_basis,
        ));
    }
    out
}

#[allow(clippy::too_many_arguments, clippy::too_many_lines)]
fn one(
    plan: &Plan,
    reads: &Reads,
    a: &[u8; 20],
    role: ProfileRole,
    deployer_of_contract: Option<[u8; 20]>,
    subject: Option<&Subject>,
    at_block: Option<(u64, u64)>,
    rpc_basis: &dyn Fn(crate::inspect::msg::Msg) -> Basis,
    explorer_basis: &dyn Fn() -> Basis,
) -> AddressProfile {
    let deep = role == ProfileRole::Named;
    let signer = plan.signer == Some(*a);
    let identified = subject.and_then(|s| plan.identified_by_code(s, reads));
    let state = plan.state(reads);
    let mut b = Builder {
        p: AddressProfile {
            address: value::checksum(a),
            chain: plan.chain,
            role,
            deployer_of: deployer_of_contract.map(|c| value::checksum(&c)),
            at_block: at_block.map(|(n, _)| n),
            is_contract: None,
            code_size: None,
            delegated_to: None,
            nonce: None,
            balance: None,
            name: None,
            creation: None,
            age: None,
            deployer: None,
            transactions: None,
            transactions_at_least: false,
            first_transaction: None,
            tokens: None,
            more_tokens: false,
            explorer_mark: None,
            goplus: if !deep {
                GoPlusAnswer::Off
            } else if signer {
                GoPlusAnswer::NotAsked {
                    reason: GapReason::SignersOwnAccount,
                }
            } else if plan.goplus {
                GoPlusAnswer::Pending
            } else {
                GoPlusAnswer::Off
            },
            rows: Vec::new(),
            gaps: Vec::new(),
            differences: Vec::new(),
            creator_difference: None,
            address_kind: None,
            address_kind_basis: None,
            at_time: at_block.map(|(_, t)| t),
        },
    };
    let not_read = crate::msg!(BasisNotAnsweredYet);

    // Code, nonce, balance: RPC.
    let code = state.as_ref().and_then(|at| code_of(reads, a, at));
    match &code {
        Some(Ok(c)) if is_designator(c) => {
            let to: [u8; 20] = c[3..].try_into().expect("20 bytes");
            b.p.is_contract = Some(false);
            b.p.delegated_to = Some(value::checksum(&to));
            b.row(
                ProfileField::Code,
                "Code",
                format!(
                    "an account delegated under EIP-7702 to {}",
                    value::checksum(&to)
                ),
                rpc_basis(crate::msg!(ProfileReadCode)),
            );
        }
        Some(Ok(c)) if c.is_empty() => {
            b.p.is_contract = Some(false);
            b.row(
                ProfileField::Code,
                "Code",
                "no code at this block: an account".into(),
                rpc_basis(crate::msg!(ProfileReadCode)),
            );
        }
        Some(Ok(c)) => {
            b.p.is_contract = Some(true);
            b.p.code_size = Some(c.len() as u64);
            b.row(
                ProfileField::Code,
                "Code",
                format!("a contract ({} bytes of code)", c.len()),
                rpc_basis(crate::msg!(ProfileReadCode)),
            );
        }
        Some(Err(e)) => b.gap(ProfileField::Code, crate::msg!(GapRpcFailed, method: ident("eth_getCode"), why: quote(&e.to_string(), crate::inspect::msg::QuoteBy::Transport))),
        None => b.gap(ProfileField::Code, not_read.clone()),
    }
    let quantity = |r: &Read| {
        reads.rpc(r).map(|x| {
            x.and_then(|v| {
                answers::quantity(&v).ok_or_else(|| "a quantity that does not read".into())
            })
        })
    };
    match state.as_ref().and_then(|at| quantity(&nonce_read(a, at))) {
        Some(Ok(n)) => {
            b.p.nonce = u64::try_from(n).ok();
            let text = if b.p.is_contract == Some(true) {
                format!("{n} (for a contract: the contracts it created, plus one)")
            } else {
                format!("{n} transactions sent")
            };
            b.row(
                ProfileField::Nonce,
                "Nonce",
                text,
                rpc_basis(crate::msg!(ProfileReadNonce)),
            );
        }
        Some(Err(e)) => b.gap(ProfileField::Nonce, crate::msg!(GapRpcFailed, method: ident("eth_getTransactionCount"), why: quote(&e.to_string(), crate::inspect::msg::QuoteBy::Transport))),
        None => b.gap(ProfileField::Nonce, not_read.clone()),
    }
    match state.as_ref().and_then(|at| quantity(&balance_read(a, at))) {
        Some(Ok(w)) => {
            b.p.balance = Some(w.to_string());
            b.row(
                ProfileField::Balance,
                "Native balance",
                format!("{w} wei"),
                rpc_basis(crate::msg!(ProfileReadBalance)),
            );
        }
        Some(Err(e)) => b.gap(ProfileField::Balance, crate::msg!(GapRpcFailed, method: ident("eth_getBalance"), why: quote(&e.to_string(), crate::inspect::msg::QuoteBy::Transport))),
        None => b.gap(ProfileField::Balance, not_read.clone()),
    }
    // What kind of address: its code, and for no code its nonce.
    b.p.address_kind = match (b.p.delegated_to.is_some(), b.p.is_contract, b.p.nonce) {
        (true, ..) => Some(AddressKind::Delegated),
        (false, Some(true), _) => Some(AddressKind::Contract),
        (false, Some(false), Some(n)) if n > 0 => Some(AddressKind::Eoa),
        (false, Some(false), Some(_)) => Some(AddressKind::NoCodeYet),
        // No code, its nonce not read: which kind is not known.
        (false, Some(false), None) | (false, None, _) => None,
    };
    if b.p.address_kind.is_some() {
        b.p.address_kind_basis = Some(rpc_basis(crate::msg!(ProfileReadCodeNonce)));
    }

    // Blockscout's claims.
    let no_explorer = format!(
        "no Blockscout instance Elume knows covers chain {}",
        plan.chain
    );
    let no_explorer_msg = crate::msg!(GapNoExplorerForChain, chain: ident(plan.chain));
    // The message is the statement (round 31: its chain slot renders as an
    // identifier, so the English text never compared equal).
    let no_explorer_said = || crate::inspect::msg::Said::from(no_explorer_msg.clone());
    let not_asked_signer = crate::msg!(GapSignersOwnAccount);
    if signer {
        for field in [
            ProfileField::Name,
            ProfileField::Tokens,
            ProfileField::FirstTransaction,
            ProfileField::Transactions,
        ] {
            b.gap_as(
                field,
                not_asked_signer.clone(),
                GapReason::SignersOwnAccount,
            );
        }
    }
    let urls = if signer {
        None
    } else {
        plan.explorer.as_deref().map(|api| explorer_urls(api, a))
    };
    let explorer_address = urls
        .as_ref()
        .and_then(|u| reads.http(&u[0]))
        .map(answers::explorer_address);
    // Blockscout's pages, for any address but the signer's own.
    if !signer {
        match (&urls, &explorer_address) {
            (None, _) => b.gap(ProfileField::Name, no_explorer_said()),
            (Some(_), None) => b.gap(ProfileField::Name, not_read.clone()),
            (Some(_), Some(Err(e))) => b.gap(ProfileField::Name, provider_failed("Blockscout", e)),
            (Some(_), Some(Ok(None))) => {
                b.gap(ProfileField::Name, crate::msg!(GapBlockscoutUnknownAddress))
            }
            (Some(_), Some(Ok(Some(e)))) => {
                if let Some(n) = &e.name {
                    b.p.name = Some(n.clone());
                    b.row(ProfileField::Name, "Name", n.clone(), explorer_basis());
                } else {
                    b.gap(ProfileField::Name, crate::msg!(GapBlockscoutNoName));
                }
                if e.is_scam || e.reputation.as_deref() == Some("scam") {
                    b.p.explorer_mark = Some("scam".into());
                    b.row(
                        ProfileField::ExplorerMark,
                        "Explorer's mark",
                        "Blockscout marks this address as a scam (its own label)".into(),
                        explorer_basis(),
                    );
                }
            }
        }
        let explorer_part = |i: usize| urls.as_ref().and_then(|u| reads.http(&u[i]));
        if deep {
            match (&urls, explorer_part(1).map(answers::explorer_tokens)) {
                (None, _) => b.gap(ProfileField::Tokens, no_explorer_said()),
                (_, None) => b.gap(ProfileField::Tokens, not_read.clone()),
                (_, Some(Err(e))) => b.gap(ProfileField::Tokens, provider_failed("Blockscout", &e)),
                (_, Some(Ok((tokens, more)))) => {
                    let text = if tokens.is_empty() {
                        "no ERC-20 tokens".into()
                    } else {
                        tokens
                            .iter()
                            .map(|t| match (&t.symbol, t.decimals) {
                                (Some(s), Some(d)) => format!(
                                    "{} {s}",
                                    value::with_decimals(
                                        &value::parse_bigint(&t.raw).unwrap_or_default(),
                                        u32::from(d)
                                    )
                                ),
                                _ => format!("{} raw units of {}", t.raw, t.token),
                            })
                            .collect::<Vec<_>>()
                            .join(", ")
                            + if more { ", and more" } else { "" }
                    };
                    b.p.tokens = Some(tokens);
                    b.p.more_tokens = more;
                    b.row(
                        ProfileField::Tokens,
                        "Token holdings",
                        text,
                        explorer_basis(),
                    );
                }
            }
        }
        match (&urls, explorer_part(2).map(answers::explorer_first)) {
            (None, _) => {
                b.gap(ProfileField::FirstTransaction, no_explorer_said());
                b.gap(ProfileField::Transactions, no_explorer_said());
            }
            (_, None) => b.gap(ProfileField::FirstTransaction, not_read.clone()),
            (_, Some(Err(e))) => b.gap(
                ProfileField::FirstTransaction,
                provider_failed("Blockscout", &e),
            ),
            (_, Some(Ok((first, seen, more)))) => {
                b.p.transactions = Some(seen);
                b.p.transactions_at_least = more;
                b.row(
                    ProfileField::Transactions,
                    "Transactions",
                    if more {
                        format!("{seen} or more (Blockscout's first page)")
                    } else {
                        format!("{seen}")
                    },
                    explorer_basis(),
                );
                match first {
                    None => b.row(
                        ProfileField::FirstTransaction,
                        "First transaction",
                        "none listed".into(),
                        explorer_basis(),
                    ),
                    Some(f) => {
                        b.row(
                            ProfileField::FirstTransaction,
                            "First transaction",
                            format!(
                                "{}{}{}",
                                f.hash,
                                f.block
                                    .map(|n| format!(" in block {n}"))
                                    .unwrap_or_default(),
                                f.time
                                    .as_ref()
                                    .map(|t| format!(" ({t})"))
                                    .unwrap_or_default()
                            ),
                            explorer_basis(),
                        );
                        b.p.first_transaction = Some(f);
                    }
                }
            }
        }
    }

    // The creation (contracts only).
    if let (Some(true), Some(name)) = (b.p.is_contract, identified) {
        // Its code is the code on Elume's file for it: who created it, and
        // when, is not looked up.
        let why = crate::inspect::msg::Said::checked(
            crate::msg!(GapIdentifiedByCodeHash, name: name(&name)),
            &format!(
                "not asked: identified by its code hash as {name} (the code read here is the code on Elume's file for it)"
            ),
        );
        for field in [
            ProfileField::Creation,
            ProfileField::Age,
            ProfileField::Deployer,
        ] {
            b.gap_as(field, why.clone(), GapReason::IdentifiedByCodeHash);
        }
    } else if b.p.is_contract == Some(true) {
        let sourcify = reads
            .http(&sourcify_url(plan.chain, a))
            .map(answers::sourcify_deployment);
        let claim = creation_claim(plan, reads, a);
        match claim {
            None => {
                let mut why = match &sourcify {
                    None => "Sourcify not answered yet".to_owned(),
                    Some(Err(e)) => format!("Sourcify: {e}"),
                    Some(Ok(_)) => "Sourcify has no deployment record for it".to_owned(),
                };
                // A failure in the core's words, else the transport's, quoted.
                let failed = |e: &str| {
                    crate::inspect::msg::failure_msg(e).map_or_else(
                        || {
                            crate::inspect::msg::slot::quote(
                                e,
                                crate::inspect::msg::QuoteBy::Transport,
                            )
                        },
                        crate::inspect::msg::slot::nested,
                    )
                };
                let first = match &sourcify {
                    None => Some(crate::msg!(GapSourcifyNotAnswered)),
                    Some(Err(e)) => Some(crate::msg!(GapSourcifyFailed, why: value(failed(e)))),
                    Some(Ok(_)) => Some(crate::msg!(GapSourcifyNoRecord)),
                };
                let second = match (&urls, &explorer_address) {
                    (None, _) if signer => Some(crate::msg!(GapBlockscoutNotAskedSigner)),
                    (None, _) => Some(no_explorer_msg.clone()),
                    (_, Some(Ok(Some(_)))) => Some(crate::msg!(GapBlockscoutNoCreation)),
                    (_, Some(Err(e))) => {
                        Some(crate::msg!(GapBlockscoutFailed, why: value(failed(e))))
                    }
                    _ => Some(crate::msg!(GapBlockscoutUnknown)),
                };
                why.push_str(&match (&urls, &explorer_address) {
                    (None, _) if signer => {
                        "; Blockscout not asked (the signer's own account)".into()
                    }
                    (None, _) => format!("; {no_explorer}"),
                    (_, Some(Ok(Some(_)))) => "; Blockscout names no creation transaction".into(),
                    (_, Some(Err(e))) => format!("; Blockscout: {e}"),
                    _ => "; Blockscout does not know it".into(),
                });
                b.gap(
                    ProfileField::Creation,
                    match (first, second) {
                        (Some(a), Some(c)) => crate::inspect::msg::Said::checked(
                            crate::msg!(GapBoth, first: nested(a), second: nested(c)),
                            &why,
                        ),
                        _ => why.into(),
                    },
                );
            }
            Some((hash, named_by)) => {
                let tx = reads.rpc(&tx_read(&hash));
                let (mut sender, mut called, mut block, mut tx_basis) = (None, None, None, None);
                match &tx {
                    Some(Ok(t)) if !t.is_null() => {
                        sender = answers::address(t.get("from"));
                        called = answers::address(t.get("to"));
                        block = t
                            .get("blockNumber")
                            .and_then(answers::quantity)
                            .and_then(|n| u64::try_from(n).ok());
                        tx_basis = Some(rpc_basis(crate::msg!(ProfileReadCreationTx)));
                    }
                    Some(Ok(_)) => b.gap(ProfileField::Creation, format!("the RPC answered null for the transaction {named_by} names (an RPC may not index older transactions): its block and sender are {named_by}'s word")),
                    Some(Err(e)) => b.gap(ProfileField::Creation, crate::msg!(GapRpcFailed, method: ident("eth_getTransactionByHash"), why: quote(&e.to_string(), crate::inspect::msg::QuoteBy::Transport))),
                    None => {}
                }
                let sourcify_record = sourcify.as_ref().and_then(|s| s.clone().ok().flatten());
                if block.is_none() {
                    block = sourcify_record.as_ref().and_then(|d| d.block);
                }
                if sender.is_none() {
                    sender = sourcify_record.as_ref().and_then(|d| d.deployer);
                }
                let time = block
                    .and_then(|n| header(reads, &json!(format!("0x{n:x}"))))
                    .and_then(Result::ok)
                    .map(|(_, t)| t);
                let basis = tx_basis.clone().unwrap_or_else(|| {
                    Basis::claim(format!("{named_by}'s record of the contract's creation"))
                });
                let creation = ProfileCreation {
                    transaction: hash.clone(),
                    block,
                    time,
                    time_utc: time.map(utc),
                    sender: sender.map(|s| value::checksum(&s)),
                    called: called.map(|v| value::checksum(&v)),
                    creator: match &explorer_address {
                        Some(Ok(Some(e))) => e.creator.map(|c| value::checksum(&c)),
                        _ => None,
                    },
                    named_by: named_by.into(),
                };
                b.row(
                    ProfileField::Creation,
                    "Created",
                    format!(
                        "in transaction {hash}{}{}{}",
                        block.map(|n| format!(", block {n}")).unwrap_or_default(),
                        creation
                            .time_utc
                            .as_ref()
                            .map(|t| format!(", {t}"))
                            .unwrap_or_default(),
                        creation
                            .called
                            .as_ref()
                            .map(|v| format!(", a transaction to {v}"))
                            .unwrap_or_default()
                    ),
                    basis.clone(),
                );
                if let Some(s) = &creation.sender {
                    b.p.deployer = Some(s.clone());
                    // A bundle of user operations: its sender is the
                    // bundler that submitted it.
                    let bundled = called.is_some_and(|c| {
                        crate::sign_request::ENTRY_POINTS
                            .iter()
                            .any(|(e, _)| *e == value::hex(&c))
                    });
                    let text = if bundled {
                        format!(
                            "{s} sent the creation transaction, a call to ERC-4337's EntryPoint: the sender of such a transaction is the bundler that submitted it; the account that asked for the creation is in its user operation, not read here"
                        )
                    } else {
                        format!("{s} sent the creation transaction")
                    };
                    b.row(ProfileField::Deployer, "Deployer", text, basis.clone());
                }
                // Blockscout names the creating address (a factory when a
                // contract created it); Sourcify the transaction's sender.
                if let (Some(Ok(Some(e))), Some(rec)) = (&explorer_address, &sourcify_record)
                    && let (Some(c), Some(d)) = (e.creator, rec.deployer)
                    && c != d
                {
                    b.p.creator_difference = Some(CreatorDifference {
                        deployer: value::checksum(&d),
                        creator: value::checksum(&c),
                        creator_was_called: called == Some(c),
                    });
                    b.p.differences.push(format!(
                        "Sourcify names {} as the deployer (the creation transaction's sender); Blockscout names {} as the creator (the address that ran the creation{})",
                        value::checksum(&d),
                        value::checksum(&c),
                        if called == Some(c) { ", which the transaction called" } else { ", inside the transaction" }
                    ));
                }
                if let (Some(n), Some(t), Some((at_n, at_t))) = (block, time, at_block) {
                    let age = Age {
                        days: at_t.saturating_sub(t) / 86_400,
                        blocks: at_n.saturating_sub(n),
                        at_block: at_n,
                        at_time: at_t,
                    };
                    b.row(
                        ProfileField::Age,
                        "Age",
                        format!(
                            "created {} days ({} blocks) before block {at_n}",
                            age.days, age.blocks
                        ),
                        if tx_basis.is_some() {
                            rpc_basis(crate::msg!(ProfileReadTimes))
                        } else {
                            basis
                        },
                    );
                    b.p.age = Some(age);
                } else if block.is_some() {
                    b.gap(ProfileField::Age, crate::msg!(GapBlockTimesNotRead));
                }
                b.p.creation = Some(creation);
            }
        }
    }

    // GoPlus.
    if deep && signer {
        b.gap_as(
            ProfileField::GoPlus,
            not_asked_signer.clone(),
            GapReason::SignersOwnAccount,
        );
    } else if deep && plan.goplus {
        if let Some(r) = reads.http(&answers::goplus_url(plan.chain, a)) {
            b.p.goplus = answers::goplus(r);
        }
        let basis = Basis::claim(crate::msg!(BasisGoPlusSAddressSecurityAPIAClosed));
        match b.p.goplus.clone() {
            GoPlusAnswer::Answered {
                flags,
                number_of_malicious_contracts_created,
                data_source,
            } => {
                let mut fields: Vec<String> = flags
                    .iter()
                    .map(|f| format!("{}: \"{}\"", f.field, f.answer))
                    .collect();
                if let Some(n) = number_of_malicious_contracts_created {
                    fields.push(format!("number_of_malicious_contracts_created: \"{n}\""));
                }
                let text = if fields.is_empty() {
                    "GoPlus sets none of its flag fields for this address".to_owned()
                } else {
                    format!("GoPlus answers {}", fields.join(", "))
                };
                let text = if data_source.is_empty() {
                    text
                } else {
                    format!("{text} (its data_source: {})", data_source.join(", "))
                };
                b.row(ProfileField::GoPlus, "GoPlus", text, basis);
            }
            GoPlusAnswer::NoData => b.row(
                ProfileField::GoPlus,
                "GoPlus",
                "GoPlus has no data for this address on this chain".into(),
                basis,
            ),
            GoPlusAnswer::NotAnswered { why } => {
                b.gap(ProfileField::GoPlus, provider_failed("GoPlus", &why))
            }
            GoPlusAnswer::Pending => b.gap(ProfileField::GoPlus, not_read.clone()),
            // Off for this address: turned off in the settings (a deployer's
            // shallow profile never asks it).
            GoPlusAnswer::Off if deep && !plan.goplus => {
                b.gap(ProfileField::GoPlus, crate::msg!(GapGoPlusOff))
            }
            GoPlusAnswer::Off | GoPlusAnswer::NotAsked { .. } => {}
        }
    }
    b.p
}
