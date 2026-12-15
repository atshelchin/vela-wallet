//! Where a simulation's state comes from: the latest block, the end of a
//! chosen block, or the moment just before a chosen transaction in its block.
//!
//! The last is the parent block's state (read over RPC, pinned to its hash)
//! with what the transactions before it in its block changed laid over it.
//! Those changes come from the node's own trace of the block
//! (`debug_traceBlockByHash`, `prestateTracer` in diff mode), not from
//! running them here, and are checked as they are folded: each transaction's
//! recorded state before it must be what the ones before it left. A trace
//! that disagrees with itself is refused, never used in part.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

use crux_core::command::CommandContext;
use num_bigint::BigUint;
use serde_json::{Value, json};

use super::{AccountState, Fail, Field, Header, block, rpc_value, small};
use crate::clear_signing::value;
use crate::contract_source::{CheckEffects, RpcUsed, Settings, rpcs::Rpcs};
use crate::inspect::msg::QuoteBy;

/// Where state is read.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub enum At {
    /// The latest block; the calls run in the block after it.
    #[default]
    Latest,
    /// After this block; the calls run in the block after it.
    Block(u64),
    /// Just before a transaction, in its own block.
    Before(Arc<Position>),
}

/// A mined transaction's place in its block, and what the transactions
/// before it there changed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Position {
    pub chain_id: u64,
    pub tx: [u8; 32],
    /// Its index in the block: this many transactions come before it.
    pub index: u64,
    /// The block it is in: calls run in this block, with its header.
    pub block: Header,
    /// That block's parent: the state every read is pinned to.
    pub parent: Header,
    pub rpc: Option<RpcUsed>,
    /// What the transactions before it changed, from the node's trace of the
    /// block; `Err`: why that is not known (the state is then the block's
    /// start, and every view says so).
    pub before: Result<Overlay, Fail>,
    /// Round 23: when `before` is `Err` because the endpoints refused the
    /// block's trace, each refusal as it came (never parsed from prose).
    pub before_refusals: Vec<crate::contract_source::rpcs::EndpointRefusal>,
    /// The endpoint that served the block's trace, when one did (a public
    /// RPC: Elume's relay serves no trace); `None`: none was needed or none
    /// answered.
    pub trace_rpc: Option<RpcUsed>,
}

/// State a block's first transactions left: accounts whole, storage by
/// slot, and accounts they deleted (whose other slots read as empty).
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Overlay {
    pub transactions: u64,
    pub accounts: BTreeMap<[u8; 20], AccountState>,
    pub storage: BTreeMap<([u8; 20], [u8; 32]), [u8; 32]>,
    pub cleared: BTreeSet<[u8; 20]>,
}

impl Position {
    /// The state, in words, for "… on {this}": `rpc` the RPC that answered.
    #[must_use]
    pub fn words_msg(&self, rpc: &crate::inspect::msg::Msg) -> super::Fail {
        use crate::inspect::msg::slot;
        let base = crate::msg!(StateOfBlockAsReturned,
            block: block(self.parent.number),
            hash: hash(value::hex(&self.parent.hash)),
            rpc: nested(rpc.clone())
        );
        let tx = slot::hash(value::hex(&self.tx));
        match (&self.before, self.index) {
            (Ok(_), 0) => crate::msg!(StateJustBeforeFirst,
                tx: value(tx), block: block(self.block.number), base: nested(base)),
            (Ok(_), n) => crate::msg!(StateJustBeforeApplied,
                tx: value(tx), block: block(self.block.number), base: nested(base), n: count(n)),
            (Err(_), n) => crate::msg!(StateAtBlockStart,
                tx: value(tx), block: block(self.block.number), base: nested(base), n: count(n)),
        }
    }
}

impl Position {
    /// Where the state is, as the heading of a fact: just before the
    /// transaction only when what the ones before it changed is applied
    /// (or none came before); else the block's start, said as not that.
    #[must_use]
    pub fn heading(&self, chain: Option<u64>) -> String {
        self.heading_msg(chain).text()
    }

