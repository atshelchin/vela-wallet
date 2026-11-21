//! Turns a classification into what Inspect shows, sorted by how much it can
//! be trusted:
//!
//! - **facts**: read straight from the request (normalized, never guessed);
//! - **risks**: properties of the request that can hurt the signer, as far
//!   as its shape alone shows them;
//! - **inferences**: conclusions drawn from the shape of the request that
//!   could be wrong, each saying what it rests on and what it cannot confirm.
//!
//! The wording is a rule, not decoration: a fact never interprets, an
//! inference always hedges, and nothing anywhere claims a request is safe.
//! An empty risk list means "nothing found at this stage", and [`SCOPE`] says so.

use facet::Facet;

use super::evidence::Basis;
use super::gist::{AccountCard, Gist};
use super::{
    Slot,
    contracts::{self, ContractSection},
    permissions,
    rendering::ReadableSection,
    signature::{self, SignatureSection},
    simulation::SimulationSection,
};
use serde::{Deserialize, Serialize};

use crate::clear_signing::value;
use crate::sign_request::{
    CallBatch, CallKind, Classified, ClassifyError, Domain, EntryPointVersion, Message,
    MessageContent, Note, RawSign, SignMethod, SignRequest, Transaction, TxType, TypedData,
    TypedDataVersion, UserOpSource, UserOperation,
};

