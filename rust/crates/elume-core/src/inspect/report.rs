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
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Fact {
    pub label: String,
    pub value: String,
    /// How the value is known.
    pub basis: Basis,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Finding {
    pub title: String,
    pub detail: String,
    /// What the finding rests on.
    pub basis: Basis,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ErrorView {
    pub title: String,
    pub detail: String,
}

pub(super) fn report(classified: &Classified, slots: &[Slot]) -> Report {
    let mut r = Builder::default();
    r.fact("Method", classified.method.name());

    let kind = match &classified.request {
        SignRequest::Transaction(tx) => {
            r.transaction(classified.method, tx);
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
            r.user_operation(op);
            "ERC-4337 user operation"
        }
    };

    for note in &classified.notes {
        r.risks.push(note_finding(note));
    }

    Report {
        method: classified.method.name().to_owned(),
        kind: kind.to_owned(),
        scope: SCOPE.to_owned(),
        facts: r.facts,
        risks: r.risks,
        effects: r.effects,
        inferences: r.inferences,
        contracts: slots.iter().map(contracts::section).collect(),
        readable: Vec::new(),
        simulation: None,
        signature: match &classified.request {
            SignRequest::TypedData(td) if td.version != TypedDataVersion::V1 => {
                Some(signature::section(&td.json, &td.signer))
            }
            _ => None,
        },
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
    };
    ErrorView {
        title: title.to_owned(),
        detail,
    }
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
        });
    }

    /// A property of the request as written (its shape, its fields).
    fn risk(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.risks.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::request(),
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
        match data {
            None => self.fact("Calldata", "none"),
            Some(data) => {
                self.fact("Calldata", byte_count(data));
                if let Some(selector) = selector_of(data) {
                    self.fact("Function selector", selector);
                }
            }
        }
    }

    fn transaction(&mut self, method: SignMethod, tx: &Transaction) {
        self.fact(
            "Broadcast",
            if method == SignMethod::EthSendTransaction {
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
        self.opt_fact("Chain ID", tx.chain_id);
        if let Some(nonce) = &tx.nonce {
            self.fact("Nonce", nonce);
        }
        if let Some(gas) = &tx.gas {
            self.fact("Gas limit", gas);
        }
        self.calldata_facts(tx.data.as_deref());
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
        if message.sign_in {
            self.inference(
                "Looks like Sign-In with Ethereum (EIP-4361)",
                "The first line has the sign-in format. The domain it names has not been \
                 checked against the site asking for the signature, and the rest of the \
                 message has not been parsed.",
            );
        }
    }

    fn raw_sign(&mut self, raw: &RawSign) {
        self.fact("Signer", &raw.signer);
        self.fact("Data", &raw.data);
        self.fact("Length", byte_count(&raw.data));
    }

    fn user_operation(&mut self, op: &UserOperation) {
        match &op.source {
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
    let (title, detail) = match note {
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
            "eth_sign signs raw bytes without a message prefix. What they authorize cannot \
             be shown from the request.",
        ),
        Note::DelegatesAccount => (
            "Delegates the account (EIP-7702)",
            "The transaction sets the account's code to the listed contract, which would then \
             control everything the account holds.",
        ),
    };
    Finding {
        title: title.to_owned(),
        detail: detail.to_owned(),
        basis: Basis::request(),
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
            ["Blind signature", "Data may be a hash"]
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