    /// [`Position::heading`], as a message (`chain`: said where named).
    #[must_use]
    pub fn heading_msg(&self, chain: Option<u64>) -> super::Fail {
        use crate::inspect::msg::MsgId as I;
        let id = match (&self.before, chain) {
            (Ok(_), None) => I::PositionJustBefore,
            (Ok(_), Some(_)) => I::PositionJustBeforeOnChain,
            (Err(_), None) => I::PositionBlockStart,
            (Err(_), Some(_)) => I::PositionBlockStartOnChain,
        };
        let mut slots = vec![
            ("tx", crate::inspect::msg::slot::hash(value::hex(&self.tx))),
            ("nth", crate::inspect::msg::slot::nth(self.index + 1)),
            ("index", crate::inspect::msg::slot::count(self.index)),
            ("block", crate::inspect::msg::slot::block(self.block.number)),
            (
                "parent",
                crate::inspect::msg::slot::block(self.block.number.saturating_sub(1)),
            ),
        ];
        if let Some(c) = chain {
            slots.push(("chain", crate::inspect::msg::slot::ident(c)));
        }
        crate::inspect::msg::Msg::new(id, slots)
    }

    #[allow(
        dead_code,
        reason = "the English the message renders, as it was written"
    )]
    fn heading_text(&self, chain: &str) -> String {
        let tx = value::hex(&self.tx);
        match &self.before {
            Ok(_) => format!(
                "just before transaction {tx}, the {} transaction (index {}) of block {}{chain}: the state after block \
                 {}, with the block's earlier transactions applied",
                ordinal(self.index + 1),
                self.index,
                self.block.number,
                self.block.number.saturating_sub(1)
            ),
            Err(_) => format!(
                "the state after block {}{chain}, not just before transaction {tx} (the {} transaction, index {}, of \
                 block {}): without the {} transaction{} before it in that block",
                self.block.number.saturating_sub(1),
                ordinal(self.index + 1),
                self.index,
                self.block.number,
                self.index,
                plural(self.index)
            ),
        }
    }
}

/// 1st, 2nd, 3rd, 4th…, 11th, 12th, 13th, 21st…
fn ordinal(n: u64) -> String {
    let suffix = match (n % 10, n % 100) {
        (_, 11..=13) => "th",
        (1, _) => "st",
        (2, _) => "nd",
        (3, _) => "rd",
        _ => "th",
    };
    format!("{n}{suffix}")
}

fn plural(n: u64) -> &'static str {
    if n == 1 { "" } else { "s" }
}

fn address(key: &str) -> Result<[u8; 20], Fail> {
    value::decode_hex(key)
        .and_then(|b| b.try_into().ok())
        .ok_or_else(|| crate::msg!(TraceNotAddress, key: quote(key, QuoteBy::Node)))
}

fn word(v: &str) -> Result<[u8; 32], Fail> {
    let bytes =
        value::decode_hex(v).ok_or_else(|| crate::msg!(TraceNotHex, v: quote(v, QuoteBy::Node)))?;
    if bytes.len() > 32 {
        return Err(crate::msg!(TraceLongerThanWord, v: quote(v, QuoteBy::Node)));
    }
    let mut out = [0u8; 32];
    out[32 - bytes.len()..].copy_from_slice(&bytes);
    Ok(out)
}

/// A nonce as tracers give it: a JSON number (geth) or a hex quantity.
fn nonce(v: &Value) -> Result<u64, Fail> {
    match v {
        Value::Number(n) => n.as_u64().ok_or_else(|| crate::msg!(TraceNonceNotCount)),
        _ => small(v, Field::FieldTraceNonce),
    }
}

/// An account as `pre` lists it: whole (an absent field is empty).
fn whole(v: &Value) -> Result<AccountState, Fail> {
    Ok(AccountState {
        balance: match v.get("balance") {
            Some(b) if !b.is_null() => super::quantity(b, Field::FieldTraceBalance)?,
            _ => BigUint::default(),
        },
        nonce: match v.get("nonce") {
            Some(n) if !n.is_null() => nonce(n)?,
            _ => 0,
        },
        code: match v.get("code").and_then(Value::as_str) {
            Some(c) => value::decode_hex(c).ok_or_else(|| crate::msg!(TraceCodeNotHex))?,
            None => Vec::new(),
        },
    })
}