/// Shown with every result. Classification is not a safety check.
pub const SCOPE: &str = "This is a classification, not a safety check. It identifies what kind \
     of signature is requested, what the request literally contains, where called code's sources \
     and ABI come from, what the call's arguments are under that ABI, how an ERC-7730 descriptor \
     describes the request where the registry has one, and what running it on current state \
     changes where it can be simulated. A simulation shows that state at that block, not the \
     chain the request will meet, so an empty risk list does not mean the request is safe.";

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Report {
    pub method: String,
    /// The analysis this request would go to, in words.
    pub kind: String,
    pub scope: String,
    /// The point of the request, as structured items restating what the
    /// sections below state: what the UI shows first.
    pub gist: Gist,
    /// The Simple view as data: built from the gist and this report.
    pub brief: super::brief::Brief,
    /// The request's own fields, typed.
    pub request: Option<super::overview::RequestEnvelope>,
    /// The request's chain, named (by elume's table or the chain directory).
    pub chain: Option<super::overview::ChainIdentity>,
    /// The page's first part: what the request means, what this run does,
    /// what may follow (the three questions), from the brief and the layers.
    pub overview: super::overview::Overview,
    /// Every statement of the report, each in the one layer its basis says.
    pub layers: super::overview::Layers,
    pub facts: Vec<Fact>,
    pub risks: Vec<Finding>,
    /// What the request does, read from it (assets it sends): effects, not
    /// risk indicators, and each an inference resting on a selector.
    pub effects: Vec<Finding>,
    pub inferences: Vec<Finding>,
    /// One section per called contract: where its sources and ABI come from.
    pub contracts: Vec<ContractSection>,
    /// One section per call or typed message: its ERC-7730 rendering.
    pub readable: Vec<ReadableSection>,
    /// What running the request against current state does, when it can be run.
    pub simulation: Option<SimulationSection>,
    /// For typed data: the digest signed, and what the signature permits.
    pub signature: Option<SignatureSection>,
    /// The addresses the gist names that no contract section covers
    /// (spenders, recipients, delegates): what the report read of each.
    pub accounts: Vec<AccountCard>,
    /// The address lists and providers asked, and how each answered.
    pub lists: super::context::ListsView,
    /// The ERC-8213 digests of the request, to compare with a wallet's.
    pub digests: crate::digest::Digests,
    /// Each top-level call's three views: descriptor, ABI-decoded, raw.
    pub views: Vec<crate::views::CallViews>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Fact {
    pub label: String,
    pub value: String,
    /// How the value is known.
    pub basis: Basis,
    /// `value`'s values, typed, so the shell words it (round 21); `None`
    /// where the fact has none typed yet.
    pub typed: Option<super::details::StatementDetail>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Finding {
    pub title: String,
    pub detail: String,
    /// What the finding rests on.
    pub basis: Basis,
    /// `detail`'s values, typed, so the shell words it (round 21); `None`
    /// where the finding has none typed yet.
    pub typed: Option<super::details::StatementDetail>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ErrorView {
    pub title: String,
    pub detail: String,
    /// Calldata pasted alone: what its first four bytes match in the core's
    /// own table, and its arguments read so (an inference: the selector is
    /// all that matched; no contract was looked at). `None` otherwise.
    pub calldata: Option<super::arguments::CallView>,
    pub calldata_basis: Option<Basis>,
}

pub(super) fn report(classified: &Classified, slots: &[Slot]) -> Report {
    let mut r = Builder::default();
    match &classified.envelope {
        None => r.fact("Method", classified.method.name()),
        Some(e) => {
            r.fact("Method", "not stated: the request has no JSON-RPC envelope");
            r.facts.push(Fact {
                label: "Envelope".into(),
                value: format!(
                    "none: read as {} because it has {}",
                    e.shape,
                    e.because.join(", ")
                ),
                basis: Basis::Inference,
                typed: None,
            });
        }
    }

    let kind = match &classified.request {
        SignRequest::Transaction(tx) => {
            r.transaction(classified.method, tx, classified.envelope.is_some());
            "Transaction"
        }
        SignRequest::Calls(batch) => {
            r.calls(batch);
            "Batch of calls (EIP-5792)"
        }
        SignRequest::TypedData(td) => {
            r.typed_data(td);
            "Typed data (EIP-712)"
        }
        SignRequest::Message(message) => {
            r.message(message);
            "Message (personal_sign)"
        }
        SignRequest::RawSign(raw) => {
            r.raw_sign(raw);
            "Raw signature (eth_sign)"
        }
        SignRequest::UserOperation(op) => {
            r.user_operation(op, classified.envelope.is_some());
            "ERC-4337 user operation"
        }
        SignRequest::Authorization(b) => {
            r.bare_authorization(b);
            "EIP-7702 authorization"
        }
    };

    for note in &classified.notes {
        r.risks.push(note_finding(note));
    }

    Report {
        method: if classified.envelope.is_some() {
            crate::sign_request::NOT_STATED.to_owned()
        } else {
            classified.method.name().to_owned()
        },
        kind: kind.to_owned(),
        scope: SCOPE.to_owned(),
        gist: Gist::default(),
        brief: super::brief::Brief::default(),
        request: None,
        chain: None,
        overview: super::overview::Overview::default(),
        layers: super::overview::Layers::default(),
        facts: r.facts,
        risks: r.risks,
        effects: r.effects,
        inferences: r.inferences,
        contracts: slots.iter().map(contracts::section).collect(),
        readable: Vec::new(),
        simulation: None,
        signature: match &classified.request {
            SignRequest::TypedData(td) if td.version != TypedDataVersion::V1 => {
                let mut s = signature::section(&td.json, &td.signer, &td.undetermined);
                // The wallet's chain, stated beside the typed data, and the
                // domain's: a signature for another chain than the wallet's.
                if let (Some(wallet), Some(domain)) =
                    (td.wallet_chain, td.domain.as_ref().and_then(|d| d.chain_id))
                    && wallet != domain
                {
                    s.risks.push(Finding {
                        title: "The typed data is for another chain".into(),
                        detail: format!(
                            "The request states chain {wallet} beside the typed data; its domain names chain \
                             {domain}. The signature is for chain {domain}: it is checked there, whatever chain \
                             the wallet is on."
                        ),
                        basis: Basis::request(),
                        typed: Some(super::StatementDetail::TypedDataOtherChain {
                            request_chain: wallet,
                            domain_chain: domain,
                        }),
                    });
                }
                Some(s)
            }
            _ => None,
        },
        accounts: Vec::new(),
        lists: super::context::ListsView::default(),
        digests: crate::digest::Digests::default(),
        views: Vec::new(),
    }
}

pub(super) fn error(error: &ClassifyError) -> ErrorView {
    let (title, detail) = match error {
        ClassifyError::InvalidJson => (
            "Not valid JSON",
            "Paste one JSON-RPC request, such as \
             {\"method\": \"personal_sign\", \"params\": [\"0x…\", \"0x…\"]}."
                .to_owned(),
        ),
        ClassifyError::NotARequest => (
            "Not a request",
            "Expected a single JSON object with a string \"method\".".to_owned(),
        ),
        ClassifyError::UnsupportedMethod { method } => (
            "Not a signature request",
            format!(
                "\"{method}\" does not ask for a signature. Inspect understands \
                 eth_sendTransaction, eth_signTransaction, wallet_sendCalls, \
                 eth_signTypedData (v1, v3, v4), personal_sign, eth_sign and \
                 eth_sendUserOperation."
            ),
        ),
        ClassifyError::InvalidParams { reason } => (
            "Malformed parameters",
            format!("The method is recognized but its parameters are not usable: {reason}."),
        ),
        ClassifyError::UnknownObject => (
            "Not a request elume reads",
            "The object has no \"method\", and it is neither a transaction ({\"to\", \"data\", \"value\", …}), \
             EIP-712 typed data ({\"types\", \"primaryType\", \"domain\", \"message\"}), an ERC-4337 user \
             operation ({\"sender\", \"nonce\", \"callData\", …}) nor a Safe transaction as Safe exports it."
                .to_owned(),
        ),
        ClassifyError::Ambiguous { shapes } => (
            "More than one way to read it",
            format!(
                "The object has no \"method\" and fits {}: it is not read as either. Paste it as a JSON-RPC \
                 request that names its method.",
                shapes.join(" and ")
            ),
        ),
        ClassifyError::CalldataOnly => (
            "Calldata only",
            "This is calldata only: add the address it is sent to (a transaction object with \"to\" and \
             \"data\", and \"from\" to simulate it)."
                .to_owned(),
        ),
        ClassifyError::RawTransaction { kind } => (
            "A raw transaction",
            format!(
                "This reads as a raw {kind}. Decoding raw transactions is not supported yet: paste the \
                 transaction object, or the JSON-RPC request, instead."
            ),
        ),
    };
    ErrorView {
        title: title.to_owned(),
        detail,
        calldata: None,
        calldata_basis: None,
    }
}

/// The error for `input`: calldata alone is also read as the function of
/// the core's own table its selector matches, if any.
pub(super) fn error_for(error: &ClassifyError, input: &str) -> ErrorView {
    let mut view = self::error(error);
    if *error == ClassifyError::CalldataOnly {
        let text = input.trim().trim_matches('"');
        if let Some(call) = value::decode_hex(text).and_then(|d| super::arguments::reading_of(&d)) {
            view.detail.push_str(&format!(
                " Its first four bytes match {} in elume's own table, and its arguments are read so below; another \
                 function can share those four bytes.",
                call.signature
            ));
            view.calldata = Some(call);
            view.calldata_basis = Some(Basis::Inference);
        }
    }
    view
}

// ---------------------------------------------------------------------------

#[derive(Default)]
struct Builder {
    facts: Vec<Fact>,
    risks: Vec<Finding>,
    effects: Vec<Finding>,
    inferences: Vec<Finding>,
}

const NOT_SET: &str = "not set";

impl Builder {
    /// Every fact here is read from the request itself.
    fn fact(&mut self, label: impl Into<String>, value: impl Into<String>) {
        self.facts.push(Fact {
            label: label.into(),
            value: value.into(),
            basis: Basis::request(),
            typed: None,
        });
    }

    fn opt_fact(&mut self, label: &str, value: Option<impl ToString>) {
        self.fact(
            label,
            value.map_or_else(|| NOT_SET.to_owned(), |v| v.to_string()),
        );
    }

    fn inference(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.inferences.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::Inference,
            typed: None,
        });
    }

    /// A property of the request as written (its shape, its fields).
    fn risk(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.risks.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::request(),
            typed: None,
        });
    }

    /// Where a deployment creates its contract: fixed by the sender and the
    /// nonce (CREATE), so known here only when the request sets both.
    fn deployment_address(&mut self, tx: &Transaction) {
        let sender = tx.from.as_deref().and_then(value::address);
        let nonce = tx
            .nonce
            .as_deref()
            .and_then(value::parse_bigint)
            .and_then(|n| u64::try_from(n).ok());
        let (text, basis) = match (sender, nonce) {
            (Some(sender), Some(nonce)) => (
                format!(
                    "{} (if the transaction is included)",
                    value::hex(&crate::simulate::create_address(sender, nonce))
                ),
                Basis::verified(format!(
                    "computed here from the request's sender and nonce {nonce}: keccak(rlp([sender, nonce]))"
                )),
            ),
            (None, _) => (
                "unknown: the request names no sender".to_owned(),
                Basis::inconclusive("CREATE's address follows from the sender and its nonce"),
            ),
            (Some(_), None) => (
                "unknown: it depends on the nonce, which the request leaves to the wallet"
                    .to_owned(),
                Basis::inconclusive(
                    "CREATE's address follows from the sender's nonce when the transaction is included; the \
                     simulation below shows it at the current nonce",
                ),
            ),
        };
        self.facts.push(Fact {
            label: "Contract address".into(),
            value: text,
            basis,
            typed: None,
        });
    }

    /// Permission-granting calls in the data (allowances, ownership,
    /// upgrades…), by selector: inferences, each saying so.
    fn permissions(&mut self, to: Option<&str>, data: Option<&str>, sender: Option<&str>) {
        let (Some(to), Some(data)) = (
            to.and_then(value::address),
            data.and_then(value::decode_hex),
        ) else {
            return;
        };
        let sender = sender.and_then(value::address);
        let scan = permissions::scan(to, &data, sender);
        self.risks.extend(scan.risks);
        self.effects.extend(scan.effects);
    }

    fn calldata_facts(&mut self, data: Option<&str>) {
        self.calldata_facts_of(data, false);
    }

    /// A creation's data is the code it deploys (init code): no function
    /// is called, so no selector is said of it.
    fn calldata_facts_of(&mut self, data: Option<&str>, creation: bool) {
        match data {
            None => self.fact("Calldata", "none"),
            Some(data) if creation => {
                self.fact("Init code", byte_count(data));
                if let Some(f) = self.facts.last_mut() {
                    f.typed = Some(super::StatementDetail::InitCode {
                        bytes: u32::try_from(data.len().saturating_sub(2) / 2).unwrap_or(u32::MAX),
                    });
                }
            }
            Some(data) => {
                self.fact("Calldata", byte_count(data));
                if let Some(selector) = selector_of(data) {
                    self.fact("Function selector", selector);
                }
            }
        }
    }

    fn transaction(&mut self, method: SignMethod, tx: &Transaction, bare: bool) {
        self.fact(
            "Broadcast",
            if bare {
                "not stated: a bare transaction object does not say whether it is sent or only signed"
            } else if method == SignMethod::EthSendTransaction {
                "yes: signed and sent to the network"
            } else {
                "no: signed only; whoever receives it can send it later"
            },
        );
        self.opt_fact("From", tx.from.as_deref());
        self.fact(
            "To",
            tx.to.as_deref().unwrap_or("none (no recipient field)"),
        );
        self.opt_fact("Value (wei, hex)", tx.value.as_deref());
        // The same number in the coin's own unit (the EVM's native coin has
        // 18 decimals on every chain): arithmetic on the field, nothing read.
        if let Some(amount) = tx.value.as_deref().and_then(native_amount) {
            self.fact("Value", format!("{amount} {}", native_coin(tx.chain_id)));
        }
        self.opt_fact("Chain ID", tx.chain_id);
        if let Some(nonce) = &tx.nonce {
            self.fact("Nonce", nonce);
        }
        if let Some(gas) = &tx.gas {
            self.fact("Gas limit", gas);
        }
        self.calldata_facts_of(tx.data.as_deref(), tx.kind == CallKind::Deployment);
        for (i, auth) in tx.authorizations.iter().enumerate() {
            let clears = auth
                .address
                .trim_start_matches("0x")
                .chars()
                .all(|c| c == '0');
            self.fact(
                format!("Authorization {}", i + 1),
                format!(
                    "{} on {}",
                    if clears {
                        "clear the account's delegation (the zero address)".to_owned()
                    } else {
                        format!("delegate to {}", auth.address)
                    },
                    match auth.chain_id {
                        Some(0) => "every chain (chain ID 0)".to_owned(),
                        Some(id) => format!("chain {id}"),
                        None => "an unstated chain".to_owned(),
                    }
                ),
            );
            // Valid on every chain, if it is valid at all: not said of a
            // tuple whose signature recovers no signer.
            let unsigned_or_valid = !matches!(
                super::delegation::judge(auth, tx.chain_id),
                super::delegation::Tuple::Skipped(_)
            );
            if auth.chain_id == Some(0) && unsigned_or_valid {
                self.risk(
                    "An authorization valid on every chain",
                    format!(
                        "Authorization {} is for chain ID 0: the same signed tuple delegates the account on every \
                         EVM chain where the account's nonce matches it, not only on this one.",
                        i + 1
                    ),
                );
                if let Some(f) = self.risks.last_mut() {
                    f.typed = Some(super::StatementDetail::AuthorizationAllChains {
                        delegate: value::address(&auth.address)
                            .map(|a| value::checksum(&a))
                            .unwrap_or_else(|| auth.address.clone()),
                    });
                }
            }
            match super::delegation::judge(auth, tx.chain_id) {
                super::delegation::Tuple::Unsigned => {}
                super::delegation::Tuple::Signed { authority, .. } => {
                    let who = crate::clear_signing::value::checksum(&authority);
                    self.facts.push(Fact {
                        label: format!("Authorization {} signed by", i + 1),
                        value: if tx.from.as_deref().is_some_and(|f| f.eq_ignore_ascii_case(&who)) {
                            format!("{who}, the sender")
                        } else {
                            format!("{who}, not the sender: it delegates that account, not the sender's")
                        },
                        basis: Basis::verified(
                            "recovered here from the tuple's signature over keccak(0x05 ‖ rlp([chain_id, address, \
                             nonce])), as EIP-7702 defines it",
                        ),
                        typed: None,
                    });
                }
                super::delegation::Tuple::Skipped(why) => self.risk(
                    "An authorization would be skipped",
                    format!(
                        "Authorization {} would be skipped by the protocol: {why}. No delegation follows from it.",
                        i + 1
                    ),
                ),
                super::delegation::Tuple::Undetermined(why) => self.risks.push(Finding {
                    title: "Whether an authorization applies is not determined".into(),
                    detail: format!("Authorization {}: {why}.", i + 1),
                    basis: Basis::inconclusive("not determined from the request"),
                    typed: None,
                }),
            }
        }

        if tx.kind == CallKind::Deployment {
            self.deployment_address(tx);
        }
        self.call_kind_inference(None, &tx.kind, tx.to.as_deref());
        self.permissions(tx.to.as_deref(), tx.data.as_deref(), tx.from.as_deref());
        let (name, detail) = match tx.tx_type {
            TxType::Unspecified => (
                "not stated",
                "No type and no type-specific fields: the wallet decides.",
            ),
            TxType::Legacy => ("legacy", "Taken from `type`, or from `gasPrice`."),
            TxType::AccessList => (
                "access list (EIP-2930)",
                "Taken from `type`, or from `accessList`.",
            ),
            TxType::DynamicFee => (
                "dynamic fee (EIP-1559)",
                "Taken from `type`, or from the EIP-1559 fee fields.",
            ),
            TxType::Blob => (
                "blob (EIP-4844)",
                "Taken from `type`, or from the blob fields.",
            ),
            TxType::SetCode => (
                "set code (EIP-7702)",
                "Taken from `type`, or from the authorization list.",
            ),
        };
        self.inference(format!("Transaction type: {name}"), detail);
    }

    fn calls(&mut self, batch: &CallBatch) {
        self.opt_fact("Version", batch.version.as_deref());
        if let Some(id) = &batch.id {
            self.fact("Batch ID", id);
        }
        self.opt_fact("From", batch.from.as_deref());
        self.opt_fact("Chain ID", batch.chain_id);
        self.fact(
            "Atomic required",
            match batch.atomic_required {
                Some(true) => "yes",
                Some(false) => "no",
                None => NOT_SET,
            },
        );
        self.fact(
            "Capabilities requested",
            if batch.capabilities.is_empty() {
                "none".to_owned()
            } else {
                batch.capabilities.join(", ")
            },
        );
        self.fact("Calls", batch.calls.len().to_string());
        for (i, call) in batch.calls.iter().enumerate() {
            let n = i + 1;
            self.fact(
                format!("Call {n}"),
                format!(
                    "to {} · value {} · calldata {}",
                    call.to.as_deref().unwrap_or("none"),
                    call.value.as_deref().unwrap_or(NOT_SET),
                    call.data.as_deref().map_or_else(
                        || "none".to_owned(),
                        |d| {
                            match selector_of(d) {
                                Some(sel) => format!("{} (selector {sel})", byte_count(d)),
                                None => byte_count(d),
                            }
                        }
                    ),
                ),
            );
            // The value in the coin's own unit, as for a transaction.
            if let Some(amount) = call
                .value
                .as_deref()
                .and_then(native_amount)
                .filter(|a| a != "0")
            {
                self.fact(
                    format!("Call {n} value"),
                    format!("{amount} {}", native_coin(batch.chain_id)),
                );
            }
            self.call_kind_inference(Some(n), &call.kind, call.to.as_deref());
            self.permissions(
                call.to.as_deref(),
                call.data.as_deref(),
                batch.from.as_deref(),
            );
        }
    }

    fn call_kind_inference(&mut self, call: Option<usize>, kind: &CallKind, to: Option<&str>) {
        let prefix = call.map_or_else(String::new, |n| format!("Call {n}: "));
        match kind {
            CallKind::NativeTransfer => self.inference(
                format!("{prefix}plain transfer, by shape"),
                "There is no calldata, so no function is named. If the recipient is a contract, \
                 its receive or fallback code still runs; this has not been checked.",
            ),
            CallKind::ContractCall {
                selector: Some(selector),
            } => self.inference(
                format!("{prefix}contract call"),
                format!(
                    "Calls function {selector} on {}. The contract check below identifies the \
                     function and decodes its arguments where it can; the ERC-7730 section shows \
                     how a descriptor describes them, where one exists.",
                    to.unwrap_or("the recipient")
                ),
            ),
            CallKind::ContractCall { selector: None } => self.inference(
                format!("{prefix}call without a function selector"),
                "The calldata is shorter than 4 bytes, so it names no function; the \
                 recipient's fallback code would receive it.",
            ),
            CallKind::Deployment => self.inference(
                format!("{prefix}contract deployment"),
                "There is no recipient, so the calldata is used as init code for a new \
                 contract. What that contract does has not been examined.",
            ),
        }
    }

    fn typed_data(&mut self, td: &TypedData) {
        self.typed_data_facts(td);
        if td.version == TypedDataVersion::V1 {
            self.fact("Structure", "a flat list of typed values (v1)");
        }
    }

    fn typed_data_facts(&mut self, td: &TypedData) {
        self.fact(
            "Typed data version",
            match td.version {
                TypedDataVersion::V1 => "v1",
                TypedDataVersion::V3 => "v3",
                TypedDataVersion::V4 => "v4",
            },
        );
        self.fact("Signer", &td.signer);
        if let Some(primary) = &td.primary_type {
            self.fact("Primary type", primary);
        }
        if let Some(domain) = &td.domain {
            self.domain_facts(domain);
        }
    }

    fn domain_facts(&mut self, domain: &Domain) {
        self.opt_fact("Domain name", domain.name.as_deref());
        self.opt_fact("Domain version", domain.version.as_deref());
        self.opt_fact("Domain chain ID", domain.chain_id);
        self.opt_fact("Verifying contract", domain.verifying_contract.as_deref());
        if let Some(salt) = &domain.salt {
            self.fact("Domain salt", salt);
        }
    }

    fn message(&mut self, message: &Message) {
        self.fact("Signer", &message.signer);
        let bytes = match &message.content {
            MessageContent::Text { text } => Some(text.as_bytes().to_vec()),
            MessageContent::Bytes { hex } => value::decode_hex(hex),
        };
        if let Some(bytes) = bytes {
            self.facts.push(Fact {
                label: "Signing digest (EIP-191)".into(),
                value: value::hex(&eip191(&bytes)),
                basis: Basis::verified(
                    "computed here: keccak256(\"\\x19Ethereum Signed Message:\\n\" ‖ length ‖ message), as personal_sign defines it",
                ),
                typed: None,
            });
        }
        match &message.content {
            MessageContent::Text { text } => {
                self.fact("Content", "UTF-8 text");
                self.fact("Text", text);
            }
            MessageContent::Bytes { hex } => {
                self.fact(
                    "Content",
                    format!("bytes that are not readable text, {}", byte_count(hex)),
                );
                self.fact("Bytes", hex);
            }
        }
        if message.sign_in
            && let MessageContent::Text { text } = &message.content
        {
            self.sign_in_fields(text);
        }
        self.off_chain_unknowns();
        if let MessageContent::Text { text } = &message.content
            && !message.sign_in
            && let Some(what) = mentions(text)
        {
            self.risks.push(Finding {
                title: "The message mentions what a transaction would".into(),
                detail: format!(
                    "The text mentions {what}. A message signature moves nothing by itself; what a verifier does \
                     with it is not known from the request."
                ),
                basis: Basis::verified("read here from the message's text"),
                typed: None,
            });
        }
        if message.sign_in {
            self.inference(
                "Looks like Sign-In with Ethereum (EIP-4361)",
                "The first line has the sign-in format. The domain it names has not been \
                 checked against the site asking for the signature, and the rest of the \
                 message has not been parsed.",
            );
        }
    }

    /// A Sign-In with Ethereum message's own fields, read from its lines as
    /// EIP-4361 lays them out (what each names is not checked here).
    fn sign_in_fields(&mut self, text: &str) {
        let read =
            || Basis::verified("read from the message's own lines, as EIP-4361 lays them out");
        let mut lines = text.lines();
        if let Some(domain) = lines
            .next()
            .and_then(|l| l.strip_suffix(" wants you to sign in with your Ethereum account:"))
        {
            self.facts.push(Fact {
                label: "Sign-in domain".into(),
                value: domain.to_owned(),
                basis: read(),
                typed: None,
            });
        }
        if let Some(account) = lines.next().filter(|l| l.starts_with("0x")) {
            self.facts.push(Fact {
                label: "Sign-in account".into(),
                value: account.trim().to_owned(),
                basis: read(),
                typed: None,
            });
        }
        const FIELDS: [(&str, &str); 8] = [
            ("URI: ", "URI"),
            ("Version: ", "version"),
            ("Chain ID: ", "chain ID"),
            ("Nonce: ", "nonce"),
            ("Issued At: ", "issued at"),
            ("Expiration Time: ", "expiration time"),
            ("Not Before: ", "not before"),
            ("Request ID: ", "request ID"),
        ];
        for line in text.lines() {
            for (key, name) in FIELDS {
                if let Some(v) = line.strip_prefix(key) {
                    self.facts.push(Fact {
                        label: format!("Sign-in {name}"),
                        value: v.trim().to_owned(),
                        basis: read(),
                        typed: None,
                    });
                }
            }
        }
        self.sign_in_checks(text);
    }

    /// EIP-4361's checks a message can be held to by its own text: its
    /// domain against its URI's host and its resources' hosts, its expiry.
    /// The domain is what the message claims; only the wallet sees the
    /// origin asking for the signature.
    fn sign_in_checks(&mut self, text: &str) {
        let read =
            || Basis::verified("read from the message's own lines, as EIP-4361 lays them out");
        let host = |uri: &str| -> Option<String> {
            let rest = uri.split_once("://").map_or(uri, |(_, r)| r);
            let authority = rest.split(['/', '?', '#']).next()?;
            let h = authority.rsplit('@').next()?.split(':').next()?;
            (!h.is_empty()).then(|| h.to_ascii_lowercase())
        };
        let Some(domain) = text
            .lines()
            .next()
            .and_then(|l| l.strip_suffix(" wants you to sign in with your Ethereum account:"))
        else {
            return;
        };
        let domain_host = host(domain).unwrap_or_else(|| domain.to_ascii_lowercase());
        self.inferences.push(Finding {
            title: "The sign-in domain is the message's claim".into(),
            detail: format!(
                "The message says {domain} asks for the signature. A wallet checks that against the site actually \
                 asking (EIP-4361); elume cannot see that site, so the domain is only what the message states."
            ),
            basis: Basis::claim("the message's own first line"),
            typed: None,
        });
        let field = |key: &str| {
            text.lines()
                .find_map(|l| l.strip_prefix(key))
                .map(str::trim)
        };
        if let Some(uri) = field("URI: ")
            && let Some(h) = host(uri)
            && h != domain_host
        {
            self.risks.push(Finding {
                title: "The sign-in URI is on another host than its domain".into(),
                detail: format!(
                    "The message names {domain} as the site, and its URI {uri} is on {h}: the session it signs \
                     into is {h}'s, not {domain}'s."
                ),
                basis: read(),
                typed: Some(super::StatementDetail::SignInUriHost {
                    domain: domain.to_string(),
                    uri: uri.to_owned(),
                    uri_host: h.clone(),
                }),
            });
        }
        let mut in_resources = false;
        let mut others: Vec<String> = Vec::new();
        for line in text.lines() {
            if line == "Resources:" {
                in_resources = true;
                continue;
            }
            if in_resources {
                match line.strip_prefix("- ") {
                    Some(r) => {
                        if let Some(h) = host(r.trim())
                            && h != domain_host
                            && !others.contains(&h)
                        {
                            others.push(h);
                        }
                    }
                    None => in_resources = false,
                }
            }
        }
        if !others.is_empty() {
            self.risks.push(Finding {
                title: "Sign-in resources on other hosts".into(),
                detail: format!(
                    "The message grants resources on {} besides its domain {domain}.",
                    others.join(", ")
                ),
                basis: read(),
                typed: Some(super::StatementDetail::SignInResourceHosts {
                    domain: domain.to_string(),
                    hosts: others.clone(),
                }),
            });
        }
        match (field("Issued At: "), field("Expiration Time: ")) {
            (_, None) => self.risks.push(Finding {
                title: "The sign-in has no expiration time".into(),
                detail: "The message states no Expiration Time: the session it signs into has no end it states."
                    .into(),
                basis: read(),
                typed: Some(super::StatementDetail::SignInNoExpiry),
            }),
            (Some(issued), Some(expires)) => {
                // RFC 3339 dates: their years, when far apart.
                let year = |t: &str| t.get(..4).and_then(|y| y.parse::<i32>().ok());
                if let (Some(a), Some(b)) = (year(issued), year(expires))
                    && b - a >= 1
                {
                    self.risks.push(Finding {
                        title: "The sign-in expires far in the future".into(),
                        detail: format!(
                            "Issued at {issued}, it expires at {expires}: the session it signs into lasts a year \
                             or more."
                        ),
                        basis: read(),
                        typed: Some(super::StatementDetail::SignInLongExpiry {
                            issued_at: issued.to_owned(),
                            expires_at: expires.to_owned(),
                            issued_unix: super::rfc3339_unix(issued),
                            expires_unix: super::rfc3339_unix(expires),
                        }),
                    });
                }
            }
            (None, Some(_)) => {}
        }
    }

    /// An EIP-7702 authorization alone: what it names, who signed it, and
    /// the hash a wallet signs.
    fn bare_authorization(&mut self, b: &crate::sign_request::BareAuthorization) {
        use super::delegation::{Tuple, judge};
        let auth = &b.authorization;
        let clears = auth
            .address
            .trim_start_matches("0x")
            .chars()
            .all(|c| c == '0');
        self.fact(
            "Authorization 1",
            format!(
                "{} on {}",
                if clears {
                    "clear the account's delegation (the zero address)".to_owned()
                } else {
                    format!("delegate to {}", auth.address)
                },
                match auth.chain_id {
                    Some(0) => "every chain (chain ID 0)".to_owned(),
                    Some(id) => format!("chain {id}"),
                    None => "an unstated chain".to_owned(),
                }
            ),
        );
        self.opt_fact("Authorization nonce", auth.nonce.as_deref());
        if let Some(s) = &b.signer {
            self.fact("Account asked to sign", s);
        }
        // What a wallet signs: keccak(0x05 ‖ rlp([chain_id, address, nonce])).
        if let (Some(chain), Some(a), Some(nonce)) = (
            auth.chain_id,
            value::address(&auth.address),
            auth.nonce
                .as_deref()
                .and_then(value::parse_bigint)
                .and_then(|n| u64::try_from(n).ok()),
        ) {
            self.facts.push(Fact {
                label: "Authorization hash (EIP-7702)".into(),
                value: value::hex(&super::delegation::authorization_hash(
                    &num_bigint::BigUint::from(chain),
                    a,
                    nonce,
                )),
                basis: Basis::verified(
                    "computed here: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), as EIP-7702 defines it",
                ),
                typed: None,
            });
        }
        if auth.chain_id == Some(0) && !matches!(judge(auth, Some(0)), Tuple::Skipped(_)) {
            self.risk(
                "An authorization valid on every chain",
                "The authorization is for chain ID 0: the same signed tuple delegates the account on every EVM \
                 chain where the account's nonce matches it, not only on one.",
            );
            if let Some(f) = self.risks.last_mut() {
                f.typed = Some(super::StatementDetail::AuthorizationAllChains {
                    delegate: value::address(&auth.address)
                        .map(|a| value::checksum(&a))
                        .unwrap_or_else(|| auth.address.clone()),
                });
            }
        }
        match judge(auth, auth.chain_id) {
            Tuple::Unsigned => self.facts.push(Fact {
                label: "Signature".into(),
                value: "none: the tuple is still to be signed".into(),
                basis: Basis::request(),
                typed: None,
            }),
            Tuple::Signed { authority, .. } => {
                let who = value::checksum(&authority);
                self.facts.push(Fact {
                    label: "Authorization 1 signed by".into(),
                    value: who.clone(),
                    basis: Basis::verified(
                        "recovered here from the tuple's signature over keccak(0x05 ‖ rlp([chain_id, address, \
                         nonce])), as EIP-7702 defines it",
                    ),
                    typed: None,
                });
                if b.signer
                    .as_deref()
                    .and_then(value::address)
                    .is_some_and(|s| s != authority)
                {
                    self.risk(
                        "The signature is another account's",
                        format!(
                            "The tuple's signature recovers {who}, not the account asked to sign it: it delegates \
                             {who}'s account."
                        ),
                    );
                }
            }
            Tuple::Skipped(why) => self.risk(
                "An authorization would be skipped",
                format!(
                    "The authorization would be skipped by the protocol: {why}. No delegation follows from it."
                ),
            ),
            Tuple::Undetermined(why) => self.risks.push(Finding {
                title: "Whether an authorization applies is not determined".into(),
                detail: format!("{why}."),
                basis: Basis::inconclusive("not determined from the request"),
                typed: None,
            }),
        }
        self.inference(
            "What the signed authorization does",
            "Signed, this tuple is a permission anyone holding it can include in an EIP-7702 transaction \
             (type 4), sent by any account: the protocol then sets the signer's account code to the delegate's, \
             and that code controls everything the account holds, until another authorization replaces it.",
        );
    }

    fn raw_sign(&mut self, raw: &RawSign) {
        self.fact("Signer", &raw.signer);
        self.fact("Data", &raw.data);
        self.fact("Length", byte_count(&raw.data));
        // The two digests a wallet may sign, to compare with the wallet's.
        if let Some(bytes) = value::decode_hex(&raw.data) {
            self.facts.push(Fact {
                label: "Digest if the wallet adds the message prefix".into(),
                value: value::hex(&eip191(&bytes)),
                basis: Basis::verified(
                    "computed here: keccak256(\"\\x19Ethereum Signed Message:\\n\" ‖ length ‖ bytes), as EIP-191 and geth define it",
                ),
                typed: None,
            });
            if bytes.len() == 32 {
                self.facts.push(Fact {
                    label: "Digest if the wallet signs the bytes as they are".into(),
                    value: value::hex(&bytes),
                    basis: Basis::verified("the 32 bytes themselves, as the request carries them"),
                    typed: None,
                });
            }
        }
        self.off_chain_unknowns();
    }

    /// What holds for every off-chain message signature: the request does
    /// not say what accepts it, nor where.
    fn off_chain_unknowns(&mut self) {
        let open = || Basis::inconclusive("not determined from the request");
        self.risks.push(Finding {
            title: "What accepts this signature".into(),
            detail: "A message signature is checked by whatever code or service it is handed to; the request does \
                     not say which, so what it is accepted as is not determined."
                .into(),
            basis: open(),
            typed: None,
        });
        self.risks.push(Finding {
            title: "Where this signature is used".into(),
            detail: "Nothing in a message signature binds it to a site, contract or chain unless its text does; \
                     where it will be used is not determined from the request."
                .into(),
            basis: open(),
            typed: None,
        });
    }

    fn user_operation(&mut self, op: &UserOperation, bare: bool) {
        match &op.source {
            UserOpSource::Bundler if bare => {
                self.fact("Submitted as", "not stated: the operation was pasted alone")
            }
            UserOpSource::Bundler => {
                self.fact("Submitted as", "eth_sendUserOperation (bundler RPC)")
            }
            UserOpSource::TypedData(td) => {
                self.fact("Submitted as", "an EIP-712 signature over the operation");
                self.typed_data_facts(td);
                self.inference(
                    "Treated as a user operation, not plain typed data",
                    format!(
                        "Primary type {} is a known signing format for ERC-4337 operations \
                         (EntryPoint v0.8+, or Safe's 4337 module), so it is classified by what \
                         the operation would do. This rests on the type's name and fields alone.",
                        td.primary_type.as_deref().unwrap_or("?")
                    ),
                );
            }
        }
        self.fact("Sender (smart account)", &op.sender);
        self.fact("Nonce", &op.nonce);
        self.opt_fact("EntryPoint", op.entry_point.as_deref());
        self.opt_fact("Chain ID", op.chain_id);
        self.fact(
            "Deploys the account first",
            if op.deploys_account {
                "yes (initCode / factory is set)"
            } else if op.eip7702_marker {
                "no: initCode is the EIP-7702 marker (EntryPoint v0.8+), so the sender is an EIP-7702 account"
            } else {
                "no"
            },
        );
        if op.deploys_account {
            self.opt_fact("Factory", op.factory.as_deref());
            if let Some(data) = &op.factory_data {
                self.fact("Factory data", byte_count(data));
            }
            self.inference(
                "Where the account is deployed is the factory's choice",
                "The EntryPoint calls the factory and requires it to create exactly the sender named here; \
                 whether it does depends on the factory's code, which the simulation below runs.",
            );
        }
        self.opt_fact("Paymaster", op.paymaster.as_deref());
        self.calldata_facts(Some(op.call_data.as_str()).filter(|d| d.len() > 2));
        self.permissions(Some(&op.sender), Some(&op.call_data), Some(&op.sender));

        match (op.entry_point.as_deref(), op.entry_point_version) {
            (Some(_), Some(version)) => self.inference(
                format!("EntryPoint {}", version_name(version)),
                "The address matches a canonical EntryPoint deployment. That the contract at \
                 this address on this chain is that deployment has not been verified.",
            ),
            (Some(address), None) => self.risk(
                "Unrecognized EntryPoint",
                format!(
                    "{address} is not one of the canonical EntryPoint deployments (v0.6 to v0.9). \
                     The operation would be validated by code nobody has identified here."
                ),
            ),
            (None, _) => self.inference(
                "EntryPoint not stated",
                "The request does not name the EntryPoint, so its version is unknown.",
            ),
        }
        self.inference(
            "The account's own call is interpreted by its code",
            "callData is interpreted by the smart account's code, which varies by account \
             implementation; it is rendered below only if the ERC-7730 registry describes \
             that account.",
        );
    }
}

