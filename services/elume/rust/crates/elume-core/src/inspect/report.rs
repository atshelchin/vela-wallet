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
    /// `method`, as a message, where it is not a method's name ("not stated").
    #[serde(default)]
    pub method_msg: Option<super::msg::Msg>,
    /// The analysis this request would go to, in words.
    pub kind: String,
    pub scope: String,
    /// `scope`, as a message.
    #[serde(default)]
    pub scope_msg: Option<super::msg::Msg>,
    /// The point of the request, as structured items restating what the
    /// sections below state: what the UI shows first.
    pub gist: Gist,
    /// The Simple view as data: built from the gist and this report.
    pub brief: super::brief::Brief,
    /// The request's own fields, typed.
    pub request: Option<super::overview::RequestEnvelope>,
    /// The request's chain, named (by Elume's table or the chain directory).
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
    /// Whom the words address: the signer of a request, or a reader of a
    /// transaction entered by its hash.
    pub perspective: super::mined::Perspective,
    /// A transaction entered by its hash: what the chain recorded, the
    /// moment, and how the re-run compares.
    pub mined: Option<super::mined::Mined>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Fact {
    pub label: String,
    /// `label`, as a message (a static title's `Title*` id, or a title
    /// built with its values); `None` where it is not one yet.
    #[serde(default)]
    pub label_msg: Option<super::msg::Msg>,
    pub value: String,
    /// How the value is known.
    pub basis: Basis,
    /// `value`'s values, typed, so the shell words it (round 21); `None`
    /// where the fact has none typed yet.
    pub typed: Option<super::details::StatementDetail>,
    /// `value` as a message (core round 24): its id and slots, so the
    /// shell words it; `None` where it is not one yet.
    #[serde(default)]
    pub msg: Option<super::msg::Msg>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Finding {
    pub title: String,
    /// `title`, as a message (see [`Fact::label_msg`]).
    #[serde(default)]
    pub title_msg: Option<super::msg::Msg>,
    pub detail: String,
    /// What the finding rests on.
    pub basis: Basis,
    /// `detail`'s values, typed, so the shell words it (round 21); `None`
    /// where the finding has none typed yet.
    pub typed: Option<super::details::StatementDetail>,
    /// `detail` as a message (core round 24); `None` where it is not one yet.
    #[serde(default)]
    pub msg: Option<super::msg::Msg>,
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
    /// `detail` as a message, where it is one (a batch's rule, the fields
    /// of an object of no shape Elume reads): the shell words it.
    pub msg: Option<super::msg::Msg>,
}

pub(super) fn report(classified: &Classified, slots: &[Slot]) -> Report {
    let mut r = Builder::default();
    match &classified.envelope {
        None => r.fact(
            "Method",
            msg!(AsIdent, ident: ident(classified.method.name())),
        ),
        Some(e) => {
            r.fact("Method", msg!(MethodNotStated));
            let said: super::msg::Said = if e.shape == crate::sign_request::BATCH_SHAPE {
                let fields = e
                    .because
                    .iter()
                    .map(|f| super::msg::slot::ident(f.trim_matches('`')))
                    .collect();
                msg!(EnvelopeReadAsBatch, fields: list(fields, super::msg::MsgSep::Comma)).into()
            } else {
                // One sentence per shape (a small closed set, sign_request).
                use super::msg::MsgId as I;
                let fields: Vec<super::msg::MsgValue> = e
                    .because
                    .iter()
                    .map(|f| {
                        super::msg::slot::nested(msg!(InCode, ident: ident(f.trim_matches('`'))))
                    })
                    .collect();
                let id = match e.shape.as_str() {
                    "an EIP-7702 authorization list of one" => {
                        Some(I::EnvelopeReadAsAuthorizationList)
                    }
                    "a transaction" => Some(I::EnvelopeReadAsTransaction),
                    "EIP-712 typed data" => Some(I::EnvelopeReadAsTypedData),
                    "an ERC-4337 user operation" => Some(I::EnvelopeReadAsUserOperation),
                    "a Safe transaction (as Safe's interface exports it)" => {
                        Some(I::EnvelopeReadAsSafeExport)
                    }
                    "an EIP-7702 authorization" => Some(I::EnvelopeReadAsAuthorization),
                    _ => None,
                };
                let text = format!(
                    "none: read as {} because it has {}",
                    e.shape,
                    e.because.join(", ")
                );
                match id {
                    Some(id) => super::msg::Said::checked(
                        super::msg::Msg::new(
                            id,
                            vec![(
                                "fields",
                                super::msg::slot::list(fields, super::msg::MsgSep::Comma),
                            )],
                        ),
                        &text,
                    ),
                    None => text.into(),
                }
            };
            r.facts.push(Fact {
                label_msg: None,
                msg: said.msg,
                label: "Envelope".into(),
                value: said.text,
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
        method_msg: classified.envelope.is_some().then(|| msg!(NotStated)),
        kind: kind.to_owned(),
        scope: SCOPE.to_owned(),
        scope_msg: Some(msg!(ReportScope)).filter(|m| m.text() == SCOPE),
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
                    s.risks.push(Finding { title_msg: None, msg: None,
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
        perspective: super::mined::Perspective::Signer,
        mined: None,
    }
}

pub(super) fn error(error: &ClassifyError) -> ErrorView {
    use super::msg::{Msg, MsgSep};
    use crate::sign_request::BatchRule;
    let mut said: Option<Msg> = None;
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
        ClassifyError::UnknownObject { keys } => {
            let fields = keys.iter().map(super::msg::slot::ident).collect();
            let m = msg!(UnknownObjectFields, fields: list(fields, MsgSep::Comma));
            let text = m.text();
            said = Some(m);
            ("Not a request Elume reads", text)
        }
        ClassifyError::InvalidBatch { rule } => {
            let m = match rule {
                BatchRule::NoCalls => msg!(BatchNoCalls),
                BatchRule::CallsNotList => msg!(BatchCallsNotList),
                BatchRule::CallNotObject { call } => msg!(BatchCallNotObject, call: count(*call)),
                BatchRule::CallEmpty { call } => msg!(BatchCallEmpty, call: count(*call)),
                BatchRule::AtomicNotBool => msg!(BatchAtomicNotBool),
                BatchRule::ChainsDiffer { first, second } => msg!(
                    BatchChainsDiffer,
                    first: ident(first.to_string()),
                    second: ident(second.to_string())
                ),
                BatchRule::UnknownField { field } => msg!(BatchUnknownField, field: ident(field)),
                BatchRule::PreparedCalls => msg!(BatchPreparedCalls),
            };
            let text = m.text();
            said = Some(m);
            ("This batch of calls cannot be read", text)
        }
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
        ClassifyError::TransactionLink { refusal } => {
            use crate::tx_ref::LinkRefusal as R;
            let m = match refusal {
                R::Testnet { host, network } => {
                    msg!(LinkTestnet, host: ident(host), network: name(network))
                }
                R::UserOperation { host } => msg!(LinkUserOperation, host: ident(host)),
                R::SafeTransaction { host } => msg!(LinkSafeTransaction, host: ident(host)),
                R::NetworkNotRun { host, chain_id } => {
                    msg!(LinkNetworkNotRun, host: ident(host), chain: ident(chain_id.to_string()))
                }
                R::NotATransaction { host } => msg!(LinkNotATransaction, host: ident(host)),
            };
            let text = m.text();
            said = Some(m);
            ("This link is not looked up", text)
        }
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
        msg: said,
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
                " Its first four bytes match {} in Elume's own table, and its arguments are read so below; another \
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

#[cfg(test)]
const NOT_SET: &str = "not set";

impl Builder {
    /// Every fact here is read from the request itself.
    fn fact(&mut self, label: impl Into<super::msg::Said>, value: impl Into<super::msg::Said>) {
        let label: super::msg::Said = label.into();
        let said = value.into();
        self.facts.push(Fact {
            label_msg: label.msg,
            msg: said.msg,
            label: label.text,
            value: said.text,
            basis: Basis::request(),
            typed: None,
        });
    }

    fn opt_fact(&mut self, label: &str, value: Option<impl ToString>) {
        self.fact(
            label,
            value.map_or_else(
                || msg!(ValueNotSet).into(),
                |v| request_value(&v.to_string()),
            ),
        );
    }

    fn inference(
        &mut self,
        title: impl Into<super::msg::Said>,
        detail: impl Into<super::msg::Said>,
    ) {
        let title: super::msg::Said = title.into();
        let said = detail.into();
        self.inferences.push(Finding {
            title_msg: title.msg,
            msg: said.msg,
            title: title.text,
            detail: said.text,
            basis: Basis::Inference,
            typed: None,
        });
    }

    /// A property of the request as written (its shape, its fields).
    fn risk(&mut self, title: impl Into<super::msg::Said>, detail: impl Into<super::msg::Said>) {
        let title: super::msg::Said = title.into();
        let said = detail.into();
        self.risks.push(Finding {
            title_msg: title.msg,
            msg: said.msg,
            title: title.text,
            detail: said.text,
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
        let (text, basis): (super::msg::Said, Basis) = match (sender, nonce) {
            (Some(sender), Some(nonce)) => (
                msg!(
                    AddressIfIncluded,
                    address: addr(value::hex(&crate::simulate::create_address(sender, nonce)))
                )
                .into(),
                Basis::verified(format!(
                    "computed here from the request's sender and nonce {nonce}: keccak(rlp([sender, nonce]))"
                )),
            ),
            (None, _) => (
                msg!(CreateAddressNoSender).into(),
                Basis::inconclusive(crate::msg!(BasisCREATESAddressFollowsFromTheSender)),
            ),
            (Some(_), None) => (
                msg!(CreateAddressNoNonce).into(),
                Basis::inconclusive(crate::msg!(BasisCREATESAddressFollowsFromTheSender2)),
            ),
        };
        self.facts.push(Fact {
            label_msg: None,
            msg: text.msg,
            label: "Contract address".into(),
            value: text.text,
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
            None => self.fact("Calldata", msg!(ValueNone)),
            Some(data) if creation => {
                self.fact("Init code", byte_count_msg(data));
                if let Some(f) = self.facts.last_mut() {
                    f.typed = Some(super::StatementDetail::InitCode {
                        bytes: u32::try_from(data.len().saturating_sub(2) / 2).unwrap_or(u32::MAX),
                    });
                }
            }
            Some(data) => {
                self.fact("Calldata", byte_count_msg(data));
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
                msg!(BroadcastNotStated)
            } else if method == SignMethod::EthSendTransaction {
                msg!(BroadcastYes)
            } else {
                msg!(BroadcastNo)
            },
        );
        self.opt_fact("From", tx.from.as_deref());
        self.fact(
            "To",
            tx.to
                .as_deref()
                .map_or_else(|| msg!(ToNoRecipient).into(), request_value),
        );
        self.opt_fact("Value (wei, hex)", tx.value.as_deref());
        // The same number in the coin's own unit (the EVM's native coin has
        // 18 decimals on every chain): arithmetic on the field, nothing read.
        if let Some(v) = tx.value.as_deref()
            && let Some(amount) = native_amount(v)
        {
            self.fact("Value", native_said(v, &amount, tx.chain_id));
        }
        self.opt_fact("Chain ID", tx.chain_id);
        if let Some(nonce) = &tx.nonce {
            self.fact("Nonce", request_value(nonce));
        }
        if let Some(gas) = &tx.gas {
            self.fact("Gas limit", request_value(gas));
        }
        self.calldata_facts_of(tx.data.as_deref(), tx.kind == CallKind::Deployment);
        for (i, auth) in tx.authorizations.iter().enumerate() {
            let clears = auth
                .address
                .trim_start_matches("0x")
                .chars()
                .all(|c| c == '0');
            self.fact(
                msg!(TitleAuthorizationN, n: count(i + 1)),
                authorization_said(auth, clears),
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
                super::delegation::Tuple::Signed {
                    authority, form, ..
                } => {
                    let who = crate::clear_signing::value::checksum(&authority);
                    let is_sender = tx.from.as_deref().map(|f| f.eq_ignore_ascii_case(&who));
                    let label = msg!(TitleAuthorizationNSignedBy, n: count(i + 1));
                    self.facts.push(Fact {
                        label: label.text(),
                        label_msg: Some(label),
                        msg: None,
                        value: if is_sender == Some(true) {
                            format!("{who}, the sender")
                        } else {
                            format!(
                                "{who}, not the sender: it delegates that account, not the sender's"
                            )
                        },
                        basis: Basis::verified(crate::msg!(
                            BasisRecoveredHereFromTheTupleSSignature
                        )),
                        typed: Some(super::StatementDetail::AuthorizationSigner {
                            index: u32::try_from(i + 1).unwrap_or(u32::MAX),
                            signer: who.clone(),
                            is_sender,
                            form,
                        }),
                    });
                    if form == super::SignatureForm::HighS {
                        self.high_s(i + 1, &who, true);
                    }
                }
                super::delegation::Tuple::Skipped(why) => self.risk(
                    "An authorization would be skipped",
                    msg!(AuthorizationNWouldBeSkipped, n: count(i + 1), why: nested(why)),
                ),
                super::delegation::Tuple::Undetermined(why) => self.risks.push(Finding {
                    title_msg: None,
                    detail:
                        msg!(AuthorizationNUndetermined, n: count(i + 1), why: nested(why.clone()))
                            .text(),
                    msg: Some(msg!(AuthorizationNUndetermined, n: count(i + 1), why: nested(why))),
                    title: "Whether an authorization applies is not determined".into(),
                    basis: Basis::inconclusive(crate::msg!(BasisNotDeterminedFromTheRequest)),
                    typed: None,
                }),
            }
        }

        if tx.kind == CallKind::Deployment {
            self.deployment_address(tx);
        }
        self.call_kind_inference(None, &tx.kind, tx.to.as_deref());
        self.permissions(tx.to.as_deref(), tx.data.as_deref(), tx.from.as_deref());
        let (title, detail) = match tx.tx_type {
            TxType::Unspecified => (msg!(TitleTxTypeNotStated), msg!(TxTypeNotStated)),
            TxType::Legacy => (msg!(TitleTxTypeLegacy), msg!(TxTypeFromGasPrice)),
            TxType::AccessList => (msg!(TitleTxTypeAccessList), msg!(TxTypeFromAccessList)),
            TxType::DynamicFee => (msg!(TitleTxTypeDynamicFee), msg!(TxTypeFromFeeFields)),
            TxType::Blob => (msg!(TitleTxTypeBlob), msg!(TxTypeFromBlobFields)),
            TxType::SetCode => (msg!(TitleTxTypeSetCode), msg!(TxTypeFromAuthorizationList)),
        };
        self.inference(title, detail);
    }

    fn calls(&mut self, batch: &CallBatch) {
        match batch.version.as_deref() {
            Some(v) if !matches!(v, "1.0" | "2.0.0") => {
                self.fact("Version", msg!(BatchVersionUnknown, version: ident(v)));
            }
            v => self.opt_fact("Version", v),
        }
        if let Some(id) = &batch.id {
            self.fact("Batch ID", request_value(id));
        }
        self.opt_fact("From", batch.from.as_deref());
        self.opt_fact("Chain ID", batch.chain_id);
        let n = batch.calls.len();
        // What atomicRequired obliges the wallet to do (EIP-5792).
        self.fact(
            "Atomic required",
            match batch.atomic_required {
                Some(true) => msg!(BatchAtomic, n: count(n)),
                Some(false) => msg!(BatchNotAtomic, n: count(n)),
                None => msg!(BatchAtomicityNotStated),
            },
        );
        // How the batch is executed: the wallet's and the account's, not
        // the request's.
        self.inferences.push(Finding {
            title_msg: None,
            msg: Some(msg!(BatchExecutionUndetermined)),
            title: "How the batch is executed".into(),
            detail: msg!(BatchExecutionUndetermined).text(),
            basis: Basis::inconclusive(crate::msg!(BasisEIP5792LeavesItToTheWallet)),
            typed: None,
        });
        self.fact(
            "Capabilities requested",
            if batch.capabilities.is_empty() {
                msg!(ValueNone)
            } else {
                msg!(ItemList, items: list(
                    batch
                        .capabilities
                        .iter()
                        .map(|c| super::msg::slot::quote(c, super::msg::QuoteBy::Request))
                        .collect(),
                    super::msg::MsgSep::Comma
                ))
            },
        );
        for c in &batch.requested {
            let label: super::msg::Said = match c.call {
                Some(k) => msg!(TitleCallNCapability, n: count(k)).into(),
                None => "Capability".into(),
            };
            let name = || super::msg::slot::quote(&c.name, super::msg::QuoteBy::Request);
            self.fact(
                label,
                match (c.name.as_str(), &c.paymaster_host) {
                    ("paymasterService", Some(host)) => {
                        msg!(CapabilityPaymaster, host: ident(host))
                    }
                    ("paymasterService", None) => msg!(CapabilityPaymasterNoHost),
                    _ if c.optional => msg!(CapabilityOptional, name: value(name())),
                    _ => msg!(CapabilityRequired, name: value(name())),
                },
            );
        }
        self.fact("Calls", batch.calls.len().to_string());
        for (i, call) in batch.calls.iter().enumerate() {
            let n = i + 1;
            let to = call.to.as_deref().map_or_else(
                || super::msg::slot::nested(msg!(ValueNone)),
                super::msg::slot::addr,
            );
            let value = call.value.as_deref().map_or_else(
                || super::msg::slot::nested(msg!(ValueNotSet)),
                super::msg::slot::ident,
            );
            let calldata = super::msg::slot::nested(call.data.as_deref().map_or_else(
                || msg!(ValueNone),
                |d| match selector_of(d) {
                    Some(sel) => msg!(ByteCountSelector, bytes: nested(byte_count_msg(d)), selector: sel(sel)),
                    None => byte_count_msg(d),
                },
            ));
            self.fact(
                msg!(TitleCallN, n: count(n)),
                msg!(CallSummary, to: value(to), value: value(value), calldata: value(calldata)),
            );
            // The value in the coin's own unit, as for a transaction.
            if let Some(v) = call.value.as_deref()
                && let Some(amount) = native_amount(v).filter(|a| a != "0")
            {
                self.fact(
                    msg!(TitleCallNValue, n: count(n)),
                    native_said(v, &amount, batch.chain_id),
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
        // A batch's call: its number, then its kind.
        let titled = |kind: super::msg::Msg| match call {
            Some(n) => msg!(TitleCallNIs, n: count(n), kind: nested(kind)),
            None => kind,
        };
        match kind {
            CallKind::NativeTransfer => self.inference(
                titled(msg!(TitleKindPlainTransfer)),
                msg!(PlainTransferByShape),
            ),
            CallKind::ContractCall {
                selector: Some(selector),
            } => self.inference(
                titled(msg!(TitleKindContractCall)),
                match to {
                    Some(to) => msg!(CallsFunctionOn, selector: sel(selector), to: addr(to)),
                    None => msg!(CallsFunctionOnRecipient, selector: sel(selector)),
                },
            ),
            CallKind::ContractCall { selector: None } => self.inference(
                titled(msg!(TitleKindCallWithoutSelector)),
                msg!(CallWithoutSelector),
            ),
            CallKind::Deployment => self.inference(
                titled(msg!(TitleKindContractDeployment)),
                msg!(DeploymentInitCode),
            ),
        }
    }

    fn typed_data(&mut self, td: &TypedData) {
        self.typed_data_facts(td);
        if td.version == TypedDataVersion::V1 {
            self.fact("Structure", msg!(TypedDataFlatV1));
        }
    }

    fn typed_data_facts(&mut self, td: &TypedData) {
        self.fact(
            "Typed data version",
            msg!(AsIdent, ident: ident(match td.version {
                TypedDataVersion::V1 => "v1",
                TypedDataVersion::V3 => "v3",
                TypedDataVersion::V4 => "v4",
            })),
        );
        self.fact("Signer", signer_said(&td.signer));
        if let Some(primary) = &td.primary_type {
            self.fact("Primary type", request_value(primary));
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
            self.fact("Domain salt", request_value(salt));
        }
    }

    fn message(&mut self, message: &Message) {
        self.fact("Signer", signer_said(&message.signer));
        let bytes = match &message.content {
            MessageContent::Text { text } => Some(text.as_bytes().to_vec()),
            MessageContent::Bytes { hex } => value::decode_hex(hex),
        };
        if let Some(bytes) = bytes {
            self.facts.push(Fact {
                label_msg: None,
                msg: None,
                label: "Signing digest (EIP-191)".into(),
                value: value::hex(&eip191(&bytes)),
                basis: Basis::verified(crate::msg!(
                    BasisComputedHereKeccak256X19EthereumSignedMessageN
                )),
                typed: None,
            });
        }
        match &message.content {
            MessageContent::Text { text } => {
                self.fact("Content", msg!(ContentUtf8Text));
                self.fact("Text", request_value(text));
            }
            MessageContent::Bytes { hex } => {
                self.fact(
                    "Content",
                    msg!(ContentBytesNotText, bytes: nested(byte_count_msg(hex))),
                );
                self.fact("Bytes", request_value(hex));
            }
        }
        if message.sign_in
            && let MessageContent::Text { text } = &message.content
        {
            self.sign_in_fields(text, &message.signer);
        }
        self.off_chain_unknowns();
        if let MessageContent::Text { text } = &message.content
            && !message.sign_in
            && let Some(what) = mentions(text)
        {
            let detail = format!(
                "The text mentions {what}. A message signature moves nothing by itself; what a verifier does \
                 with it is not known from the request."
            );
            let said = super::msg::Said::checked(
                msg!(MessageMentions, what: value(mentions_value(text))),
                &detail,
            );
            self.risks.push(Finding {
                title_msg: None,
                msg: said.msg,
                title: "The message mentions what a transaction would".into(),
                detail: said.text,
                basis: Basis::verified(crate::msg!(BasisReadHereFromTheMessageSText)),
                typed: None,
            });
        }
        if message.sign_in {
            let parsed = matches!(&message.content, MessageContent::Text { text } if siwe_fields(text).is_some());
            self.inference(
                "Looks like Sign-In with Ethereum (EIP-4361)",
                if parsed {
                    msg!(SiweFieldsRead)
                } else {
                    msg!(SiweFieldsNotRead)
                },
            );
        }
    }

    /// A Sign-In with Ethereum message's own fields, read from its lines as
    /// EIP-4361 lays them out (what each names is not checked here).
    fn sign_in_fields(&mut self, text: &str, signer: &str) {
        use super::msg::MsgWord as W;
        let read = || Basis::verified(crate::msg!(BasisReadFromTheMessageSOwnLines));
        let mut lines = text.lines();
        if let Some(domain) = lines
            .next()
            .and_then(|l| l.strip_suffix(" wants you to sign in with your Ethereum account:"))
        {
            let v = crate::untrusted::cleaned(domain, crate::untrusted::LABEL_CAP);
            self.facts.push(Fact {
                label_msg: None,
                msg: Some(msg!(RequestText, text: quote(&v, super::msg::QuoteBy::Request))),
                label: "Sign-in domain".into(),
                value: v,
                basis: read(),
                typed: None,
            });
        }
        if let Some(account) = lines.next().filter(|l| l.starts_with("0x")) {
            self.facts.push(Fact {
                label_msg: None,
                msg: None,
                label: "Sign-in account".into(),
                value: account.trim().to_owned(),
                basis: read(),
                typed: None,
            });
            // The account it names against the one asked to sign (round 31,
            // F17): a session for one account, signed by another.
            if let (Some(named), Some(me)) = (
                crate::clear_signing::value::address(account.trim()),
                crate::clear_signing::value::address(signer),
            ) && named != me
            {
                let m = msg!(SiweAccountNotSigner,
                    account: addr(&crate::clear_signing::value::checksum(&named)),
                    signer: addr(&crate::clear_signing::value::checksum(&me))
                );
                self.risks.push(Finding {
                    title_msg: None,
                    detail: m.text(),
                    msg: Some(m),
                    title: "The sign-in account is not the signer".into(),
                    basis: read(),
                    typed: None,
                });
            }
        }
        // The statement (EIP-4361's optional line after a blank one) and
        // the resources, as the message's own fields (round 31, F17).
        let all: Vec<&str> = text.lines().collect();
        if all.get(2).is_some_and(|l| l.is_empty())
            && all.get(4).is_some_and(|l| l.is_empty())
            && all.get(5).is_some_and(|l| l.starts_with("URI: "))
            && let Some(statement) = all.get(3)
        {
            let v = crate::untrusted::cleaned(statement, crate::untrusted::TEXT_CAP);
            let label = msg!(TitleSignInField, field: word(W::SignInStatement));
            self.facts.push(Fact {
                label: label.text(),
                label_msg: Some(label),
                msg: Some(msg!(RequestText, text: quote(&v, super::msg::QuoteBy::Request))),
                value: v,
                basis: read(),
                typed: None,
            });
        }
        let resources: Vec<String> = siwe_fields(text)
            .unwrap_or_default()
            .iter()
            .skip_while(|l| **l != "Resources:")
            .skip(1)
            .map_while(|l| l.strip_prefix("- "))
            .map(|r| crate::untrusted::cleaned(r.trim(), crate::untrusted::TEXT_CAP))
            .collect();
        if !resources.is_empty() {
            let label = msg!(TitleSignInField, field: word(W::SignInResources));
            self.facts.push(Fact {
                label: label.text(),
                label_msg: Some(label),
                msg: Some(msg!(RequestText, text: quote(&resources.join(" · "), super::msg::QuoteBy::Request))),
                value: resources.join(" · "),
                basis: read(),
                typed: None,
            });
        }
        const FIELDS: [(&str, W); 8] = [
            ("URI: ", W::SignInUri),
            ("Version: ", W::SignInVersion),
            ("Chain ID: ", W::SignInChainId),
            ("Nonce: ", W::SignInNonce),
            ("Issued At: ", W::SignInIssuedAt),
            ("Expiration Time: ", W::SignInExpirationTime),
            ("Not Before: ", W::SignInNotBefore),
            ("Request ID: ", W::SignInRequestId),
        ];
        // By position only: a statement that contains "URI: " is never a field.
        for line in siwe_fields(text).unwrap_or_default() {
            for (key, name) in FIELDS {
                if let Some(v) = line.strip_prefix(key) {
                    let v = crate::untrusted::cleaned(v, crate::untrusted::TEXT_CAP);
                    let label = msg!(TitleSignInField, field: word(name));
                    self.facts.push(Fact {
                        label: label.text(),
                        label_msg: Some(label),
                        msg: (!super::msg::is_bare(&v)).then(
                            || msg!(RequestText, text: quote(&v, super::msg::QuoteBy::Request)),
                        ),
                        value: v,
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
        let read = || Basis::verified(crate::msg!(BasisReadFromTheMessageSOwnLines));
        let host = |uri: &str| uri_host(uri);
        let Some(domain) = text
            .lines()
            .next()
            .and_then(|l| l.strip_suffix(" wants you to sign in with your Ethereum account:"))
        else {
            return;
        };
        // The message's text, capped and cleaned before any slot shows it.
        let domain = crate::untrusted::cleaned(domain, crate::untrusted::LABEL_CAP);
        let domain = domain.as_str();
        let domain_host = uri_host(domain)
            .or_else(|| uri_host(&format!("https://{domain}")))
            .unwrap_or_else(|| domain.to_ascii_lowercase());
        self.inferences.push(Finding { title_msg: None,
            msg: Some(msg!(SiweDomainIsClaim, domain: quote(domain, super::msg::QuoteBy::Request))),
            title: "The sign-in domain is the message's claim".into(),
            detail: format!(
                "The message says {domain} asks for the signature. A wallet checks that against the site actually \
                 asking (EIP-4361); Elume cannot see that site, so the domain is only what the message states."
            ),
            basis: Basis::claim(crate::msg!(BasisTheMessageSOwnFirstLine)),
            typed: None,
        });
        // The fields where EIP-4361 puts them, never a statement's text.
        let Some(fields) = siwe_fields(text) else {
            return;
        };
        let field = |key: &str| {
            fields
                .iter()
                .find_map(|l| l.strip_prefix(key))
                .map(str::trim)
        };
        let uri = field("URI: ").map(|u| crate::untrusted::cleaned(u, crate::untrusted::TEXT_CAP));
        if let Some(uri) = uri.as_deref()
            && let Some(h) = host(uri)
            && h != domain_host
        {
            self.risks.push(Finding { title_msg: None, msg: None,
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
        for line in fields.iter().copied() {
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
                title_msg: None,
                msg: None,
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
            (_, None) => self.risks.push(Finding { title_msg: None, msg: None,
                title: "The sign-in has no expiration time".into(),
                detail: "The message states no Expiration Time: the session it signs into has no end it states."
                    .into(),
                basis: read(),
                typed: Some(super::StatementDetail::SignInNoExpiry),
            }),
            (Some(issued), Some(expires)) => {
                // RFC 3339 times, a year (365 days) or more apart.
                if let (Some(a), Some(b)) = (super::rfc3339_unix(issued), super::rfc3339_unix(expires))
                    && b.saturating_sub(a) >= 365 * 86_400
                {
                    self.risks.push(Finding { title_msg: None, msg: None,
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
                            from_block: None,
                            from_block_unix: None,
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
        self.fact("Authorization 1", authorization_said(auth, clears));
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
                label_msg: None,
                msg: None,
                label: "Authorization hash (EIP-7702)".into(),
                value: value::hex(&super::delegation::authorization_hash(
                    &num_bigint::BigUint::from(chain),
                    a,
                    nonce,
                )),
                basis: Basis::verified(crate::msg!(BasisComputedHereKeccak2560x05RlpChainId)),
                typed: None,
            });
        }
        if auth.chain_id == Some(0) && !matches!(judge(auth, Some(0)), Tuple::Skipped(_)) {
            self.risk(
                "An authorization valid on every chain",
                if clears {
                    "The authorization is for chain ID 0 and names the zero address: the same signed tuple clears \
                     the account's delegation on every EVM chain where the account's nonce matches it, not only on \
                     one."
                } else {
                    "The authorization is for chain ID 0: the same signed tuple delegates the account on every EVM \
                     chain where the account's nonce matches it, not only on one. The delegate's code was looked up \
                     on the request's chain only: on another chain the same address may hold other code, or none."
                },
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
                label_msg: None,
                msg: Some(msg!(TupleUnsigned)),
                label: "Signature".into(),
                value: msg!(TupleUnsigned).text(),
                basis: Basis::request(),
                typed: None,
            }),
            Tuple::Signed {
                authority, form, ..
            } => {
                let who = value::checksum(&authority);
                self.facts.push(Fact {
                    label_msg: None,
                    msg: None,
                    label: "Authorization 1 signed by".into(),
                    value: who.clone(),
                    basis: Basis::verified(crate::msg!(BasisRecoveredHereFromTheTupleSSignature)),
                    typed: Some(super::StatementDetail::AuthorizationSigner {
                        index: 1,
                        signer: who.clone(),
                        is_sender: None,
                        form,
                    }),
                });
                if form == super::SignatureForm::HighS {
                    self.high_s(1, &who, false);
                }
                if b.signer
                    .as_deref()
                    .and_then(value::address)
                    .is_some_and(|s| s != authority)
                {
                    self.risk(
                        "The signature is another account's",
                        msg!(SignatureIsAnothers, who: addr(&who)),
                    );
                }
            }
            Tuple::Skipped(why) => self.risk(
                "An authorization would be skipped",
                msg!(AuthorizationWouldBeSkipped, why: nested(why)),
            ),
            Tuple::Undetermined(why) => self.risks.push(Finding {
                title_msg: None,
                detail: msg!(AuthorizationUndetermined, why: nested(why.clone())).text(),
                msg: Some(msg!(AuthorizationUndetermined, why: nested(why))),
                title: "Whether an authorization applies is not determined".into(),
                basis: Basis::inconclusive(crate::msg!(BasisNotDeterminedFromTheRequest)),
                typed: None,
            }),
        }
        self.inference(
            "What the signed authorization does",
            msg!(SignedAuthorizationDoes),
        );
    }

    /// An authorization signed with a high s: refused as written, valid
    /// once anyone flips s (round 23, review 6 finding 3).
    fn high_s(&mut self, index: usize, who: &str, in_transaction: bool) {
        self.risks.push(Finding { title_msg: None, msg: None,
            title: "An authorization is signed with a high s".into(),
            detail: format!(
                "Authorization {index}'s s value is in the upper half of the curve order, which EIP-7702 refuses \
                 as written{}. Its standard twin (s replaced by n − s, the parity flipped), which anyone holding \
                 the tuple can compute, is a valid authorization signed by {who}: the delegation can follow from \
                 it.",
                if in_transaction {
                    ", so this transaction skips it"
                } else {
                    ""
                }
            ),
            basis: Basis::verified(
                crate::msg!(BasisRecoveredHereFromTheTupleSSignature2),
            ),
            typed: Some(super::StatementDetail::AuthorizationHighS {
                index: u32::try_from(index).unwrap_or(u32::MAX),
                signer: who.to_owned(),
                in_transaction,
            }),
        });
    }

    fn raw_sign(&mut self, raw: &RawSign) {
        self.fact("Signer", &raw.signer);
        self.fact("Data", &raw.data);
        self.fact("Length", byte_count_msg(&raw.data));
        // The two digests a wallet may sign, to compare with the wallet's.
        if let Some(bytes) = value::decode_hex(&raw.data) {
            self.facts.push(Fact {
                label_msg: None,
                msg: None,
                label: "Digest if the wallet adds the message prefix".into(),
                value: value::hex(&eip191(&bytes)),
                basis: Basis::verified(crate::msg!(
                    BasisComputedHereKeccak256X19EthereumSignedMessageN2
                )),
                typed: None,
            });
            if bytes.len() == 32 {
                self.facts.push(Fact {
                    label_msg: None,
                    msg: None,
                    label: "Digest if the wallet signs the bytes as they are".into(),
                    value: value::hex(&bytes),
                    basis: Basis::verified(crate::msg!(BasisThe32BytesThemselvesAsTheRequest)),
                    typed: None,
                });
            }
        }
        self.off_chain_unknowns();
    }

    /// What holds for every off-chain message signature: the request does
    /// not say what accepts it, nor where.
    fn off_chain_unknowns(&mut self) {
        let open = || Basis::inconclusive(crate::msg!(BasisNotDeterminedFromTheRequest));
        self.risks.push(Finding {
            title_msg: None,
            msg: Some(msg!(WhatAcceptsSignature)),
            title: "What accepts this signature".into(),
            detail: msg!(WhatAcceptsSignature).text(),
            basis: open(),
            typed: None,
        });
        self.risks.push(Finding {
            title_msg: None,
            msg: Some(msg!(WhereSignatureUsed)),
            title: "Where this signature is used".into(),
            detail: msg!(WhereSignatureUsed).text(),
            basis: open(),
            typed: None,
        });
    }

    fn user_operation(&mut self, op: &UserOperation, bare: bool) {
        match &op.source {
            UserOpSource::Bundler if bare => self.fact("Submitted as", msg!(SubmittedNotStated)),
            UserOpSource::Bundler => self.fact("Submitted as", msg!(SubmittedToBundler)),
            UserOpSource::TypedData(td) => {
                self.fact("Submitted as", msg!(SubmittedAsTypedData));
                self.typed_data_facts(td);
                self.inference(
                    "Treated as a user operation, not plain typed data",
                    msg!(TreatedAsUserOperation,
                        primary: quote(td.primary_type.as_deref().unwrap_or("?"), super::msg::QuoteBy::Request)
                    ),
                );
            }
        }
        self.fact("Sender (smart account)", request_value(&op.sender));
        self.fact("Nonce", request_value(&op.nonce));
        self.opt_fact("EntryPoint", op.entry_point.as_deref());
        self.opt_fact("Chain ID", op.chain_id);
        self.fact(
            "Deploys the account first",
            if op.deploys_account {
                msg!(DeploysAccountYes)
            } else if op.eip7702_marker {
                msg!(DeploysAccountEip7702)
            } else {
                msg!(DeploysAccountNo)
            },
        );
        if op.deploys_account {
            self.opt_fact("Factory", op.factory.as_deref());
            if let Some(data) = &op.factory_data {
                self.fact("Factory data", byte_count_msg(data));
            }
            self.inference(
                "Where the account is deployed is the factory's choice",
                msg!(FactoryChoosesAccount),
            );
        }
        self.opt_fact("Paymaster", op.paymaster.as_deref());
        self.calldata_facts(Some(op.call_data.as_str()).filter(|d| d.len() > 2));
        self.permissions(Some(&op.sender), Some(&op.call_data), Some(&op.sender));

        match (op.entry_point.as_deref(), op.entry_point_version) {
            (Some(_), Some(version)) => self.inference(
                msg!(TitleEntryPointVersion, version: ident(version_name(version))),
                msg!(EntryPointCanonical),
            ),
            (Some(address), None) => self.risk(
                "Unrecognized EntryPoint",
                msg!(EntryPointUnrecognized, address: addr(address)),
            ),
            (None, _) => self.inference("EntryPoint not stated", msg!(EntryPointNotStated)),
        }
        self.inference(
            "The account's own call is interpreted by its code",
            msg!(AccountCallInterpretedByCode),
        );
    }
}

fn note_finding(note: &Note) -> Finding {
    if let Note::BadChecksum { addresses } = note {
        let m = msg!(BadChecksum,
            addresses: list(addresses.iter().map(super::msg::slot::addr).collect(), super::msg::MsgSep::Comma),
            n: count(addresses.len())
        );
        return Finding {
            title_msg: None,
            detail: m.text(),
            msg: Some(m),
            title: "An address fails its checksum".into(),
            basis: Basis::verified(crate::msg!(BasisTheCaseOfEachLetterComparedHere)),
            typed: None,
        };
    }
    if let Note::DuplicateKeys { keys } = note {
        let m = msg!(DuplicateKeys,
            keys: list(keys.iter().map(super::msg::slot::ident).collect(), super::msg::MsgSep::Comma),
            n: count(keys.len())
        );
        return Finding {
            title_msg: None,
            detail: m.text(),
            msg: Some(m),
            title: "A key appears twice in the typed data".into(),
            basis: Basis::verified(crate::msg!(BasisReadHereFromTheRequestSJSON)),
            typed: None,
        };
    }
    if let Note::HiddenCharacters { code_points } = note {
        let m = msg!(HiddenCharacters,
            points: list(code_points.iter().map(super::msg::slot::ident).collect(), super::msg::MsgSep::Comma)
        );
        return Finding {
            title_msg: None,
            detail: m.text(),
            msg: Some(m),
            title: "The message holds hidden or direction-changing characters".into(),
            basis: Basis::verified(crate::msg!(BasisReadHereFromTheMessageSText)),
            typed: None,
        };
    }
    let (title, m) = match note {
        Note::BadChecksum { .. } | Note::DuplicateKeys { .. } | Note::HiddenCharacters { .. } => {
            unreachable!("said above")
        }
        Note::ParamsSwapped => ("Parameters in non-standard order", msg!(NoteParamsSwapped)),
        Note::NoDomainSeparator => ("No domain separator", msg!(NoteNoDomainSeparator)),
        Note::DomainWithoutChainId => ("Domain has no chain ID", msg!(NoteDomainWithoutChainId)),
        Note::LooksLikeHash => ("Data may be a hash", msg!(NoteLooksLikeHash)),
        Note::BlindSigning => ("Blind signature", msg!(NoteBlindSigning)),
        Note::DelegatesAccount => (
            "Delegates the account (EIP-7702)",
            msg!(NoteDelegatesAccount),
        ),
    };
    Finding {
        title_msg: None,
        detail: m.text(),
        msg: Some(m),
        title: title.to_owned(),
        // That the method is eth_sign is the request's; how the wallet signs
        // it is not determined from it.
        basis: if matches!(note, Note::BlindSigning) {
            Basis::inconclusive(crate::msg!(BasisWhetherTheWalletPrependsTheMessagePrefix))
        } else if matches!(note, Note::LooksLikeHash) {
            // 32 unreadable bytes are the request's; that they may be a
            // hash is Elume's reading (round 31, F16).
            Basis::Inference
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

/// A hex string's length in bytes, as a message.
fn byte_count_msg(hex: &str) -> super::msg::Msg {
    msg!(ByteCount, n: count(hex.len().saturating_sub(2) / 2))
}

/// An authorization's tuple, as its fact says it: whom it delegates to (or
/// that it clears the delegation), on which chain.
fn authorization_said(auth: &crate::sign_request::Authorization, clears: bool) -> super::msg::Msg {
    use super::msg::MsgId as I;
    // One sentence per chain scope (core round 29): each language words "on
    // every chain" / "on chain N" / "on an unstated chain" in its own case.
    let id = match (auth.chain_id, clears) {
        (Some(0), false) => I::AuthorizationDelegateOnEvery,
        (Some(_), false) => I::AuthorizationDelegateOnChain,
        (None, false) => I::AuthorizationDelegateOnUnstated,
        (Some(0), true) => I::AuthorizationClearOnEvery,
        (Some(_), true) => I::AuthorizationClearOnChain,
        (None, true) => I::AuthorizationClearOnUnstated,
    };
    let mut slots: Vec<(&str, super::msg::MsgValue)> = Vec::new();
    if !clears {
        slots.push(("address", super::msg::slot::addr(&auth.address)));
    }
    if let Some(n) = auth.chain_id.filter(|n| *n != 0) {
        slots.push(("id", super::msg::slot::ident(n)));
    }
    super::msg::Msg::new(id, slots)
}

/// The account the request names to sign, or that it names none.
fn signer_said(signer: &str) -> super::msg::Said {
    if signer == crate::sign_request::NOT_STATED {
        msg!(SignerNotStated).into()
    } else {
        request_value(signer)
    }
}

/// A value the request states, as a fact says it: a bare value (an
/// address, a number, hex) as it is; anything else as the request's own
/// words, quoted.
pub(super) fn request_value(v: &str) -> super::msg::Said {
    if super::msg::is_bare(v) {
        v.into()
    } else {
        msg!(RequestValue, text: quote(v, super::msg::QuoteBy::Request)).into()
    }
}

/// An amount of the chain's native coin (wei, as a decimal string scaled
/// by 18), as a fact says it.
fn native_said(wei_hex: &str, amount: &str, chain_id: Option<u64>) -> super::msg::Said {
    let digits = wei_hex.trim_start_matches("0x").trim_start_matches("0X");
    let raw = num_bigint::BigUint::parse_bytes(digits.as_bytes(), 16).map(|n| n.to_string());
    let text = format!("{amount} {}", native_coin(chain_id));
    match raw {
        Some(raw) => {
            let m = if chain_id == Some(1) {
                msg!(NativeAmountEth, amount: amount(raw, Some(18), None))
            } else {
                msg!(NativeAmountCoin, amount: amount(raw, Some(18), None))
            };
            super::msg::Said::checked(m, &text)
        }
        None => text.into(),
    }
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

/// [`mentions`], as a message's value (the same items, in the same order).
fn mentions_value(text: &str) -> super::msg::MsgValue {
    use super::msg::{MsgSep, slot};
    let said: Vec<super::msg::MsgValue> = mentions(text)
        .map(|w| {
            [
                ("an address", msg!(MentionsAddress)),
                ("an amount", msg!(MentionsAmount)),
                ("transfer or approval wording", msg!(MentionsWording)),
            ]
            .into_iter()
            .filter(|(k, _)| w.contains(k))
            .map(|(_, m)| slot::nested(m))
            .collect()
        })
        .unwrap_or_default();
    slot::list(said, MsgSep::AndBare)
}

/// Every fact's label and finding's title the report holds, as its
/// message where it is one of the core's static titles (`msg::title_msg`);
/// a label or title already given its message where it was made is kept.
pub(super) fn word_titles(r: &mut Report) {
    fn facts(v: &mut [Fact]) {
        for f in v {
            if f.label_msg.is_none() {
                f.label_msg = super::msg::title_msg(&f.label);
            }
        }
    }
    fn findings(v: &mut [Finding]) {
        for f in v {
            if f.title_msg.is_none() {
                f.title_msg = super::msg::title_msg(&f.title);
            }
        }
    }
    facts(&mut r.facts);
    findings(&mut r.risks);
    findings(&mut r.effects);
    findings(&mut r.inferences);
    findings(&mut r.gist.gaps);
    findings(&mut r.gist.pending);
    findings(&mut r.gist.refining);
    for it in &mut r.gist.items {
        facts(&mut it.fields);
    }
    for c in &mut r.contracts {
        facts(&mut c.facts);
        findings(&mut c.risks);
        findings(&mut c.inferences);
    }
    for x in &mut r.readable {
        facts(&mut x.facts);
        findings(&mut x.risks);
        findings(&mut x.inferences);
    }
    if let Some(s) = &mut r.simulation {
        facts(&mut s.facts);
        findings(&mut s.risks);
        findings(&mut s.heuristics);
        findings(&mut s.unsupported);
        findings(&mut s.inferences);
    }
    if let Some(s) = &mut r.signature {
        facts(&mut s.facts);
        findings(&mut s.risks);
        findings(&mut s.effects);
        findings(&mut s.unknowns);
        for g in &mut s.grants {
            facts(&mut g.rows);
            findings(std::slice::from_mut(&mut g.meaning));
        }
        if let Some(c) = &mut s.chain {
            facts(&mut c.facts);
            findings(&mut c.findings);
        }
        if let Some(a) = &mut s.app_data {
            facts(&mut a.requests);
            facts(&mut a.facts);
            findings(&mut a.risks);
            findings(&mut a.undetermined);
            for h in &mut a.hooks {
                findings(&mut h.findings);
            }
        }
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

/// A Sign-In with Ethereum message's field lines, where EIP-4361 puts them:
/// after the domain line, the address line, a blank line, an optional
/// one-line statement and its blank line, `URI: ` first; then each field
/// line up to the end (`Resources:` and its `- ` lines included). `None`
/// when the lines are not in that order.
pub(crate) fn siwe_fields(text: &str) -> Option<Vec<&str>> {
    let lines: Vec<&str> = text.lines().collect();
    lines
        .first()?
        .strip_suffix(" wants you to sign in with your Ethereum account:")?;
    lines.get(1).filter(|l| l.starts_with("0x"))?;
    if !lines.get(2)?.is_empty() {
        return None;
    }
    // No statement (with or without its blank line), or a one-line
    // statement and its blank line.
    let uri_at = |i: usize| lines.get(i).is_some_and(|l| l.starts_with("URI: "));
    let start = if uri_at(3) {
        3
    } else if lines.get(3).is_some_and(|l| l.is_empty()) && uri_at(4) {
        4
    } else if lines.get(4).is_some_and(|l| l.is_empty()) && uri_at(5) {
        5
    } else {
        return None;
    };
    Some(lines.get(start..)?.to_vec())
}

/// The host a URI names, for the schemes that name one (http, https, ws,
/// wss): a backslash ends the authority as a browser reads it, user info
/// before `@` is dropped, an IPv6 literal stays whole. `None` for other
/// schemes (`urn:`, `ipfs://`, `did:`) and for no host.
pub(crate) fn uri_host(uri: &str) -> Option<String> {
    let (scheme, rest) = uri.split_once("://")?;
    if !matches!(
        scheme.to_ascii_lowercase().as_str(),
        "http" | "https" | "ws" | "wss"
    ) {
        return None;
    }
    let authority = rest.split(['/', '?', '#', '\\']).next()?;
    let host_port = authority.rsplit('@').next()?;
    let h = if host_port.starts_with('[') {
        host_port.split_inclusive(']').next()?
    } else {
        host_port.split(':').next()?
    };
    (!h.is_empty()).then(|| h.to_ascii_lowercase())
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