/// Storage slots and their values.
type Slots = Vec<([u8; 32], [u8; 32])>;

fn slots(v: &Value) -> Result<Slots, Fail> {
    v.get("storage")
        .and_then(Value::as_object)
        .into_iter()
        .flatten()
        .map(|(k, x)| {
            Ok((
                word(k)?,
                word(
                    x.as_str()
                        .ok_or_else(|| crate::msg!(TraceStorageNotString))?,
                )?,
            ))
        })
        .collect()
}

/// Folds transactions' state diffs (`prestateTracer`, diff mode), in block
/// order, into what they changed together. In diff mode `pre` holds each
/// changed account whole as it was, with the slots that were not empty and
/// changed; `post` holds only what changed, a slot that became empty left
/// out; an account in `pre` and not in `post` was deleted.
///
/// # Errors
/// A transaction's trace failed, is not in this form, or its `pre` is not
/// what the transactions before it left.
pub fn fold(entries: &[Value]) -> Result<Overlay, Fail> {
    let mut o = Overlay::default();
    for (k, e) in entries.iter().enumerate() {
        let which = || match e.get("txHash").and_then(Value::as_str) {
            Some(h) => crate::msg!(TraceTxIndexHash, k: count(k), hash: quote(h, QuoteBy::Node)),
            None => crate::msg!(TraceTxIndex, k: count(k)),
        };
        if let Some(err) = e.get("error") {
            return Err(crate::msg!(TraceTxNotTraced,
                tx: nested(which()),
                err: quote(err, QuoteBy::Node)
            ));
        }
        let r = e.get("result").unwrap_or(e);
        let empty = serde_json::Map::new();
        let pre = r.get("pre").and_then(Value::as_object).unwrap_or(&empty);
        let post = r.get("post").and_then(Value::as_object).unwrap_or(&empty);
        if r.get("pre").is_none() && r.get("post").is_none() {
            return Err(crate::msg!(TraceNotPrestateDiff, tx: nested(which())));
        }
        // Each `pre` must be what the transactions before left.
        for (key, p) in pre {
            let a = address(key)?;
            let was = whole(p)?;
            if let Some(known) = o.accounts.get(&a)
                && *known != was
            {
                return Err(crate::msg!(TraceInconsistentAccount,
                    tx: nested(which()),
                    key: quote(key, QuoteBy::Node)
                ));
            }
            for (slot, v) in slots(p)? {
                let known = o
                    .storage
                    .get(&(a, slot))
                    .copied()
                    .or_else(|| o.cleared.contains(&a).then_some([0; 32]));
                if known.is_some_and(|x| x != v) {
                    return Err(crate::msg!(TraceInconsistentSlot,
                        tx: nested(which()),
                        key: quote(key, QuoteBy::Node),
                        slot: hash(value::hex(&slot))
                    ));
                }
            }
        }
        for key in pre.keys().filter(|k| !post.contains_key(*k)) {
            let a = address(key)?;
            o.accounts.insert(a, AccountState::default());
            o.storage.retain(|(x, _), _| *x != a);
            o.cleared.insert(a);
        }
        for (key, q) in post {
            let a = address(key)?;
            let mut acc = match (o.accounts.get(&a), pre.get(key)) {
                (Some(known), _) => known.clone(),
                (None, Some(p)) => whole(p)?,
                (None, None) => AccountState::default(),
            };
            if let Some(b) = q.get("balance").filter(|b| !b.is_null()) {
                acc.balance = super::quantity(b, Field::FieldTraceBalance)?;
            }
            if let Some(n) = q.get("nonce").filter(|n| !n.is_null()) {
                acc.nonce = nonce(n)?;
            }
            if let Some(c) = q.get("code").and_then(Value::as_str) {
                acc.code = value::decode_hex(c).ok_or_else(|| crate::msg!(TraceCodeNotHex))?;
            }
            o.accounts.insert(a, acc);
            if let Some(p) = pre.get(key) {
                for (slot, _) in slots(p)? {
                    o.storage.insert((a, slot), [0; 32]);
                }
            }
            for (slot, v) in slots(q)? {
                o.storage.insert((a, slot), v);
            }
        }
        o.transactions += 1;
    }
    Ok(o)
}