fn note_finding(note: &Note) -> Finding {
    if let Note::BadChecksum { addresses } = note {
        return Finding {
            title: "An address fails its checksum".into(),
            detail: format!(
                "{} {} written in mixed case that is not {} EIP-55 checksum: a typo or a hand edit can give \
                 this. The address is read as its hex digits; whether it is the one meant is not known.",
                addresses.join(", "),
                if addresses.len() == 1 { "is" } else { "are" },
                if addresses.len() == 1 { "its" } else { "their" }
            ),
            basis: Basis::verified(
                "the case of each letter compared here with the EIP-55 checksum",
            ),
            typed: None,
        };
    }
    let (title, detail) = match note {
        Note::BadChecksum { .. } => unreachable!("said above"),
        Note::ParamsSwapped => (
            "Parameters in non-standard order",
            "The signer address and the data are swapped relative to the method's \
             specification. Wallets accept this, but a well-maintained app does not send it.",
        ),
        Note::NoDomainSeparator => (
            "No domain separator",
            "eth_signTypedData v1 binds the signature to no app, contract or chain: \
             anything that accepts these fields will accept this signature.",
        ),
        Note::DomainWithoutChainId => (
            "Domain has no chain ID",
            "The signature is not bound to one chain and may be replayable on others.",
        ),
        Note::LooksLikeHash => (
            "Data may be a hash",
            "The 32 bytes to sign are not readable. If they are a hash, it could be the hash \
             of anything, including a transaction.",
        ),
        Note::BlindSigning => (
            "Blind signature",
            "eth_sign asks to sign 32 bytes the request cannot show the meaning of. The JSON-RPC \
             specification and geth prepend \"\\x19Ethereum Signed Message:\\n32\" before signing; some \
             wallets sign the bytes as they are, and a raw hash signed so can be a transaction's. Which \
             of the two this wallet does is not determined from the request, nor what the bytes \
             authorize.",
        ),
        Note::DelegatesAccount => (
            "Delegates the account (EIP-7702)",
            "The transaction carries EIP-7702 authorizations: each one the protocol applies sets \
             its signer's account code to the listed contract, which then controls everything that \
             account holds. Whether each applies is stated with it.",
        ),
    };
    Finding {
        title: title.to_owned(),
        detail: detail.to_owned(),
        // That the method is eth_sign is the request's; how the wallet signs
        // it is not determined from it.
        basis: if matches!(note, Note::BlindSigning) {
            Basis::inconclusive(
                "whether the wallet prepends the message prefix is not determined from the request",
            )
        } else {
            Basis::request()
        },
        typed: None,
    }
}