/// Places a mined transaction: its block, its index, and (from the node's
/// trace of the block) what the transactions before it changed.
///
/// # Errors
/// The transaction or its block could not be read, or it is not mined. A
/// trace the node refuses, or one that is not consistent, is not an error:
/// it is [`Position::before`]'s `Err`.
pub async fn position<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    tx: [u8; 32],
) -> Result<Position, Fail> {
    position_from(ctx, settings, chain_id, tx, None).await
}

/// [`position`], from the transaction and its block as already read (a
/// transaction entered by its hash: read once, not again here).
///
/// # Errors
/// As [`position`].
pub async fn position_from<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    tx: [u8; 32],
    read: Option<(Value, RpcUsed, Value)>,
) -> Result<Position, Fail> {
    let rpcs = Rpcs::resolve(ctx, settings, chain_id).await;
    let hash = value::hex(&tx);
    let (t, used, known_block) = match read {
        Some((t, used, block)) => (t, used, Some(block)),
        None => {
            let (t, used) = rpc_value(ctx, &rpcs, "eth_getTransactionByHash", json!([hash]))
                .await
                .map_err(|e| {
                    crate::msg!(PosTxUnread, hash: hash(&hash), chain: ident(chain_id), why: nested(e))
                })?;
            (t, used, None)
        }
    };
    let block_hash: [u8; 32] = match t.get("blockHash").and_then(Value::as_str) {
        Some(h) => value::decode_hex(h)
            .and_then(|b| b.try_into().ok())
            .ok_or_else(|| crate::msg!(PosTxBlockHashNot32))?,
        None => return Err(crate::msg!(PosTxNotInBlockYet, hash: hash(&hash))),
    };
    let index = small(&t["transactionIndex"], Field::FieldTxIndex)?;
    let by_hash = |h: &[u8; 32]| json!([value::hex(h), false]);
    let block = match known_block {
        Some(b) => super::header(&b).map_err(|e| crate::msg!(PosTxBlockUnread, why: nested(e)))?,
        None => {
            block(ctx, &rpcs, by_hash(&block_hash), "eth_getBlockByHash")
                .await
                .map_err(|e| crate::msg!(PosTxBlockUnread, why: nested(e)))?
                .0
        }
    };
    if block.hash != block_hash {
        return Err(crate::msg!(PosTxBlockNotRead));
    }
    if small(&t["blockNumber"], Field::FieldTxBlockNumber)? != block.number {
        return Err(crate::msg!(PosTxBlockNumberMismatch));
    }
    let (parent, _) = super::block(
        ctx,
        &rpcs,
        by_hash(&block.parent_hash),
        "eth_getBlockByHash",
    )
    .await
    .map_err(|e| crate::msg!(SimParentBlockUnread, why: nested(e)))?;
    let (before, before_refusals, trace_rpc) = if index == 0 {
        (Ok(Overlay::default()), Vec::new(), None)
    } else {
        traced(ctx, &rpcs, &block, tx, index).await
    };
    Ok(Position {
        chain_id,
        tx,
        index,
        block,
        parent,
        rpc: Some(used),
        before,
        before_refusals,
        trace_rpc,
    })
}

async fn traced<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    block: &Header,
    tx: [u8; 32],
    index: u64,
) -> (
    Result<Overlay, Fail>,
    Vec<crate::contract_source::rpcs::EndpointRefusal>,
    Option<RpcUsed>,
) {
    let params = json!([
        value::hex(&block.hash),
        { "tracer": "prestateTracer", "tracerConfig": { "diffMode": true } }
    ]);
    // One call: the endpoints' refusals kept as they came, typed.
    match rpcs.call(ctx, "debug_traceBlockByHash", &params).await {
        Err(f) => {
            let why = crate::msg!(TraceNodeDidNotTrace, why: nested(super::failure(&f)));
            let refusals = if f.reverted { Vec::new() } else { f.refusals };
            (Err(why), refusals, None)
        }
        Ok((json, used)) => (fold_traced(&json, tx, index), Vec::new(), Some(used)),
    }
}