fn version_name(version: EntryPointVersion) -> &'static str {
    match version {
        EntryPointVersion::V06 => "v0.6",
        EntryPointVersion::V07 => "v0.7",
        EntryPointVersion::V08 => "v0.8",
        EntryPointVersion::V09 => "v0.9",
    }
}

fn byte_count(hex: &str) -> String {
    let n = hex.len().saturating_sub(2) / 2;
    format!("{n} byte{}", if n == 1 { "" } else { "s" })
}

fn selector_of(data: &str) -> Option<&str> {
    (data.len() >= 10).then(|| &data[..10])
}

/// How a native amount is named: ETH on Ethereum, else by its decimals.
pub(super) fn native_coin(chain_id: Option<u64>) -> &'static str {
    if chain_id == Some(1) {
        "ETH"
    } else {
        "of the chain's native coin (18 decimals)"
    }
}

/// A hex quantity of wei as a decimal amount of the native coin.
pub(super) fn native_amount(hex: &str) -> Option<String> {
    let digits = hex.strip_prefix("0x").or_else(|| hex.strip_prefix("0X"))?;
    let wei = num_bigint::BigInt::parse_bytes(digits.as_bytes(), 16)?;
    Some(value::with_decimals(&wei, 18))
}

/// What a message's text mentions that a transaction would carry: hex
/// addresses, amounts, transfer or approval wording. `None` for none.
fn mentions(text: &str) -> Option<String> {
    let lower = text.to_lowercase();
    let mut said = Vec::new();
    let address = text.split(|c: char| !c.is_ascii_alphanumeric()).any(|w| {
        w.len() == 42 && w.starts_with("0x") && w[2..].bytes().all(|b| b.is_ascii_hexdigit())
    });
    if address {
        said.push("an address");
    }
    let amount = lower.split_whitespace().any(|w| {
        let w = w.trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '.');
        w == "unlimited"
            || (w.contains(|c: char| c.is_ascii_digit())
                && w.bytes()
                    .all(|b| b.is_ascii_digit() || b == b'.' || b == b','))
                && [
                    "eth", "usdc", "usdt", "dai", "wei", "gwei", "tokens", "amount",
                ]
                .iter()
                .any(|u| lower.contains(u))
    });
    if amount {
        said.push("an amount");
    }
    if [
        "transfer",
        "approve",
        "approval",
        "transaction",
        "send ",
        "withdraw",
        "spender",
    ]
    .iter()
    .any(|w| lower.contains(w))
    {
        said.push("transfer or approval wording");
    }
    match said.as_slice() {
        [] => None,
        [one] => Some((*one).to_owned()),
        [init @ .., last] => Some(format!("{} and {last}", init.join(", "))),
    }
}