/// The block's trace (as JSON text) folded up to `index`.
fn fold_traced(json: &str, tx: [u8; 32], index: u64) -> Result<Overlay, Fail> {
    let method = "debug_traceBlockByHash";
    let trace: Value = serde_json::from_str(json)
        .map_err(|_| crate::msg!(RpcAnsweredNotJson, method: ident(method)))?;
    if trace.is_null() {
        return Err(crate::msg!(RpcAnsweredNull, method: ident(method)));
    }
    let entries = trace.as_array().ok_or_else(|| crate::msg!(TraceNotList))?;
    let i = usize::try_from(index).map_err(|_| crate::msg!(TraceIndexTooLarge))?;
    let Some(own) = entries.get(i) else {
        return Err(crate::msg!(TraceTooShort, n: count(entries.len()), index: count(index)));
    };
    // Where the trace names its transactions, the one at the index is this one.
    if let Some(h) = own.get("txHash").and_then(Value::as_str)
        && !h.eq_ignore_ascii_case(&value::hex(&tx))
    {
        return Err(
            crate::msg!(TraceOtherTxAtIndex, hash: quote(h, QuoteBy::Node), index: count(index)),
        );
    }
    fold(&entries[..i])
}

#[cfg(test)]
mod tests {
    use super::*;

    const A: &str = "0x00000000000000000000000000000000000000aa";
    const S1: &str = "0x0000000000000000000000000000000000000000000000000000000000000001";
    const S2: &str = "0x0000000000000000000000000000000000000000000000000000000000000002";

    fn a() -> [u8; 20] {
        address(A).unwrap()
    }

    #[test]
    fn folds_changes_in_order() {
        let entries = vec![
            json!({ "txHash": "0x01", "result": {
                "pre": { A: { "balance": "0x10", "nonce": 1, "storage": { S1: "0x05" } } },
                "post": { A: { "balance": "0x20", "storage": { S1: "0x06", S2: "0x07" } } }
            }}),
            // Slot 1 becomes empty (only in pre), the nonce moves.
            json!({ "txHash": "0x02", "result": {
                "pre": { A: { "balance": "0x20", "nonce": 1, "storage": { S1: "0x06" } } },
                "post": { A: { "nonce": 2 } }
            }}),
        ];
        let o = fold(&entries).unwrap();
        assert_eq!(o.transactions, 2);
        assert_eq!(o.accounts[&a()].balance, BigUint::from(0x20u32));
        assert_eq!(o.accounts[&a()].nonce, 2);
        assert_eq!(o.storage[&(a(), word(S1).unwrap())], [0; 32]);
        assert_eq!(o.storage[&(a(), word(S2).unwrap())], word("0x07").unwrap());
    }

    #[test]
    fn refuses_a_trace_that_disagrees_with_itself() {
        let entries = vec![
            json!({ "result": { "pre": { A: { "balance": "0x10" } }, "post": { A: { "balance": "0x20" } } } }),
            json!({ "result": { "pre": { A: { "balance": "0x11" } }, "post": { A: { "balance": "0x30" } } } }),
        ];
        assert!(fold(&entries).unwrap_err().contains("not consistent"));
        let slot = vec![
            json!({ "result": { "pre": { A: { "balance": "0x1", "storage": { S1: "0x05" } } },
                                "post": { A: { "storage": { S1: "0x06" } } } } }),
            json!({ "result": { "pre": { A: { "balance": "0x1", "storage": { S1: "0x05" } } },
                                "post": { A: { "storage": { S1: "0x07" } } } } }),
        ];
        assert!(fold(&slot).unwrap_err().contains("slot"));
    }

    #[test]
    fn a_deleted_account_reads_empty() {
        let entries = vec![
            json!({ "result": { "pre": { A: { "balance": "0x1", "code": "0x6000", "storage": { S1: "0x05" } } },
                                "post": {} } }),
        ];
        let o = fold(&entries).unwrap();
        assert_eq!(o.accounts[&a()], AccountState::default());
        assert!(o.cleared.contains(&a()));
        assert!(!o.storage.contains_key(&(a(), word(S1).unwrap())));
    }

    #[test]
    fn a_failed_trace_is_refused() {
        let entries = vec![json!({ "txHash": "0x01", "error": "execution timeout" })];
        assert!(fold(&entries).unwrap_err().contains("could not trace"));
    }
}