/// Each section's findings and facts once: the same statement (title,
/// detail and basis alike) made twice in one section is said once.
pub(super) fn dedupe(report: &mut Report) {
    fn once<T: PartialEq + Clone>(v: &mut Vec<T>) {
        let mut seen: Vec<T> = Vec::with_capacity(v.len());
        v.retain(|x| {
            if seen.contains(x) {
                false
            } else {
                seen.push(x.clone());
                true
            }
        });
    }
    once(&mut report.facts);
    once(&mut report.risks);
    once(&mut report.effects);
    once(&mut report.inferences);
    for c in &mut report.contracts {
        once(&mut c.facts);
        once(&mut c.risks);
        once(&mut c.inferences);
    }
    for r in &mut report.readable {
        once(&mut r.facts);
        once(&mut r.risks);
        once(&mut r.inferences);
    }
    if let Some(s) = report.simulation.as_mut() {
        once(&mut s.facts);
        once(&mut s.risks);
        once(&mut s.heuristics);
        once(&mut s.unsupported);
        once(&mut s.inferences);
    }
    if let Some(s) = report.signature.as_mut() {
        once(&mut s.facts);
        once(&mut s.risks);
        once(&mut s.effects);
        once(&mut s.unknowns);
        if let Some(c) = s.chain.as_mut() {
            once(&mut c.facts);
            once(&mut c.findings);
        }
        if let Some(a) = s.app_data.as_mut() {
            once(&mut a.risks);
            once(&mut a.undetermined);
        }
    }
}

/// keccak256("\x19Ethereum Signed Message:\n" ‖ decimal length ‖ bytes).
fn eip191(bytes: &[u8]) -> [u8; 32] {
    let mut m = format!("\x19Ethereum Signed Message:\n{}", bytes.len()).into_bytes();
    m.extend(bytes);
    value::keccak(&m)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sign_request::classify;

    fn report_of(input: &str) -> Report {
        report(&classify(input).expect("classifies"), &[])
    }

    fn titles(findings: &[Finding]) -> Vec<&str> {
        findings.iter().map(|f| f.title.as_str()).collect()
    }

    fn fact<'a>(report: &'a Report, label: &str) -> &'a str {
        &report
            .facts
            .iter()
            .find(|f| f.label == label)
            .unwrap_or_else(|| panic!("no fact {label}: {:?}", report.facts))
            .value
    }

    const PERMIT_NO_CHAIN: &str = r#"{"method":"eth_signTypedData_v4","params":["0x1111111111111111111111111111111111111111",{"types":{"EIP712Domain":[{"name":"name","type":"string"}],"Permit":[{"name":"owner","type":"address"}]},"primaryType":"Permit","domain":{"name":"USD Coin"},"message":{"owner":"0x1111111111111111111111111111111111111111"}}]}"#;

    /// CREATE's address is fixed by the sender and the nonce: computed when
    /// the request sets both, inconclusive when it leaves the nonce open.
    #[test]
    fn a_deployment_says_where_it_creates_only_when_the_request_fixes_it() {
        let deploy = |nonce: &str| {
            report_of(&format!(
                r#"{{"method":"eth_sendTransaction","params":[{{"from":"0x6ac7ea33f8831ea9dcc53393aaa88b25a785dbf0","data":"0x6000"{nonce}}}]}}"#
            ))
        };
        let r = deploy(r#","nonce":"0x1""#);
        assert_eq!(
            fact(&r, "Contract address"),
            "0x343c43a37d37dff08ae8c4a11544c718abb4fcf8 (if the transaction is included)"
        );
        let f = r
            .facts
            .iter()
            .find(|f| f.label == "Contract address")
            .unwrap();
        assert!(matches!(f.basis, Basis::Verified { .. }));

        let r = deploy("");
        assert!(fact(&r, "Contract address").starts_with("unknown"));
        let f = r
            .facts
            .iter()
            .find(|f| f.label == "Contract address")
            .unwrap();
        assert!(matches!(f.basis, Basis::Inconclusive { .. }));
    }

    #[test]
    fn every_report_carries_the_scope_and_no_verdict() {
        for input in [
            PERMIT_NO_CHAIN,
            r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
            r#"{"method":"eth_sendTransaction","params":[{"to":"0x1111111111111111111111111111111111111111","value":"0x1"}]}"#,
        ] {
            let report = report_of(input);
            assert_eq!(report.scope, SCOPE);
            let all = [&report.kind]
                .into_iter()
                .chain(report.facts.iter().flat_map(|f| [&f.label, &f.value]))
                .chain(
                    report
                        .risks
                        .iter()
                        .chain(&report.inferences)
                        .flat_map(|f| [&f.title, &f.detail]),
                )
                .map(|s| s.to_lowercase())
                .collect::<Vec<_>>();
            for verdict in [
                "is safe",
                "looks safe",
                "no risk",
                "trusted",
                "legitimate",
                "verified as",
            ] {
                assert!(
                    all.iter().all(|s| !s.contains(verdict)),
                    "{verdict:?} in {all:?}"
                );
            }
        }
    }

    #[test]
    fn notes_become_risks_and_shape_becomes_inference() {
        let report = report_of(PERMIT_NO_CHAIN);
        assert_eq!(report.kind, "Typed data (EIP-712)");
        assert_eq!(titles(&report.risks), ["Domain has no chain ID"]);
        assert_eq!(fact(&report, "Primary type"), "Permit");
        assert_eq!(fact(&report, "Domain chain ID"), NOT_SET);

        let report = report_of(
            r#"{"method":"eth_sendTransaction","params":[{"to":"0x1111111111111111111111111111111111111111","data":"0xa9059cbb00"}]}"#,
        );
        assert_eq!(fact(&report, "Function selector"), "0xa9059cbb");
        assert!(report.risks.is_empty());
        assert!(titles(&report.inferences).contains(&"contract call"));
    }

    #[test]
    fn blind_signing_is_a_risk() {
        let report = report_of(
            r#"{"method":"eth_sign","params":["0x1111111111111111111111111111111111111111","0x8c3b3b1d1c7e0e6f8a5b2d4e6f8a0b2c4d6e8f0a1b3c5d7e9f0a2b4c6d8e0f1a"]}"#,
        );
        assert_eq!(
            titles(&report.risks),
            [
                "What accepts this signature",
                "Where this signature is used",
                "Blind signature",
                "Data may be a hash"
            ]
        );
        assert_eq!(fact(&report, "Length"), "32 bytes");
    }

    #[test]
    fn unknown_entry_point_is_a_risk_known_one_an_inference() {
        let op = r#"{"sender":"0x3333333333333333333333333333333333333333","nonce":"0x0","callData":"0x"}"#;
        let known = report_of(&format!(
            r#"{{"method":"eth_sendUserOperation","params":[{op},"0x0000000071727De22E5E9d8BAf0edAc6f37da032"]}}"#
        ));
        assert!(titles(&known.inferences).contains(&"EntryPoint v0.7"));
        assert!(known.risks.is_empty());

        let unknown = report_of(&format!(
            r#"{{"method":"eth_sendUserOperation","params":[{op},"0x1111111111111111111111111111111111111111"]}}"#
        ));
        assert_eq!(titles(&unknown.risks), ["Unrecognized EntryPoint"]);
    }

    #[test]
    fn errors_name_the_problem() {
        let e = error(&ClassifyError::UnsupportedMethod {
            method: "eth_call".into(),
        });
        assert_eq!(e.title, "Not a signature request");
        assert!(e.detail.contains("\"eth_call\""));
        let e = error(&ClassifyError::InvalidParams {
            reason: "`calls` is empty".into(),
        });
        assert!(e.detail.ends_with("`calls` is empty."));
    }
}
