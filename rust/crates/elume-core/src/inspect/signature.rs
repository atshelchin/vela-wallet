//! What an EIP-712 signature permits, from the request alone (no RPC):
//!
//! - **facts**: the digest the wallet signs, computed here (`crate::eip712`),
//!   and the format, recognized only when the message's type is exactly one
//!   elume knows, whose typehash was found in the deployed code of the
//!   contract that checks it (Ethereum mainnet; `rust/tools/sim-replay/typehashes.mjs`);
//! - **grants**: each permission the signature carries: its values read from
//!   the signed message (verified), what they let someone do (an inference:
//!   it holds if the contract behaves as its published source does);
//! - **risks**: properties of the message as signed (unlimited amounts,
//!   proceeds to another address, a delegatecall, nothing in return…);
//! - **unknowns**: what cannot be told from the request (current nonces,
//!   approvals, who owns the Safe, what an extension does), each inconclusive.
//!
//! Nothing here says a signature is safe: the format and the grants describe
//! what is signed, never whether to sign it.

use facet::Facet;
use num_bigint::BigUint;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::evidence::Basis;
use super::gist::{self, GistItem, GistKind, GistLeg, GistRole, GistSection};
use super::report::{Fact, Finding};
use crate::clear_signing::value::{self, keccak};
use crate::eip712;
use crate::simulate;

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SignatureSection {
    /// The digest and how it was computed, the format, the domain.
    pub facts: Vec<Fact>,
    /// What the signature lets someone do, one entry per permission.
    pub grants: Vec<Grant>,
    pub risks: Vec<Finding>,
    /// What the call a signature approves does (assets it sends): effects,
    /// not risk indicators.
    pub effects: Vec<Finding>,
    /// What cannot be told from the request.
    pub unknowns: Vec<Finding>,
    /// What was read on chain about it, kept apart; `None` until the view
    /// attaches it.
    pub chain: Option<ChainView>,
    /// A CoW order's app data document, verified against the signed hash;
    /// `None` for anything else.
    pub app_data: Option<super::app_data::AppDataView>,
}

/// One permission: its values, then what it lets someone do.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Grant {
    pub title: String,
    pub rows: Vec<Fact>,
    pub meaning: Finding,
}

/// The formats recognized, by their exact `encodeType`. Each typehash was
/// found in the deployed code (or, for older compilers, the type string)
/// of the contract named, on Ethereum mainnet, November 2026.
const PERMIT_DETAILS: &str =
    "PermitDetails(address token,uint160 amount,uint48 expiration,uint48 nonce)";
const TOKEN_PERMISSIONS: &str = "TokenPermissions(address token,uint256 amount)";
const EIP2612: &str =
    "Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)";
const DAI: &str =
    "Permit(address holder,address spender,uint256 nonce,uint256 expiry,bool allowed)";
const SAFE_TX: &str = "SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)";
const SEAPORT: &str = "OrderComponents(address offerer,address zone,OfferItem[] offer,ConsiderationItem[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 counter)ConsiderationItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)OfferItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)";
const COW: &str = "Order(address sellToken,address buyToken,address receiver,uint256 sellAmount,uint256 buyAmount,uint32 validTo,bytes32 appData,uint256 feeAmount,string kind,bool partiallyFillable,string sellTokenBalance,string buyTokenBalance)";
const ONEINCH: &str = "Order(uint256 salt,address maker,address receiver,address makerAsset,address takerAsset,uint256 makingAmount,uint256 takingAmount,uint256 makerTraits)";
const WITNESS_STUB: &str = "PermitWitnessTransferFrom(TokenPermissions permitted,address spender,uint256 nonce,uint256 deadline,";

// UniswapX: each witness type is the string its reactor passes Permit2
// (`PERMIT2_ORDER_TYPE` in its order library), which Permit2 signs after
// WITNESS_STUB. Checked whole: swappers' signatures over exactly these types
// recover from orders the reactors filled (rust/tools/sim-replay/uniswapx.mjs,
// `fixtures/signatures/uniswapx_filled.json`).
const UX_ORDER_INFO: &str = "OrderInfo(address reactor,address swapper,uint256 nonce,uint256 deadline,address additionalValidationContract,bytes additionalValidationData)";
const UX_DUTCH_OUTPUT: &str =
    "DutchOutput(address token,uint256 startAmount,uint256 endAmount,address recipient)";
const UX_EXCLUSIVE_DUTCH: &str = "ExclusiveDutchOrder(OrderInfo info,uint256 decayStartTime,uint256 decayEndTime,address exclusiveFiller,uint256 exclusivityOverrideBps,address inputToken,uint256 inputStartAmount,uint256 inputEndAmount,DutchOutput[] outputs)";
const UX_V2_DUTCH: &str = "V2DutchOrder(OrderInfo info,address cosigner,address baseInputToken,uint256 baseInputStartAmount,uint256 baseInputEndAmount,DutchOutput[] baseOutputs)";
const UX_NONLINEAR: &str = "NonlinearDutchDecay(uint256 relativeBlocks,int256[] relativeAmounts)";
const UX_V3_INPUT: &str = "V3DutchInput(address token,uint256 startAmount,NonlinearDutchDecay curve,uint256 maxAmount,uint256 adjustmentPerGweiBaseFee)";
const UX_V3_DUTCH: &str = "V3DutchOrder(OrderInfo info,address cosigner,uint256 startingBaseFee,V3DutchInput baseInput,V3DutchOutput[] baseOutputs)";
const UX_V3_OUTPUT: &str = "V3DutchOutput(address token,uint256 startAmount,NonlinearDutchDecay curve,address recipient,uint256 minAmount,uint256 adjustmentPerGweiBaseFee)";

/// UniswapX's order types elume interprets: each filled by one reactor.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Ux {
    Exclusive,
    V2,
    V3,
}

impl Ux {
    const ALL: [Self; 3] = [Self::Exclusive, Self::V2, Self::V3];

    /// The whole type Permit2 signs.
    fn encode_type(self) -> String {
        let witness = match self {
            Self::Exclusive => format!(
                "ExclusiveDutchOrder witness){UX_DUTCH_OUTPUT}{UX_EXCLUSIVE_DUTCH}{UX_ORDER_INFO}{TOKEN_PERMISSIONS}"
            ),
            Self::V2 => format!(
                "V2DutchOrder witness){UX_DUTCH_OUTPUT}{UX_ORDER_INFO}{TOKEN_PERMISSIONS}{UX_V2_DUTCH}"
            ),
            Self::V3 => format!(
                "V3DutchOrder witness){UX_NONLINEAR}{UX_ORDER_INFO}{TOKEN_PERMISSIONS}{UX_V3_INPUT}{UX_V3_DUTCH}{UX_V3_OUTPUT}"
            ),
        };
        format!("{WITNESS_STUB}{witness}")
    }
    fn order(self) -> &'static str {
        match self {
            Self::Exclusive => "ExclusiveDutchOrder",
            Self::V2 => "V2DutchOrder",
            Self::V3 => "V3DutchOrder",
        }
    }
    fn reactor(self) -> &'static str {
        match self {
            Self::Exclusive => "ExclusiveDutchOrderReactor",
            Self::V2 => "V2DutchOrderReactor",
            Self::V3 => "V3DutchOrderReactor",
        }
    }
    /// Where its swappers' signatures were recovered from filled orders.
    fn filled_on(self) -> &'static str {
        match self {
            Self::Exclusive | Self::V2 => "Ethereum mainnet",
            Self::V3 => "Arbitrum (it has filled none on Ethereum mainnet)",
        }
    }
}

/// UniswapX's reactors, by chain, as UniswapX's README lists them (November
/// 2026); chains whose IDs elume does not hold with certainty are left out,
/// so an order there is not interpreted.
const UX_REACTORS: [(Ux, u64, &str); 10] = [
    (
        Ux::Exclusive,
        1,
        "0x6000da47483062a0d734ba3dc7576ce6a0b645c4",
    ),
    (Ux::V2, 1, "0x00000011f84b9aa48e5f8aa8b9897600006289be"),
    (Ux::V3, 1, "0x0000000015757c461808ea25eb309638b62681cf"),
    (Ux::V3, 10, "0x000000000923439a92dae8930613568824108631"),
    (Ux::V3, 56, "0x00000000a55e50c71b70db3c8b58749cd1e18eb2"),
    (Ux::V3, 130, "0x000000005af66799d1a6317714d66800f9ca1406"),
    (Ux::V3, 137, "0x00000000bab6e234db8ad638b6a6395b7c499bc4"),
    (Ux::V3, 480, "0x00000000d714ea34028930b762e96bfbe50f42c2"),
    (Ux::V3, 8453, "0x000000008a8330b5d1f43a62bf4c673a49f27ba0"),
    (Ux::V3, 42161, "0xb274d5f4b833b61b340b654d600a864fb604a87c"),
];

pub(crate) const PERMIT2: &str = "0x000000000022d473030f116ddee9f6b43ac78ba3";
const SEAPORT_16: &str = "0x0000000000000068f116a894984e2db1123eb395";
const SEAPORT_15: &str = "0x00000000000000adc04c56bf30ac9d3c0aaf14dc";
const SEAPORT_14: &str = "0x00000000000001ad428e4906ae43d8f9852d0dd6";
const SEAPORT_11: &str = "0x00000000006c3852cbef3e08e8df289169ede581";
const COW_SETTLEMENT: &str = "0x9008d19f58aabd9ed0d60971565aa8510560ab41";
const ONEINCH_ROUTER: &str = "0x111111125421ca6dc452d289314280a0f8842a65";

/// The name elume gives a contract its own tables list (UniswapX's
/// reactors on their chains, Seaport, CoW Protocol's settlement, 1inch's
/// router), as the grants name them.
pub(crate) fn known_name(chain: Option<u64>, address: &str) -> Option<String> {
    if let Some((ux, ..)) = UX_REACTORS
        .iter()
        .find(|(_, c, a)| Some(*c) == chain && *a == address)
    {
        return Some(format!("UniswapX's {}", ux.reactor()));
    }
    if UX_REACTORS.iter().any(|(_, _, a)| *a == address) {
        return None;
    }
    let named = [
        (SEAPORT_16, "Seaport 1.6"),
        (SEAPORT_15, "Seaport 1.5"),
        (SEAPORT_14, "Seaport 1.4"),
        (SEAPORT_11, "Seaport 1.1"),
        (COW_SETTLEMENT, "CoW Protocol's settlement"),
        (ONEINCH_ROUTER, "1inch AggregationRouterV6"),
    ];
    named
        .iter()
        .find(|(a, _)| *a == address)
        .map(|(_, n)| (*n).to_owned())
}

/// Every address the signature tables list (Seaport, CoW's settlement,
/// 1inch's router, UniswapX's reactors).
#[cfg(test)]
pub(crate) fn table_addresses() -> Vec<String> {
    let mut out: Vec<String> = [
        SEAPORT_16,
        SEAPORT_15,
        SEAPORT_14,
        SEAPORT_11,
        COW_SETTLEMENT,
        ONEINCH_ROUTER,
    ]
    .iter()
    .map(|a| (*a).to_owned())
    .collect();
    for (_, _, a) in UX_REACTORS {
        if !out.iter().any(|x| x == a) {
            out.push(a.to_owned());
        }
    }
    out
}

/// The UniswapX reactor at `address`, by name, on each chain the table
/// lists it for.
pub(crate) fn reactor_chains(address: &str) -> Vec<(String, u64)> {
    UX_REACTORS
        .iter()
        .filter(|(_, _, a)| *a == address)
        .map(|(ux, c, _)| (format!("UniswapX's {}", ux.reactor()), *c))
        .collect()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Format {
    Eip2612,
    Dai,
    Permit2Single,
    Permit2Batch,
    Permit2Transfer,
    Permit2BatchTransfer,
    Permit2Witness,
    UniswapX(Ux),
    SafeTx,
    Seaport,
    Cow,
    OneInch,
}

impl Format {
    fn of(encode_type: &str) -> Option<Self> {
        let permit2 = |head: &str| format!("{head}{PERMIT_DETAILS}");
        let transfer = |head: &str| format!("{head}{TOKEN_PERMISSIONS}");
        if let Some(ux) = Ux::ALL.into_iter().find(|u| u.encode_type() == encode_type) {
            return Some(Self::UniswapX(ux));
        }
        Some(match encode_type {
            t if t == EIP2612 => Self::Eip2612,
            t if t == DAI => Self::Dai,
            t if t
                == permit2(
                    "PermitSingle(PermitDetails details,address spender,uint256 sigDeadline)",
                ) =>
            {
                Self::Permit2Single
            }
            t if t
                == permit2(
                    "PermitBatch(PermitDetails[] details,address spender,uint256 sigDeadline)",
                ) =>
            {
                Self::Permit2Batch
            }
            t if t
                == transfer(
                    "PermitTransferFrom(TokenPermissions permitted,address spender,uint256 nonce,uint256 deadline)",
                ) =>
            {
                Self::Permit2Transfer
            }
            t if t
                == transfer(
                    "PermitBatchTransferFrom(TokenPermissions[] permitted,address spender,uint256 nonce,uint256 deadline)",
                ) =>
            {
                Self::Permit2BatchTransfer
            }
            t if t.starts_with(WITNESS_STUB) && t.contains(TOKEN_PERMISSIONS) => {
                Self::Permit2Witness
            }
            t if t == SAFE_TX => Self::SafeTx,
            t if t == SEAPORT => Self::Seaport,
            t if t == COW => Self::Cow,
            t if t == ONEINCH => Self::OneInch,
            _ => return None,
        })
    }

    fn name(self) -> &'static str {
        match self {
            Self::Eip2612 => "EIP-2612 permit (a token allowance)",
            Self::Dai => "DAI-style permit (a token allowance)",
            Self::Permit2Single => "Permit2 allowance (PermitSingle)",
            Self::Permit2Batch => "Permit2 allowances (PermitBatch)",
            Self::Permit2Transfer => "Permit2 one-time transfer (PermitTransferFrom)",
            Self::Permit2BatchTransfer => "Permit2 one-time transfers (PermitBatchTransferFrom)",
            Self::Permit2Witness => {
                "Permit2 one-time transfer with a witness (PermitWitnessTransferFrom)"
            }
            Self::UniswapX(Ux::Exclusive) => {
                "UniswapX order (ExclusiveDutchOrder, signed through Permit2)"
            }
            Self::UniswapX(Ux::V2) => "UniswapX order (V2DutchOrder, signed through Permit2)",
            Self::UniswapX(Ux::V3) => "UniswapX order (V3DutchOrder, signed through Permit2)",
            Self::SafeTx => "Safe transaction (SafeTx, Safe 1.1.1 and later)",
            Self::Seaport => "Seaport order (OrderComponents)",
            Self::Cow => "CoW Protocol order",
            Self::OneInch => "1inch limit order (v4)",
        }
    }

    /// How its type was checked against the contracts that verify it.
    fn checked(self) -> String {
        if let Self::UniswapX(ux) = self {
            return format!(
                "its type is exactly this format's: Permit2's fixed start (found in Permit2's deployed code), then \
                 the witness type UniswapX's {} passes Permit2; swappers' signatures over exactly this type were \
                 recovered from orders that reactor filled on {} (checked November 2026)",
                ux.reactor(),
                ux.filled_on()
            );
        }
        format!(
            "its type is exactly this format's; that typehash was found in {} on Ethereum mainnet (checked \
             November 2026)",
            self.checked_in()
        )
    }

    /// Where its typehash was found.
    fn checked_in(self) -> &'static str {
        match self {
            Self::Eip2612 => "USDC's, UNI's and AAVE's deployed code",
            Self::Dai => "DAI's deployed code",
            Self::Permit2Single
            | Self::Permit2Batch
            | Self::Permit2Transfer
            | Self::Permit2BatchTransfer => "Permit2's deployed code",
            Self::Permit2Witness => {
                "Permit2's deployed code (the type's fixed start; the witness type is the spender's)"
            }
            Self::UniswapX(_) => "Permit2's deployed code",
            Self::SafeTx => "the Safe 1.1.1, 1.3.0 and 1.4.1 singletons' deployed code",
            Self::Seaport => "Seaport 1.1's, 1.4's, 1.5's and 1.6's deployed code",
            Self::Cow => "CoW Protocol's settlement contract's deployed code",
            Self::OneInch => "1inch's AggregationRouterV6's deployed code",
        }
    }
}

/// Risks that compare the message with its signer: not stated when the
/// request names no signer.
const SIGNER_RISKS: [&str; 8] = [
    "The owner is not the signer",
    "The holder is not the signer",
    "The offerer is not the signer",
    "The maker is not the signer",
    "The order spends another address's tokens",
    "Proceeds go to another address",
    "Nothing guaranteed in return",
    "Part of the proceeds go to another address",
];

/// What a domain's missing fields would make risks of: not said of a
/// domain the request does not state.
const DOMAIN_RISKS: [&str; 2] = ["Not bound to a chain", "No verifying contract"];

/// The section for a typed-data request (`json`: the typed data as sent).
/// `undetermined`: the domain fields it does not state although what is
/// signed depends on them ([`crate::sign_request::TypedData::undetermined`]).
pub(super) fn section(json: &str, signer: &str, undetermined: &[String]) -> SignatureSection {
    analyse(json, signer, &[], undetermined).done()
}

/// The grants again, once the chain has answered the tokens' symbols and
/// decimals: each raw amount followed by the same amount in the token's
/// own units.
pub(crate) fn grants_in_units(
    json: &str,
    signer: &str,
    tokens: &[TokenRead],
    undetermined: &[String],
) -> Vec<Grant> {
    analyse(json, signer, tokens, undetermined).grants
}

/// What the section's grants state, as gist items, and what they leave
/// open: the same reading as [`section`] (with the tokens read, as
/// [`grants_in_units`] states them), from the same signed values.
pub(super) fn gist(
    json: &str,
    signer: &str,
    tokens: &[TokenRead],
    undetermined: &[String],
) -> (Vec<GistItem>, Vec<Finding>) {
    let s = analyse(json, signer, tokens, undetermined);
    (s.gist, s.gist_gaps)
}

fn analyse(json: &str, signer: &str, tokens: &[TokenRead], undetermined: &[String]) -> Out {
    let mut s = Out {
        tokens: tokens.to_vec(),
        ..Out::default()
    };
    let typed: Value = match serde_json::from_str(json) {
        Ok(v) => v,
        Err(_) => {
            s.unknown("The typed data could not be read", "It is not valid JSON.");
            return s;
        }
    };
    let hashes = match eip712::hash(&typed) {
        Ok(h) => h,
        Err(reason) => {
            s.risk(
                "What is signed cannot be computed unambiguously",
                format!(
                    "{}. Wallets and libraries could sign different digests for this request, so nothing \
                     here can say what the signature covers.",
                    capitalize(&reason)
                ),
                Basis::inconclusive(reason),
            );
            return s;
        }
    };
    if undetermined.is_empty() {
        let computed = Basis::verified(
            "computed here from the request: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), as EIP-712 defines",
        );
        s.fact("Signing digest", value::hex(&hashes.digest), computed);
        s.fact(
            "Domain separator",
            value::hex(&hashes.domain_separator),
            Basis::verified(format!(
                "computed here: hashStruct of the domain, typed {}",
                hashes.domain_type
            )),
        );
    } else {
        s.unknown(
            "What is signed",
            format!(
                "Not determined: the export does not say which Safe on which chain ({} not given), and the \
                 digest the owners sign is computed over both.",
                undetermined.join(" and ")
            ),
        );
    }
    if let Some(h) = hashes.message_hash {
        s.fact(
            "Message hash",
            value::hex(&h),
            Basis::verified("computed here: hashStruct(message)"),
        );
    }
    if !hashes.unsigned_fields.is_empty() {
        s.risk(
            "Fields that are not signed",
            format!(
                "{} {} no type declares, so {} not part of what is signed, though a page could display {}.",
                hashes.unsigned_fields.join(", "),
                if hashes.unsigned_fields.len() == 1 { "is a field" } else { "are fields" },
                if hashes.unsigned_fields.len() == 1 { "it is" } else { "they are" },
                if hashes.unsigned_fields.len() == 1 { "it" } else { "them" },
            ),
            Basis::verified("compared here with the request's own types"),
        );
    }
    let domain = &typed["domain"];
    let message = &typed["message"];
    let format = hashes.primary_type.as_deref().and_then(Format::of);
    let Some(format) = format else {
        let contract = domain["verifyingContract"]
            .as_str()
            .unwrap_or("the contract that checks it");
        s.unknown(
            "Not a format elume recognizes",
            format!(
                "What this signature permits is decided by the code at {contract}: the message's fields are shown \
                 above, but their meaning is not interpreted here."
            ),
        );
        return s;
    };
    s.fact("Format", format.name(), Basis::verified(format.checked()));
    s.domain_fields = hashes.domain_fields.clone();
    let m = Msg { message, signer };
    match format {
        Format::Eip2612 => eip2612(&m, domain, &mut s),
        Format::Dai => dai(&m, domain, &mut s),
        Format::Permit2Single | Format::Permit2Batch => permit2_allowance(&m, domain, &mut s),
        Format::Permit2Transfer | Format::Permit2BatchTransfer | Format::Permit2Witness => {
            permit2_transfer(&m, domain, format, &typed, &mut s);
        }
        Format::UniswapX(ux) => uniswapx(&m, domain, ux, &typed, &mut s),
        Format::SafeTx => safe_tx(&m, domain, &mut s),
        Format::Seaport => seaport(&m, domain, &mut s),
        Format::Cow => cow(&m, domain, &mut s),
        Format::OneInch => oneinch(&m, domain, &mut s),
    }
    // A domain the request leaves out is not known to lack anything: no
    // property of it is said.
    if !undetermined.is_empty() {
        s.risks
            .retain(|r| !DOMAIN_RISKS.contains(&r.title.as_str()));
    }
    // No signer named (typed data pasted alone): what compares with the
    // signer is not determined, said once instead.
    if value::address(signer).is_none() && !s.grants.is_empty() {
        s.risks
            .retain(|r| !SIGNER_RISKS.contains(&r.title.as_str()));
        s.unknown(
            "Who signs it",
            "The request does not name its signer, so whether the signer is the one whose tokens or order \
             this is, and whether proceeds go to the signer, is not determined here.",
        );
    }
    // Every other risk is a property of the message as signed: about each
    // item it grants.
    let titles: Vec<String> = s
        .risks
        .iter()
        .map(|r| r.title.clone())
        .filter(|t| !s.per_item.contains(t))
        .collect();
    for it in &mut s.gist {
        for t in &titles {
            let note = gist::GistSource {
                section: GistSection::SignatureRisks,
                title: t.clone(),
                within: None,
                nth: None,
            };
            if !it.notes.contains(&note) {
                it.notes.push(note);
            }
        }
    }
    s
}

// --- Building blocks ---------------------------------------------------------------

#[derive(Default)]
struct Out {
    facts: Vec<Fact>,
    grants: Vec<Grant>,
    risks: Vec<Finding>,
    effects: Vec<Finding>,
    unknowns: Vec<Finding>,
    /// The domain's fields that are signed (declared in its type).
    domain_fields: Vec<String>,
    /// The grants as gist items, and what they leave open.
    gist: Vec<GistItem>,
    gist_gaps: Vec<Finding>,
    /// The tokens the chain answered for (none before it is read).
    tokens: Vec<TokenRead>,
    /// Risks noted on one item only (a grant of several in one message).
    per_item: Vec<String>,
}

/// How an amount in a token's own units is known: its decimals and symbol
/// are its contract's answers, over an RPC.
pub(super) const UNITS: &str = "the token's own symbol() and decimals(), read on chain over RPC";

impl Out {
    /// The risk just stated is about the item just made, alone.
    fn note_last(&mut self, title: &str) {
        if let Some(it) = self.gist.last_mut() {
            it.notes.push(gist::GistSource {
                section: GistSection::SignatureRisks,
                title: title.to_owned(),
                within: None,
                nth: None,
            });
        }
        self.per_item.push(title.to_owned());
    }

    fn signs(&self, field: &str) -> bool {
        self.domain_fields.iter().any(|f| f == field)
    }

    /// `n` raw units of `token` in its own units, when the chain answered
    /// its symbol and decimals: (amount, symbol, decimals).
    fn units(&self, token: &str, n: &BigUint, bits: u32) -> Option<(String, String, u32)> {
        if *n == max_of(bits) {
            return None;
        }
        let t = value::address(token)?;
        match self.tokens.iter().find(|(x, ..)| *x == t)? {
            (_, Some(symbol), Some(d)) => Some((scaled(n, *d), symbol.clone(), *d)),
            _ => None,
        }
    }

    /// The row stating `label`'s amount in the token's units, if known.
    fn units_row(&self, label: &str, token: &str, n: &BigUint, bits: u32) -> Option<Fact> {
        let (x, symbol, d) = self.units(token, n, bits)?;
        Some(Fact {
            label: format!("{label}, in the token's units"),
            value: format!(
                "{x} {symbol} ({n} raw units; decimals {d} as the token's contract answers)"
            ),
            basis: Basis::claim(UNITS),
            typed: None,
        })
    }

    /// The gist's amount: in the token's units where [`Out::units_row`]
    /// states them (then resting on the token's answers too), else raw.
    fn units_amount(&self, token: &str, n: &BigUint, bits: u32) -> (gist::GistAmount, bool) {
        let raw = gist_amount(n, bits);
        match self.units(token, n, bits) {
            Some((x, ..)) => (
                gist::GistAmount {
                    text: x,
                    raw: false,
                    ..raw
                },
                true,
            ),
            None => (raw, false),
        }
    }
}

/// A basis, weakened by the token's answers when an amount rests on them.
fn in_units(basis: Basis, scaled: bool) -> Basis {
    if scaled {
        gist::weakest(basis, &Basis::claim(UNITS))
    } else {
        basis
    }
}

impl Out {
    fn fact(&mut self, label: impl Into<String>, value: impl Into<String>, basis: Basis) {
        self.facts.push(Fact {
            label: label.into(),
            value: value.into(),
            basis,
            typed: None,
        });
    }
    fn risk(&mut self, title: impl Into<String>, detail: impl Into<String>, basis: Basis) {
        self.risks.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis,
            typed: None,
        });
    }
    /// A property of the message as signed.
    fn signed_risk(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.risk(title, detail, signed());
    }
    fn unknown(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        let detail = detail.into();
        self.unknowns.push(Finding {
            title: title.into(),
            basis: Basis::inconclusive("not determined from the request"),
            detail,
            typed: None,
        });
    }
    fn grant(
        &mut self,
        title: impl Into<String>,
        rows: Vec<Fact>,
        meaning: impl Into<String>,
        rests_on: &str,
    ) {
        self.grants.push(Grant {
            title: title.into(),
            rows,
            meaning: Finding {
                title: "What it lets someone do".into(),
                detail: format!("{} This holds if {rests_on}.", meaning.into()),
                basis: Basis::Inference,
                typed: None,
            },
        });
    }
    fn done(self) -> SignatureSection {
        SignatureSection {
            facts: self.facts,
            grants: self.grants,
            risks: self.risks,
            effects: self.effects,
            unknowns: self.unknowns,
            chain: None,
            app_data: None,
        }
    }
}

/// Read from the signed message.
fn signed() -> Basis {
    Basis::verified("read from the signed message")
}

fn row(label: impl Into<String>, value: impl Into<String>) -> Fact {
    Fact {
        label: label.into(),
        value: value.into(),
        basis: signed(),
        typed: None,
    }
}

struct Msg<'a> {
    message: &'a Value,
    signer: &'a str,
}

impl Msg<'_> {
    fn at<'v>(v: &'v Value, path: &str) -> &'v Value {
        path.split('.').fold(v, |v, k| &v[k])
    }
    fn addr(&self, path: &str) -> String {
        addr(Self::at(self.message, path))
    }
    fn uint(&self, path: &str) -> BigUint {
        uint(Self::at(self.message, path))
    }
    fn is_signer(&self, address: &str) -> bool {
        address.eq_ignore_ascii_case(self.signer)
    }
}

fn addr(v: &Value) -> String {
    v.as_str().map(str::to_ascii_lowercase).unwrap_or_default()
}

fn uint(v: &Value) -> BigUint {
    eip712::integer(v, "")
        .ok()
        .and_then(|n| n.to_biguint())
        .unwrap_or_default()
}

fn max_of(bits: u32) -> BigUint {
    (BigUint::from(1u8) << bits) - 1u8
}

/// 2^128 raw units or more: more than any token's supply in practice, so
/// unlimited in effect (one below the largest value is not a limit).
fn unlimited(n: &BigUint) -> bool {
    *n >= BigUint::from(1u8) << 128u32
}

/// From 2100 on: a time that, in practice, never comes.
fn never(n: &BigUint) -> bool {
    *n >= BigUint::from(4_102_444_800u64)
}

/// A raw amount: the token's units, unread decimals.
fn amount(n: &BigUint, bits: u32) -> String {
    if *n == max_of(bits) {
        format!("unlimited (the largest uint{bits})")
    } else if unlimited(n) {
        format!("{n}: unlimited in effect (2^128 raw units or more)")
    } else {
        format!("{n} (raw units; the token's decimals are not read here)")
    }
}

fn how_much(n: &BigUint) -> String {
    if unlimited(n) {
        "an unlimited amount".to_owned()
    } else {
        n.to_string()
    }
}

/// A Unix time as a UTC date; `never` for the largest value of its type.
pub(super) fn time(n: &BigUint, bits: u32) -> String {
    if *n == max_of(bits) {
        return format!("never (the largest uint{bits})");
    }
    match u64::try_from(n) {
        Ok(secs) if secs < 4_102_444_800 => format!("{} ({secs})", utc(secs)),
        Ok(secs) if secs < 253_402_300_800 => format!("{} ({secs}): never, in practice", utc(secs)),
        _ => format!("{n}, beyond the year 9999: never, in practice"),
    }
}

/// `time` says never, or never in practice.
pub(super) fn never_time(n: &BigUint, bits: u32) -> bool {
    *n == max_of(bits) || never(n)
}

/// A raw amount as [`amount`] shows it, for the gist: the number, or the
/// words for the largest value; unlimited by [`unlimited`]'s threshold.
fn gist_amount(n: &BigUint, bits: u32) -> gist::GistAmount {
    let max = *n == max_of(bits);
    gist::amount(if max {
        format!("unlimited (the largest uint{bits})")
    } else {
        n.to_string()
    })
    .unlimited(unlimited(n))
    .raw(!max)
}

/// A time as [`time`] shows it.
fn gist_time(n: &BigUint, bits: u32) -> gist::GistUntil {
    gist::until(time(n, bits), never_time(n, bits))
}

/// Whose tokens: `None` for the signer's own, else the account named.
fn whose_account(owner: &str, m: &Msg) -> Option<String> {
    (!m.is_signer(owner))
        .then(|| value::address(owner).map_or_else(|| owner.to_owned(), |a| value::checksum(&a)))
}

/// `YYYY-MM-DD HH:MM:SS UTC` (proleptic Gregorian, from days since 1970).
fn utc(secs: u64) -> String {
    let days = i64::try_from(secs / 86_400).unwrap_or(0);
    let rem = secs % 86_400;
    // Howard Hinnant's civil_from_days.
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

fn capitalize(s: &str) -> String {
    let mut c = s.chars();
    c.next()
        .map(|f| f.to_uppercase().collect::<String>() + c.as_str())
        .unwrap_or_default()
}

/// The domain names its verifying contract, and it is the one expected.
fn expect_contract(domain: &Value, expected: &[(&str, &str)], what: &str, s: &mut Out) -> bool {
    let at = domain["verifyingContract"]
        .as_str()
        .map(str::to_ascii_lowercase);
    if at.is_some() && !s.signs("verifyingContract") {
        s.risk(
            "The verifying contract is not signed",
            format!(
                "The domain names a contract, but its type does not include verifyingContract, so the signature is \
                 not bound to {what}'s or any contract."
            ),
            Basis::verified("the request's domain type, read here"),
        );
        return false;
    }
    match at {
        Some(a) if expected.iter().any(|(e, _)| *e == a) => {
            let name = expected
                .iter()
                .find(|(e, _)| *e == a)
                .map_or("", |(_, n)| n);
            s.fact(
                "Checked by",
                format!("{a} ({name})"),
                Basis::claim(format!(
                    "the domain's verifying contract, read from the request, is {name}'s canonical address \
                     (elume's list; that the contract at this address on this chain is {name} is not checked here)"
                )),
            );
            true
        }
        Some(a) => {
            s.risk(
                format!("{what}'s format, but not {what}'s contract"),
                format!(
                    "The message has {what}'s format, but its domain names {a}, not {what}'s canonical contract. \
                     Only the code at {a} decides what this signature does there."
                ),
                Basis::verified("the request's domain, compared here with the canonical address"),
            );
            false
        }
        None => {
            s.risk(
                "No verifying contract",
                format!(
                    "The domain names no verifying contract, so the signature is not bound to {what}'s; any \
                     contract that accepts this domain could use it."
                ),
                signed(),
            );
            false
        }
    }
}

fn chain_bound(domain: &Value, s: &mut Out) {
    if !s.signs("chainId") {
        s.risk(
            "Not bound to a chain",
            if domain.get("chainId").is_none_or(Value::is_null) {
                "The domain has no chainId, so the same signature is valid on every chain where the verifying \
                 contract accepts this domain."
            } else {
                "The domain names a chain, but its type does not include chainId, so it is not signed: the same \
                 signature is valid on every chain where the verifying contract accepts this domain."
            },
            Basis::verified("the request's domain type, read here"),
        );
    }
}

/// The verifying contract as a grant row: verified only when it is signed.
fn contract_row(domain: &Value, label: &str, role: &str, s: &mut Out) -> Fact {
    let at = addr(&domain["verifyingContract"]);
    if at.is_empty() {
        s.signed_risk(
            "No verifying contract",
            format!(
                "The domain names no verifying contract, so the signature is not bound to {role}."
            ),
        );
        return Fact {
            label: label.into(),
            value: "not named".into(),
            basis: Basis::inconclusive("the domain names none"),
            typed: None,
        };
    }
    if !s.signs("verifyingContract") {
        s.risk(
            "The verifying contract is not signed",
            format!("The domain names {at}, but its type does not include verifyingContract: the signature is not bound to {role}."),
            Basis::verified("the request's domain type, read here"),
        );
        return Fact {
            label: label.into(),
            value: at,
            basis: Basis::inconclusive("named by the domain, but not part of what is signed"),
            typed: None,
        };
    }
    Fact {
        label: label.into(),
        value: at,
        basis: Basis::verified(format!("the domain's verifying contract, signed: {role}")),
        typed: None,
    }
}

fn not_signer_owner(owner: &str, m: &Msg, what: &str, s: &mut Out) {
    if !m.is_signer(owner) {
        s.signed_risk(
            format!("The {what} is not the signer"),
            format!(
                "The message names {owner} as the {what}, but {} is asked to sign: the contract accepts the \
                 signature only from the {what} (or from code the {what} delegates to).",
                m.signer
            ),
        );
    }
}

// --- Formats ------------------------------------------------------------------------

fn eip2612(m: &Msg, domain: &Value, s: &mut Out) {
    let token = contract_row(domain, "Token", "the token that checks this permit", s);
    let (token_at, token_basis) = (token.value.clone(), token.basis.clone());
    let (owner, spender, value, deadline) = (
        m.addr("owner"),
        m.addr("spender"),
        m.uint("value"),
        m.uint("deadline"),
    );
    let mut rows = vec![
        token,
        row("Owner", &owner),
        row("Spender", &spender),
        row("Amount", amount(&value, 256)),
    ];
    rows.extend(s.units_row("Amount", &token_at, &value, 256));
    rows.push(row("Signature usable until", time(&deadline, 256)));
    rows.push(row("Nonce", m.uint("nonce").to_string()));
    let (in_token, scaled_value) = s.units_amount(&token_at, &value, 256);
    s.grant(
        "Token allowance",
        rows,
        format!(
            "Anyone holding this signature can submit it to the token. That sets {spender}'s allowance over \
             {owner}'s tokens to {} (replacing any current allowance), and the spender can then transfer up to \
             that much, at any time: the allowance itself does not expire, the deadline only limits when the \
             signature can be submitted.",
            how_much(&value)
        ),
        "the token implements EIP-2612 as the EIP specifies",
    );
    let basis = gist::weakest(token_basis, &Basis::Inference);
    let item = if value == BigUint::default() {
        GistItem::new(
            GistKind::Revoke,
            basis,
            GistSection::SignatureGrants,
            "Token allowance",
        )
    } else {
        GistItem::new(
            GistKind::Allow,
            in_units(basis, scaled_value),
            GistSection::SignatureGrants,
            "Token allowance",
        )
        .amount(in_token)
        .until(gist::until("the allowance itself does not expire", true))
    };
    s.gist.push(
        item.asset(gist::token_at(&token_at))
            .party(gist::party_at(&spender, GistRole::Spender))
            .usable_until(gist_time(&deadline, 256))
            .account(whose_account(&owner, m)),
    );
    if never(&deadline) {
        s.signed_risk(
            "No practical deadline",
            "The signature can be submitted at any time until its nonce is used.",
        );
    }
    if unlimited(&value) {
        s.signed_risk(
            "Unlimited allowance",
            format!("{spender} could transfer all of the owner's tokens, now and later."),
        );
    }
    not_signer_owner(&owner, m, "owner", s);
    chain_bound(domain, s);
    s.unknown(
        "Which token this is",
        "Its name, symbol and decimals are not read here; amounts are in raw units.",
    );
    s.unknown(
        "Whether the token honours this",
        "Whether the contract at the verifying address implements EIP-2612 as specified is not checked; its code \
         decides.",
    );
    s.unknown(
        "Whether the nonce is current",
        "The signature is usable only while the owner's nonce at the token equals the signed one; it is not read here.",
    );
    s.unknown(
        "Who the spender is",
        "Whether the spender is a known contract, or someone's account, is not checked here.",
    );
}

fn dai(m: &Msg, domain: &Value, s: &mut Out) {
    let token = contract_row(domain, "Token", "the token that checks this permit", s);
    let (token_at, token_basis) = (token.value.clone(), token.basis.clone());
    let (holder, spender, expiry) = (m.addr("holder"), m.addr("spender"), m.uint("expiry"));
    let allowed = m.message["allowed"].as_bool().unwrap_or(false);
    let basis = gist::weakest(token_basis, &Basis::Inference);
    let item = if allowed {
        GistItem::new(
            GistKind::Allow,
            basis,
            GistSection::SignatureGrants,
            "Token allowance (unlimited)",
        )
        .amount(gist::amount("unlimited").unlimited(true))
        .until(gist::until("at any time", true))
    } else {
        GistItem::new(
            GistKind::Revoke,
            basis,
            GistSection::SignatureGrants,
            "Token allowance revoked",
        )
    };
    s.gist.push(
        item.asset(gist::token_at(&token_at))
            .party(gist::party_at(&spender, GistRole::Spender))
            .usable_until(if expiry == BigUint::default() {
                gist::until("never: expiry 0 means no expiry", true)
            } else {
                gist_time(&expiry, 256)
            })
            .account(whose_account(&holder, m)),
    );
    s.grant(
        if allowed { "Token allowance (unlimited)" } else { "Token allowance revoked" },
        vec![
            token,
            row("Holder", &holder),
            row("Spender", &spender),
            row("Allowed", allowed.to_string()),
            row(
                "Signature usable until",
                if expiry == BigUint::default() { "never: expiry 0 means no expiry".into() } else { time(&expiry, 256) },
            ),
            row("Nonce", m.uint("nonce").to_string()),
        ],
        if allowed {
            format!(
                "Anyone holding this signature can submit it to the token. That sets {spender}'s allowance over \
                 {holder}'s tokens to the largest uint256 (unlimited), which the spender can use at any time."
            )
        } else {
            format!("Anyone holding this signature can submit it to set {spender}'s allowance over {holder}'s tokens to 0.")
        },
        "the token implements DAI's permit (allowed: the largest uint256, else 0; expiry 0: no expiry)",
    );
    if allowed {
        s.signed_risk(
            "Unlimited allowance",
            format!("{spender} could transfer all of the holder's tokens, now and later."),
        );
    }
    if expiry == BigUint::default() || never(&expiry) {
        s.signed_risk(
            "No deadline",
            "Expiry 0: the signature can be submitted at any time until its nonce is used.",
        );
    }
    not_signer_owner(&holder, m, "holder", s);
    chain_bound(domain, s);
    s.unknown(
        "Which token this is",
        "Its name and symbol are not read here.",
    );
    s.unknown(
        "Whether the nonce is current",
        "The holder's nonce at the token is not read here.",
    );
}

fn permit2_details(details: &Value, sig_deadline: Option<&BigUint>) -> Vec<Fact> {
    let mut rows = vec![
        row("Token", addr(&details["token"])),
        row("Amount", amount(&uint(&details["amount"]), 160)),
        row("Allowance expires", {
            let e = uint(&details["expiration"]);
            if e == BigUint::default() {
                "at the end of the block it is set in (expiration 0)".into()
            } else {
                time(&e, 48)
            }
        }),
        row("Nonce", uint(&details["nonce"]).to_string()),
    ];
    if let Some(d) = sig_deadline {
        rows.push(row("Signature usable until", time(d, 256)));
    }
    rows
}

fn permit2_allowance(m: &Msg, domain: &Value, s: &mut Out) {
    let canonical = expect_contract(domain, &[(PERMIT2, "Permit2")], "Permit2", s);
    let spender = m.addr("spender");
    let deadline = m.uint("sigDeadline");
    let details: Vec<Value> = match &m.message["details"] {
        Value::Array(items) => items.clone(),
        single => vec![single.clone()],
    };
    for (i, d) in details.iter().enumerate() {
        let mut rows = vec![row("Spender", &spender)];
        rows.extend(permit2_details(d, Some(&deadline)));
        let a = uint(&d["amount"]);
        let token = addr(&d["token"]);
        if let Some(r) = s.units_row("Amount", &token, &a, 160) {
            let at = rows
                .iter()
                .position(|r| r.label == "Amount")
                .map_or(rows.len(), |i| i + 1);
            rows.insert(at, r);
        }
        let (in_token, scaled) = s.units_amount(&token, &a, 160);
        let title = if details.len() > 1 {
            format!("Permit2 allowance {}", i + 1)
        } else {
            "Permit2 allowance".into()
        };
        let e = uint(&d["expiration"]);
        let item = if a == BigUint::default() {
            GistItem::new(
                GistKind::Revoke,
                Basis::Inference,
                GistSection::SignatureGrants,
                &title,
            )
        } else {
            GistItem::new(
                GistKind::Allow,
                in_units(Basis::Inference, scaled),
                GistSection::SignatureGrants,
                &title,
            )
            .amount(in_token)
            .until(if e == BigUint::default() {
                gist::until("at the end of the block it is set in (expiration 0)", false)
            } else {
                gist_time(&e, 48)
            })
        };
        s.gist.push(
            item.asset(gist::token_at(&addr(&d["token"])))
                .party(gist::party_at(&spender, GistRole::Spender))
                .usable_until(gist_time(&deadline, 256)),
        );
        s.grant(
            title,
            rows,
            format!(
                "Anyone holding this signature can submit it to Permit2 until the signature's deadline. Permit2 then \
                 lets {spender} transfer up to {} of token {} from the signer, through Permit2, until the allowance \
                 expires; each transfer reduces it{}.",
                how_much(&a),
                addr(&d["token"]),
                if a == max_of(160) { ", except that an unlimited one is never reduced" } else { "" }
            ),
            if canonical {
                "the verifying contract is Permit2, as published (AllowanceTransfer)"
            } else {
                "the verifying contract behaves as Permit2 does, which is not the case here (see the risks)"
            },
        );
        if unlimited(&a) {
            s.signed_risk("Unlimited Permit2 allowance", format!("{spender} could transfer all of token {} the signer holds, until the allowance expires.", addr(&d["token"])));
            s.note_last("Unlimited Permit2 allowance");
        }
        if never(&uint(&d["expiration"])) {
            s.signed_risk(
                "The allowance never expires",
                format!(
                    "The allowance for token {} lasts until {}.",
                    addr(&d["token"]),
                    time(&uint(&d["expiration"]), 48)
                ),
            );
            s.note_last("The allowance never expires");
        }
    }
    chain_bound(domain, s);
    s.unknown(
        "Whether Permit2 may move these tokens",
        "Permit2 can transfer a token only if the signer has approved Permit2 on that token (an ERC-20 allowance); \
         that is not read here.",
    );
    s.unknown(
        "Whether the nonces are current",
        "Each signed nonce must equal Permit2's current nonce for this owner, token and spender; not read here.",
    );
    s.unknown(
        "Which tokens these are",
        "Names, symbols and decimals are not read here; amounts are in raw units.",
    );
    s.unknown(
        "Who the spender is",
        "Whether the spender is a known contract, or someone's account, is not checked here.",
    );
}

fn permit2_transfer(m: &Msg, domain: &Value, format: Format, typed: &Value, s: &mut Out) {
    let canonical = expect_contract(domain, &[(PERMIT2, "Permit2")], "Permit2", s);
    let spender = m.addr("spender");
    let deadline = m.uint("deadline");
    let permitted: Vec<Value> = match &m.message["permitted"] {
        Value::Array(items) => items.clone(),
        single => vec![single.clone()],
    };
    for (i, p) in permitted.iter().enumerate() {
        let a = uint(&p["amount"]);
        let title = if permitted.len() > 1 {
            format!("One-time transfer {}", i + 1)
        } else {
            "One-time transfer".into()
        };
        let token = addr(&p["token"]);
        let (in_token, scaled) = s.units_amount(&token, &a, 256);
        if a != BigUint::default() {
            s.gist.push(
                GistItem::new(
                    GistKind::AllowOnce,
                    in_units(Basis::Inference, scaled),
                    GistSection::SignatureGrants,
                    &title,
                )
                .asset(gist::token_at(&token))
                .amount(in_token.at_most())
                .party(gist::party_at(&spender, GistRole::Spender))
                .usable_until(gist_time(&deadline, 256)),
            );
        }
        let mut rows = vec![
            row("Spender (the only caller allowed)", &spender),
            row("Token", &token),
            row("Up to", amount(&a, 256)),
        ];
        rows.extend(s.units_row("Up to", &token, &a, 256));
        rows.push(row("Signature usable until", time(&deadline, 256)));
        rows.push(row("Nonce", m.uint("nonce").to_string()));
        s.grant(
            title,
            rows,
            format!(
                "Only {spender} can use this signature, once, until the deadline, to transfer up to {} of token {} \
                 from the signer to an address it chooses: the recipient is not part of what is signed.",
                how_much(&a),
                addr(&p["token"])
            ),
            if canonical {
                "the verifying contract is Permit2, as published (SignatureTransfer)"
            } else {
                "the verifying contract behaves as Permit2 does, which is not the case here (see the risks)"
            },
        );
        if unlimited(&a) {
            s.signed_risk(
                "Unlimited transfer amount",
                format!(
                    "The spender could take all of token {} the signer holds.",
                    addr(&p["token"])
                ),
            );
            s.note_last("Unlimited transfer amount");
        }
    }
    s.risk(
        "The recipient is not signed",
        format!("The spender ({spender}) decides where the tokens go when it uses the signature."),
        Basis::Inference,
    );
    if format == Format::Permit2Witness {
        let witness_type = typed["types"][typed["primaryType"].as_str().unwrap_or_default()]
            .as_array()
            .and_then(|f| f.iter().find(|f| f["name"] == "witness"))
            .and_then(|f| f["type"].as_str())
            .unwrap_or("?")
            .to_owned();
        s.fact(
            "Also signed (witness)",
            format!("a {witness_type}, shown in the message above"),
            signed(),
        );
        s.unknown(
            "What the witness means",
            format!(
                "The witness ({witness_type}) is signed along with the transfer; what it commits to (an order, \
                 its outputs, its recipients) is decided by the spender's code and is not interpreted here."
            ),
        );
    }
    chain_bound(domain, s);
    s.unknown(
        "Whether Permit2 may move these tokens",
        "Permit2 can transfer a token only if the signer has approved Permit2 on that token; not read here.",
    );
    s.unknown(
        "Whether the nonce is unused",
        "Permit2's nonces are single use, in any order; whether this one is used is not read here.",
    );
    s.unknown(
        "Which tokens these are",
        "Names, symbols and decimals are not read here; amounts are in raw units.",
    );
}

/// One output of a UniswapX order: what its recipient is paid, at least.
struct UxOutput {
    token: String,
    start: BigUint,
    min: BigUint,
    recipient: String,
}

/// A UniswapX order's terms, read from the witness, in the reactor's terms:
/// the most it takes from the swapper, the least each output pays.
struct UxOrder {
    reactor: String,
    swapper: String,
    nonce: BigUint,
    deadline: BigUint,
    validation: String,
    input_token: String,
    input_start: BigUint,
    /// ExclusiveDutch and V2: the input's end amount; V3: its maxAmount.
    /// The amount the reactor asks Permit2 for.
    input_max: BigUint,
    outputs: Vec<UxOutput>,
    /// Why the reactor, as published, rejects the order as signed.
    rejected: Vec<String>,
}

/// A UniswapX order's outputs to others than `signer`: (token, the least
/// paid in raw units, recipient, its share of all outputs of that token in
/// parts per million, rounded).
pub(super) fn ux_others(json: &str, signer: &str) -> Vec<(String, BigUint, String, Option<u32>)> {
    let Ok(v) = serde_json::from_str::<Value>(json) else {
        return Vec::new();
    };
    let w = &v["message"]["witness"];
    let ux = if w.get("baseInput").is_some() {
        Ux::V3
    } else if w.get("baseOutputs").is_some() {
        Ux::V2
    } else if w.get("outputs").is_some() {
        Ux::Exclusive
    } else {
        return Vec::new();
    };
    let o = ux_order(ux, w);
    o.outputs
        .iter()
        .filter(|x| !x.recipient.eq_ignore_ascii_case(signer))
        .map(|x| {
            let total: BigUint = o
                .outputs
                .iter()
                .filter(|y| y.token.eq_ignore_ascii_case(&x.token))
                .map(|y| y.min.clone())
                .sum();
            let bps = (total > BigUint::default())
                .then(|| {
                    u32::try_from(&((x.min.clone() * 1_000_000u32 + &total / 2u32) / &total)).ok()
                })
                .flatten();
            (x.token.clone(), x.min.clone(), x.recipient.clone(), bps)
        })
        .collect()
}

fn ux_order(ux: Ux, w: &Value) -> UxOrder {
    let info = &w["info"];
    let outputs = |key: &str, min: &str| -> Vec<UxOutput> {
        w[key]
            .as_array()
            .map(|items| {
                items
                    .iter()
                    .map(|o| UxOutput {
                        token: addr(&o["token"]),
                        start: uint(&o["startAmount"]),
                        min: uint(&o[min]),
                        recipient: addr(&o["recipient"]),
                    })
                    .collect()
            })
            .unwrap_or_default()
    };
    let (input_token, input_start, input_max, outputs) = match ux {
        Ux::Exclusive => (
            addr(&w["inputToken"]),
            uint(&w["inputStartAmount"]),
            uint(&w["inputEndAmount"]),
            outputs("outputs", "endAmount"),
        ),
        Ux::V2 => (
            addr(&w["baseInputToken"]),
            uint(&w["baseInputStartAmount"]),
            uint(&w["baseInputEndAmount"]),
            outputs("baseOutputs", "endAmount"),
        ),
        Ux::V3 => (
            addr(&w["baseInput"]["token"]),
            uint(&w["baseInput"]["startAmount"]),
            uint(&w["baseInput"]["maxAmount"]),
            outputs("baseOutputs", "minAmount"),
        ),
    };
    let mut rejected = Vec::new();
    // The ExclusiveDutchOrderReactor deployed on mainnet is UniswapX 1.1.0
    // (its code holds 1.1.0's OrderEndTimeBeforeStartTime error): its
    // _validateOrder and DutchDecayLib at that tag, not `main`'s, which
    // differ (1.1.0 rejects an end before the start whatever decays, and
    // accepts an end equal to the start). The signed amounts and times,
    // checked before any fill. (V2's and V3's are the cosigner's, chosen at
    // fill time, so not checked here.)
    if ux == Ux::Exclusive {
        let (start, end) = (uint(&w["decayStartTime"]), uint(&w["decayEndTime"]));
        let input_decays = input_start != input_max;
        let output_decays = outputs.iter().any(|o| o.start != o.min);
        if input_start > input_max {
            rejected.push(
                "its input's start amount is above its end amount (IncorrectAmounts)".to_owned(),
            );
        }
        if outputs.iter().any(|o| o.start < o.min) {
            rejected.push(
                "an output's start amount is below its end amount (IncorrectAmounts)".to_owned(),
            );
        }
        if input_decays && output_decays {
            rejected.push("both its input and an output decay (InputAndOutputDecay)".to_owned());
        }
        if end < start {
            rejected
                .push("its decay ends before it starts (OrderEndTimeBeforeStartTime)".to_owned());
        }
        if uint(&info["deadline"]) < end {
            rejected
                .push("its deadline is before its decay ends (DeadlineBeforeEndTime)".to_owned());
        }
    }
    if ux == Ux::V3 {
        let curves = std::iter::once(&w["baseInput"]["curve"]).chain(
            w["baseOutputs"]
                .as_array()
                .into_iter()
                .flatten()
                .map(|o| &o["curve"]),
        );
        if curves.into_iter().any(|c| {
            c["relativeAmounts"]
                .as_array()
                .is_some_and(|a| a.len() > 16)
        }) {
            rejected.push("a decay curve has more than 16 points (InvalidDecayCurve)".to_owned());
        }
    }
    UxOrder {
        reactor: addr(&info["reactor"]),
        swapper: addr(&info["swapper"]),
        nonce: uint(&info["nonce"]),
        deadline: uint(&info["deadline"]),
        validation: addr(&info["additionalValidationContract"]),
        input_token,
        input_start,
        input_max,
        outputs,
        rejected,
    }
}

/// A UniswapX order signed through Permit2. Permit2 does not enforce the
/// witness: what the order promises holds only if the spender is the
/// reactor that fills it, so with any other spender the signature is read
/// as the plain transfer it is.
fn uniswapx(m: &Msg, domain: &Value, ux: Ux, typed: &Value, s: &mut Out) {
    let spender = m.addr("spender");
    let chain = domain.get("chainId").and_then(value::chain_id);
    let listed = chain.and_then(|c| {
        UX_REACTORS
            .iter()
            .find(|(u, id, a)| *u == ux && *id == c && *a == spender)
    });
    let Some(&(_, chain_id, _)) = listed else {
        permit2_transfer(m, domain, Format::Permit2Witness, typed, s);
        s.risk(
            "UniswapX's order format, but not a reactor elume lists",
            format!(
                "The witness reads as a UniswapX {order}, but the spender, {spender}, is not in elume's list of \
                 UniswapX's {reactor} deployments for {on} (from UniswapX's published deployments; chains whose IDs \
                 elume does not hold with certainty are left out, so it may still be one elume does not list). \
                 Permit2 does not enforce the witness: unless the spender is that reactor, only its code decides \
                 what it does with this signature, so what the order says it pays binds nothing, and it can \
                 transfer up to the amount above, to an address it chooses.",
                order = ux.order(),
                reactor = ux.reactor(),
                on = chain.map_or_else(|| "a chain the domain names".to_owned(), |c| format!("chain {c}")),
            ),
            Basis::verified("the request's spender and chain, compared here with elume's list"),
        );
        return;
    };
    let canonical = expect_contract(domain, &[(PERMIT2, "Permit2")], "Permit2", s);
    let o = ux_order(ux, &m.message["witness"]);
    let zero = format!("0x{}", "0".repeat(40));
    let reactor = format!("{spender} (UniswapX's {})", ux.reactor());
    // What the reactor asks Permit2 for (Permit2Lib.toPermit): the
    // signature verifies only if the signed transfer is exactly that.
    let mut rejected = o.rejected.clone();
    if o.reactor != spender {
        rejected.push(format!(
            "the order names {} as its reactor, not the spender (InvalidReactor)",
            o.reactor
        ));
    }
    if m.addr("permitted.token") != o.input_token {
        rejected.push(format!(
            "the signed transfer is of token {}, not the order's input {}",
            m.addr("permitted.token"),
            o.input_token
        ));
    }
    if m.uint("permitted.amount") != o.input_max {
        rejected.push(format!(
            "the signed transfer is up to {}, not the order's largest input {}",
            m.uint("permitted.amount"),
            o.input_max
        ));
    }
    if m.uint("nonce") != o.nonce {
        rejected.push("the signed nonce is not the order's".to_owned());
    }
    if m.uint("deadline") != o.deadline {
        rejected.push("the signed deadline is not the order's".to_owned());
    }
    let rests_on = format!(
        "the spender is UniswapX's {} as published, at the address UniswapX lists for chain {chain_id} (elume's \
         list; that the code there is this reactor is not checked here){}",
        ux.reactor(),
        if canonical {
            ""
        } else {
            ", and the verifying contract behaves as Permit2 does, which is not the case here (see the risks)"
        }
    );
    let to = |r: &str| {
        if m.is_signer(r) {
            format!("{r} (the signer)")
        } else {
            r.to_owned()
        }
    };
    let mut rows = vec![
        row("Reactor (the only caller allowed)", &reactor),
        row("Swapper (whose tokens are taken)", to(&o.swapper)),
        row(
            "Gives at most",
            format!("{} of token {}", amount(&o.input_max, 256), o.input_token),
        ),
    ];
    rows.extend(s.units_row("Gives at most", &o.input_token, &o.input_max, 256));
    if o.input_start != o.input_max {
        rows.push(row(
            "Gives at first",
            format!(
                "{}, {}",
                o.input_start,
                match ux {
                    Ux::V3 => "then moving along its decay curve and with the base fee, never above the most",
                    _ => "rising to the most as the auction runs",
                }
            ),
        ));
    }
    for (i, out) in o.outputs.iter().enumerate() {
        let label = if o.outputs.len() > 1 {
            format!("Output {}", i + 1)
        } else {
            "Output".into()
        };
        let units = s.units_row(&label, &out.token, &out.min, 256);
        rows.push(row(
            label,
            format!(
                "at least {} of token {} to {}{}",
                amount(&out.min, 256),
                out.token,
                to(&out.recipient),
                if out.start == out.min {
                    String::new()
                } else {
                    format!(" (starting at {})", out.start)
                }
            ),
        ));
        rows.extend(units);
    }
    if o.outputs.is_empty() {
        rows.push(row("Outputs", "none"));
    }
    rows.push(row("Order deadline", time(&o.deadline, 256)));
    rows.push(row("Nonce", o.nonce.to_string()));
    let w = &m.message["witness"];
    match ux {
        Ux::Exclusive => {
            let (start, end) = (uint(&w["decayStartTime"]), uint(&w["decayEndTime"]));
            rows.push(row(
                "Auction",
                format!("from {} to {}", time(&start, 256), time(&end, 256)),
            ));
            let filler = addr(&w["exclusiveFiller"]);
            let bps = uint(&w["exclusivityOverrideBps"]);
            rows.push(row(
                "Exclusive filler",
                if filler == zero {
                    "none".to_owned()
                } else if bps == BigUint::default() {
                    format!("{filler}, alone, until {}", time(&start, 256))
                } else {
                    format!(
                        "{filler} until {}; others may fill before then only paying every output {bps} basis points \
                         more",
                        time(&start, 256)
                    )
                },
            ));
        }
        Ux::V2 | Ux::V3 => {
            rows.push(row(
                "Cosigner",
                format!(
                    "{}: when the order is filled, it sets when the auction runs and who may fill first, and may \
                     improve the amounts; none of that is signed here",
                    m.addr("witness.cosigner")
                ),
            ));
        }
    }
    if ux == Ux::V3 {
        let adjusts = std::iter::once(&w["baseInput"])
            .chain(w["baseOutputs"].as_array().into_iter().flatten())
            .any(|x| uint(&x["adjustmentPerGweiBaseFee"]) != BigUint::default());
        if adjusts {
            rows.push(row(
                "Gas adjustment",
                format!(
                    "amounts move with the base fee, from {} wei, within the bounds above",
                    m.uint("witness.startingBaseFee")
                ),
            ));
        }
    }
    if o.validation != zero {
        rows.push(row(
            "Validation contract",
            format!(
                "{}, asked before each fill: it can refuse one, not move tokens",
                o.validation
            ),
        ));
    }
    let pays = o
        .outputs
        .iter()
        .map(|x| {
            format!(
                "at least {} of token {} to {}",
                how_much(&x.min),
                x.token,
                to(&x.recipient)
            )
        })
        .collect::<Vec<_>>();
    let meaning = if !rejected.is_empty() {
        format!(
            "The reactor rejects this order as signed: {}. It cannot use this signature, so nothing is transferred \
             with it.",
            rejected.join("; ")
        )
    } else {
        format!(
            "Until the order's deadline, a filler can have the reactor fill it, once: the reactor takes up to {} of \
             token {} from {} through Permit2 and gives it to the filler, who must, in the same transaction, pay {}; \
             if any output falls short, the whole fill reverts. Within these bounds the amounts depend on when it is \
             filled{}.",
            how_much(&o.input_max),
            o.input_token,
            to(&o.swapper),
            if pays.is_empty() {
                "nothing (the order has no outputs)".to_owned()
            } else {
                pays.join(", and ")
            },
            if ux == Ux::Exclusive {
                ""
            } else {
                " and on the cosigner"
            }
        )
    };
    // An order the reactor rejects: what the signature literally is, the
    // signed Permit2 transfer, stated with the order.
    let (signed_token, signed_amount) = (m.addr("permitted.token"), m.uint("permitted.amount"));
    if !rejected.is_empty() {
        rows.push(row(
            "Signed transfer",
            format!(
                "up to {} of token {signed_token}",
                amount(&signed_amount, 256)
            ),
        ));
        rows.extend(s.units_row("Signed transfer", &signed_token, &signed_amount, 256));
    }
    s.grant("UniswapX order", rows, meaning.clone(), &rests_on);
    if !rejected.is_empty() {
        let (moved, scaled) = s.units_amount(&signed_token, &signed_amount, 256);
        s.gist.push(
            GistItem::new(
                GistKind::AllowOnce,
                in_units(Basis::Inference, scaled),
                GistSection::SignatureGrants,
                "UniswapX order",
            )
            .asset(gist::token_at(&signed_token))
            .amount(moved.at_most())
            .party(gist::party_at(&spender, GistRole::Spender))
            .usable_until(gist_time(&m.uint("deadline"), 256))
            .account(whose_account(&o.swapper, m)),
        );
        s.risk(
            "The reactor cannot fill this order as signed",
            format!(
                "{}. What the order shows is not what can execute: the reactor builds the transfer from the order and \
                 checks it, so this signature cannot be used for it.",
                capitalize(&rejected.join("; "))
            ),
            Basis::Inference,
        );
        // Not an order that can execute: no item says it is one.
        s.gist_gaps.extend(s.risks.last().cloned());
    } else {
        // What the signer is paid at least: its one output, or the order's
        // one output to someone else; several are not reduced to one leg.
        let mut scaled = false;
        let mut leg = |x: &UxOutput| {
            let (a, in_token) = s.units_amount(&x.token, &x.min, 256);
            scaled |= in_token;
            GistLeg {
                asset: Some(gist::token_at(&x.token)),
                amount: Some(a.at_least()),
                party: if m.is_signer(&x.recipient) {
                    None
                } else {
                    gist::party_at(&x.recipient, GistRole::Recipient)
                },
            }
        };
        let to_signer: Vec<&UxOutput> = o
            .outputs
            .iter()
            .filter(|x| m.is_signer(&x.recipient))
            .collect();
        let counter = match (to_signer.as_slice(), o.outputs.as_slice()) {
            ([one], _) => Some(leg(one)),
            ([], [one]) => Some(leg(one)),
            _ => None,
        };
        let (given, given_scaled) = s.units_amount(&o.input_token, &o.input_max, 256);
        if counter.is_none() && !o.outputs.is_empty() {
            s.gist_gaps.push(Finding {
                title: "What the order pays, address by address".into(),
                detail: meaning,
                basis: Basis::Inference,
                typed: None,
            });
        }
        s.gist.push(
            GistItem::new(
                GistKind::Order,
                in_units(Basis::Inference, scaled || given_scaled),
                GistSection::SignatureGrants,
                "UniswapX order",
            )
            .asset(gist::token_at(&o.input_token))
            .amount(given.at_most())
            .party(gist::party_at(&spender, GistRole::Spender))
            .until(gist_time(&o.deadline, 256))
            .counter(counter)
            .account(whose_account(&o.swapper, m)),
        );
    }
    if !m.is_signer(&o.swapper) {
        s.signed_risk(
            "The order spends another address's tokens",
            format!(
                "The swapper is {}, not the signer: the tokens would come from {0}, which must accept this \
                 signature as its own (ERC-1271), or the fill fails.",
                o.swapper
            ),
        );
    }
    if unlimited(&o.input_max) {
        s.signed_risk(
            "Unlimited input amount",
            format!(
                "The reactor could take all of token {} the swapper holds.",
                o.input_token
            ),
        );
    }
    let mine: Vec<&UxOutput> = o
        .outputs
        .iter()
        .filter(|x| m.is_signer(&x.recipient))
        .collect();
    let others: Vec<&UxOutput> = o
        .outputs
        .iter()
        .filter(|x| !m.is_signer(&x.recipient))
        .collect();
    if o.outputs.is_empty() {
        s.signed_risk(
            "Nothing in return",
            format!(
                "The order has no outputs: a filler can take up to {} of token {} and pay nothing.",
                how_much(&o.input_max),
                o.input_token
            ),
        );
    } else if mine.is_empty() {
        s.signed_risk(
            "Proceeds go to another address",
            format!(
                "Every output pays another address, none the signer: {}.",
                others
                    .iter()
                    .map(|x| format!(
                        "at least {} of token {} to {}",
                        how_much(&x.min),
                        x.token,
                        x.recipient
                    ))
                    .collect::<Vec<_>>()
                    .join("; ")
            ),
        );
    } else {
        if mine.iter().all(|x| x.min == BigUint::default()) {
            s.signed_risk(
                "Nothing guaranteed in return",
                "Every output to the signer has a minimum of 0: a fill can pay the signer nothing.",
            );
        }
        if !others.is_empty() {
            s.signed_risk(
                "Part of the proceeds go to another address",
                format!(
                    "Besides what the signer is paid, {}.",
                    others
                        .iter()
                        .map(|x| {
                            let own: BigUint = mine
                                .iter()
                                .filter(|y| y.token == x.token)
                                .map(|y| &y.min)
                                .sum();
                            format!(
                                "at least {} of token {} goes to {}{}",
                                how_much(&x.min),
                                x.token,
                                x.recipient,
                                if mine.iter().any(|y| y.token == x.token) {
                                    format!(" (the signer, at least {own} of it)")
                                } else {
                                    String::new()
                                }
                            )
                        })
                        .collect::<Vec<_>>()
                        .join("; ")
                ),
            );
        }
    }
    chain_bound(domain, s);
    if o.validation != zero {
        s.unknown(
            "What the validation contract checks",
            format!(
                "The reactor asks {} before each fill; it can refuse fills (who may fill, when), which is not read \
                 here.",
                o.validation
            ),
        );
    }
    s.unknown(
        "Whether Permit2 may move these tokens",
        "Permit2 can transfer a token only if the swapper has approved Permit2 on that token; not read here.",
    );
    s.unknown(
        "Whether the nonce is unused",
        "Permit2's nonces are single use, in any order; whether this one is used is not read here.",
    );
    s.unknown(
        "Which tokens these are",
        "Names, symbols and decimals are not read here; amounts are in raw units.",
    );
}

/// Token functions whose selectors read as harmless calls (selectors computed).
const TOKEN_CALLS: [&str; 6] = [
    "transfer(address,uint256)",
    "transferFrom(address,address,uint256)",
    "approve(address,uint256)",
    "setApprovalForAll(address,bool)",
    "safeTransferFrom(address,address,uint256)",
    "safeTransferFrom(address,address,uint256,uint256,bytes)",
];

/// Safe's own owner-and-module functions, by signature (selectors computed).
const SAFE_SELF_CALLS: [&str; 9] = [
    "addOwnerWithThreshold(address,uint256)",
    "removeOwner(address,address,uint256)",
    "swapOwner(address,address,address)",
    "changeThreshold(uint256)",
    "enableModule(address)",
    "disableModule(address,address)",
    "setGuard(address)",
    "setFallbackHandler(address)",
    // Safe 1.5.0 (from its published source; not checked on chain).
    "setModuleGuard(address)",
];

fn safe_tx(m: &Msg, domain: &Value, s: &mut Out) {
    let safe_row = contract_row(domain, "Safe", "the Safe whose owners sign", s);
    let safe = addr(&domain["verifyingContract"]);
    let to = m.addr("to");
    let raw = m.message["data"]
        .as_str()
        .and_then(value::decode_hex)
        .unwrap_or_default();
    let data = value::hex(&raw);
    let operation = m.uint("operation");
    let delegate = operation == BigUint::from(1u8);
    let gas_price = m.uint("gasPrice");
    let refund_receiver = m.addr("refundReceiver");
    let gas_token = m.addr("gasToken");
    let bytes = raw.len();
    let selector = (bytes >= 4).then(|| data[..10].to_owned());
    let zero = format!("0x{}", "0".repeat(40));
    let (safe_tx_gas, base_gas) = (m.uint("safeTxGas"), m.uint("baseGas"));
    let mut rows = vec![
        safe_row,
        row("To", &to),
        row("Value (wei)", m.uint("value").to_string()),
        row(
            "Data",
            match &selector {
                Some(sel) => format!("{bytes} bytes, function selector {sel}"),
                None if bytes == 0 => "none".into(),
                None => format!("{bytes} bytes (shorter than a selector)"),
            },
        ),
        row(
            "Operation",
            match u8::try_from(&operation) {
                Ok(0) => "CALL".to_owned(),
                Ok(1) => "DELEGATECALL".to_owned(),
                _ => format!("{operation}: not a valid operation (0 is CALL, 1 is DELEGATECALL)"),
            },
        ),
        row("Nonce", m.uint("nonce").to_string()),
        row("Safe tx gas", safe_tx_gas.to_string()),
        row("Base gas", base_gas.to_string()),
        row("Gas price", gas_price.to_string()),
    ];
    // Safe's handlePayment: (gas used + baseGas) × gasPrice, in ETH capped
    // by the executor's gas price, in a token not capped.
    let at_least = &base_gas * &gas_price;
    let refund = if gas_token == zero {
        format!(
            "at least baseGas × gas price = {at_least} wei (if the executor pays that gas price; it is capped by \
             theirs), plus the gas the execution uses × gas price, in ETH"
        )
    } else {
        format!(
            "at least baseGas × gas price = {at_least} raw units of token {gas_token}, plus the gas the execution \
             uses × gas price (not capped by the executor's gas price)"
        )
    };
    let receiver = if refund_receiver == zero {
        "whoever executes it".to_owned()
    } else {
        refund_receiver.clone()
    };
    if gas_price > BigUint::default() {
        rows.push(row(
            "Gas refund",
            format!("paid by the Safe to {receiver}: {refund}"),
        ));
    }
    let safe_basis = rows[0].basis.clone();
    let value_wei = m.uint("value");
    // The same value in the coin's own unit (18 decimals on every chain),
    // as a transaction's "Value" fact states it.
    let chain = domain.get("chainId").and_then(value::chain_id);
    let coins = value::with_decimals(&num_bigint::BigInt::from(value_wei.clone()), 18);
    if value_wei > BigUint::default() {
        let at = rows
            .iter()
            .position(|r| r.label == "Value (wei)")
            .map_or(rows.len(), |i| i + 1);
        rows.insert(
            at,
            row(
                "Value",
                format!("{coins} {}", super::report::native_coin(chain)),
            ),
        );
    }
    let mut item = GistItem::new(
        GistKind::Execute,
        gist::weakest(safe_basis, &Basis::Inference),
        GistSection::SignatureGrants,
        "Safe transaction approval",
    )
    .party(gist::party_at(&to, GistRole::Target))
    // The Safe, where the request names it (an export may not).
    .account(value::address(&safe).map(|a| value::checksum(&a)));
    if value_wei > BigUint::default() {
        item = item
            .asset(gist::native((chain == Some(1)).then_some("ETH")))
            .amount(gist::amount(coins));
    }
    item.operation = Some(if delegate {
        gist::GistOperation::DelegateCall
    } else {
        gist::GistOperation::Call
    });
    item.account_kind = Some(gist::AccountKind::Safe);
    s.gist.push(item);
    // A MultiSend batch, DELEGATECALLed: each call it holds, as decoded.
    let mut nested_delegate: Vec<String> = Vec::new();
    if delegate && let Some(calls) = multisend_calls(&raw) {
        let coin = super::report::native_coin(chain);
        let safe_at = value::address(&safe);
        for (k, c) in calls.iter().enumerate() {
            rows.push(batch_row(k, c, safe_at, coin));
            // A DELEGATECALL inside the batch to code elume's tables do not
            // list as a library: that code runs as the Safe.
            if c.0 == 1 && super::identity::known(chain, &c.1).is_none() {
                nested_delegate.push(value::hex(&c.1));
            }
        }
    }
    s.grant(
        "Safe transaction approval",
        rows,
        format!(
            "This signature is one owner's approval of this exact transaction (this nonce). Once enough owners have \
             approved it (the Safe's threshold), anyone can execute it, and the Safe {} {to}{}{}.",
            if delegate { "delegatecalls" } else { "calls" },
            if bytes > 0 { " with the data above" } else { "" },
            if gas_price > BigUint::default() {
                format!(", then pays {receiver} a gas refund: {refund}")
            } else {
                String::new()
            }
        ),
        "the Safe at the verifying address is a Safe 1.1.1 or later, as published",
    );
    if !nested_delegate.is_empty() {
        s.signed_risk(
            "A call in the batch is a DELEGATECALL",
            format!(
                "The batch DELEGATECALLs {}: that code runs as the Safe itself, with full control of its storage and \
                 assets; it is not a library elume's tables list.",
                nested_delegate.join(", ")
            ),
        );
        if let Some(f) = s.risks.last_mut() {
            f.typed = Some(super::StatementDetail::DelegatecallTargets {
                targets: nested_delegate
                    .iter()
                    .filter_map(|t| value::address(t).map(|a| value::checksum(&a)))
                    .collect(),
            });
        }
        s.gist_gaps.extend(s.risks.last().cloned());
    }
    if delegate {
        s.signed_risk(
            "DELEGATECALL",
            format!("The code at {to} would run as the Safe itself, with full control of its storage and assets."),
        );
        // The Safe does not call the target: its code runs as the Safe.
        s.gist_gaps.extend(s.risks.last().cloned());
        // A token call's selector on a DELEGATECALL: what reads as a transfer
        // or an approval runs the target's own code as the Safe (Bybit's
        // stolen signatures, February 2025, had this shape).
        if let Some(sel) = &selector
            && let Some(name) = TOKEN_CALLS
                .iter()
                .find(|sig| value::hex(&keccak(sig.as_bytes())[..4]) == *sel)
        {
            s.signed_risk(
                "A DELEGATECALL that reads as a token call",
                format!(
                    "The data is {name}, which reads as an ordinary token call, but with DELEGATECALL it is {to}'s \
                     own code that runs, as the Safe: whatever that code does with the name {name}, it can rewrite \
                     the Safe's storage (its owners, its implementation) or move its assets."
                ),
            );
        }
    }
    if to == safe
        && let Some(sel) = &selector
        && let Some(name) = SAFE_SELF_CALLS
            .iter()
            .find(|sig| value::hex(&keccak(sig.as_bytes())[..4]) == *sel)
    {
        s.signed_risk(
            "Changes the Safe itself",
            format!("The transaction calls the Safe's own {name}: it changes who controls the Safe or what can act for it."),
        );
    }
    // What the Safe's own call grants (an approval, an ownership change…).
    if !delegate && let Some(target) = value::address(&to) {
        // The Safe as sender, or none named (an export without `safe`).
        let scan =
            super::permissions::scan(target, &raw, Some(value::address(&safe).unwrap_or([0; 20])));
        s.risks.extend(scan.risks);
        s.effects.extend(scan.effects);
    }
    if gas_price > BigUint::default() {
        s.signed_risk(
            "The Safe pays a gas refund",
            format!(
                "Executing it pays {receiver} from the Safe's funds, {refund}; it is paid even if the call fails{}.",
                if refund_receiver != zero && !m.is_signer(&refund_receiver) {
                    ". The receiver is named in the transaction, so the payment goes there whoever executes it"
                } else {
                    ""
                }
            ),
        );
    }
    chain_bound(domain, s);
    s.unknown(
        "Who owns the Safe",
        "Whether the signer is an owner, and the Safe's threshold, are not read here.",
    );
    s.unknown(
        "Whether the nonce is current",
        "The Safe's current nonce is not read here; a future nonce stays usable later.",
    );
    if delegate {
        s.unknown(
            "What the delegatecall does beyond one run",
            "Code run by DELEGATECALL acts as the Safe itself. The simulation runs it once, on one block's \
             state; what that code does in other states, or later through what it changed, is not known.",
        );
    }
}

/// A SafeTx's call, as the Safe would make it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct SafeCall {
    pub chain_id: Option<u64>,
    pub safe: [u8; 20],
    pub to: [u8; 20],
    pub value: BigUint,
    pub data: Vec<u8>,
    pub delegate: bool,
    /// safeTxGas and gasPrice are 0: a failing call reverts the whole
    /// execution (Safe's GS013), and the nonce stays unused.
    pub reverts_whole: bool,
    /// A gas price is set: the Safe also pays a gas refund.
    pub refund: bool,
    /// The remaining fields, as signed, for executing it through the Safe.
    pub safe_tx_gas: BigUint,
    pub base_gas: BigUint,
    pub gas_price: BigUint,
    pub gas_token: [u8; 20],
    pub refund_receiver: [u8; 20],
    pub nonce: BigUint,
    /// The signing digest: the SafeTx hash the Safe checks approvals against.
    pub digest: [u8; 32],
}

/// The call a recognized SafeTx makes, when its digest can be computed.
pub(crate) fn safe_call(json: &str) -> Option<SafeCall> {
    let typed: Value = serde_json::from_str(json).ok()?;
    let hashes = eip712::hash(&typed).ok()?;
    if hashes.primary_type.as_deref().and_then(Format::of) != Some(Format::SafeTx) {
        return None;
    }
    let (domain, m) = (&typed["domain"], &typed["message"]);
    let operation = uint(&m["operation"]);
    if operation > BigUint::from(1u8) {
        return None;
    }
    Some(SafeCall {
        chain_id: domain.get("chainId").and_then(value::chain_id),
        safe: address_of(&domain["verifyingContract"])?,
        to: address_of(&m["to"])?,
        value: uint(&m["value"]),
        data: m["data"]
            .as_str()
            .and_then(value::decode_hex)
            .unwrap_or_default(),
        delegate: operation == BigUint::from(1u8),
        reverts_whole: uint(&m["safeTxGas"]) == BigUint::default()
            && uint(&m["gasPrice"]) == BigUint::default(),
        refund: uint(&m["gasPrice"]) > BigUint::default(),
        safe_tx_gas: uint(&m["safeTxGas"]),
        base_gas: uint(&m["baseGas"]),
        gas_price: uint(&m["gasPrice"]),
        gas_token: address_of(&m["gasToken"])?,
        refund_receiver: address_of(&m["refundReceiver"])?,
        nonce: uint(&m["nonce"]),
        digest: hashes.digest,
    })
}

/// [`safe_call`], also for a SafeTx whose domain names no Safe (an export
/// without `safe`): `safe` is then the zero address, which names none.
pub(crate) fn safe_call_any(json: &str) -> Option<SafeCall> {
    let typed: Value = serde_json::from_str(json).ok()?;
    let hashes = eip712::hash(&typed).ok()?;
    if hashes.primary_type.as_deref().and_then(Format::of) != Some(Format::SafeTx) {
        return None;
    }
    let (domain, m) = (&typed["domain"], &typed["message"]);
    let operation = uint(&m["operation"]);
    if operation > BigUint::from(1u8) {
        return None;
    }
    Some(SafeCall {
        chain_id: domain.get("chainId").and_then(value::chain_id),
        safe: address_of(&domain["verifyingContract"]).unwrap_or([0; 20]),
        to: address_of(&m["to"])?,
        value: uint(&m["value"]),
        data: m["data"]
            .as_str()
            .and_then(value::decode_hex)
            .unwrap_or_default(),
        delegate: operation == BigUint::from(1u8),
        reverts_whole: uint(&m["safeTxGas"]) == BigUint::default()
            && uint(&m["gasPrice"]) == BigUint::default(),
        refund: uint(&m["gasPrice"]) > BigUint::default(),
        safe_tx_gas: uint(&m["safeTxGas"]),
        base_gas: uint(&m["baseGas"]),
        gas_price: uint(&m["gasPrice"]),
        gas_token: address_of(&m["gasToken"])?,
        refund_receiver: address_of(&m["refundReceiver"])?,
        nonce: uint(&m["nonce"]),
        digest: hashes.digest,
    })
}

fn seaport_item(item: &Value, consideration: bool) -> String {
    let kind = match u8::try_from(&uint(&item["itemType"])) {
        Ok(0) => "native coin (ETH on Ethereum)",
        Ok(1) => "ERC-20",
        Ok(2) => "ERC-721",
        Ok(3) => "ERC-1155",
        Ok(4) => "ERC-721, any id matching a criteria root",
        Ok(5) => "ERC-1155, any id matching a criteria root",
        _ => "an unknown item type",
    };
    let (start, end) = (uint(&item["startAmount"]), uint(&item["endAmount"]));
    let native = matches!(u8::try_from(&uint(&item["itemType"])), Ok(0));
    let unit = |n: &BigUint| {
        if native {
            format!("{n} wei ({} ETH)", scaled(n, 18))
        } else {
            format!("{n} (raw units)")
        }
    };
    let amount = if start == end {
        unit(&start)
    } else {
        format!(
            "{} at the start, moving to {} at the end",
            unit(&start),
            unit(&end)
        )
    };
    let id = uint(&item["identifierOrCriteria"]);
    let mut out = format!("{kind}, token {}", addr(&item["token"]));
    if matches!(u8::try_from(&uint(&item["itemType"])), Ok(2..=5)) {
        out.push_str(&format!(", id or criteria {id}"));
    }
    out.push_str(&format!(", amount {amount}"));
    if consideration {
        out.push_str(&format!(", to {}", addr(&item["recipient"])));
    }
    out
}

/// A Seaport item as the gist's asset and amount, from the numbers
/// [`seaport_item`] shows: an offered item that changes over time at its
/// most, a paid one at its least.
/// An ERC-20 item that does not change over time: its one amount can be
/// stated in the token's units.
fn seaport_units(item: &Value) -> Option<(String, BigUint)> {
    let fixed = uint(&item["startAmount"]) == uint(&item["endAmount"]);
    (matches!(u8::try_from(&uint(&item["itemType"])), Ok(1)) && fixed)
        .then(|| (addr(&item["token"]), uint(&item["startAmount"])))
}

fn seaport_leg(
    item: &Value,
    mainnet: bool,
    paid: bool,
    s: &Out,
) -> (gist::GistAsset, Option<gist::GistAmount>, bool) {
    if let Some((token, n)) = seaport_units(item) {
        let (a, scaled) = s.units_amount(&token, &n, 256);
        return (gist::token_at(&token), Some(a), scaled);
    }
    let (start, end) = (uint(&item["startAmount"]), uint(&item["endAmount"]));
    let decays = start != end;
    let n = if paid {
        start.clone().min(end.clone())
    } else {
        start.clone().max(end.clone())
    };
    let bound = |a: gist::GistAmount| match (decays, paid) {
        (false, _) => a,
        (true, true) => a.at_least(),
        (true, false) => a.at_most(),
    };
    let token = gist::token_at(&addr(&item["token"]));
    let id = uint(&item["identifierOrCriteria"]);
    match u8::try_from(&uint(&item["itemType"])) {
        Ok(0) => (
            gist::native(mainnet.then_some("ETH")),
            Some(bound(gist::amount(scaled(&n, 18)))),
            false,
        ),
        Ok(2) => (token.id(id), None, false),
        Ok(3) => (
            token.id(id),
            Some(bound(gist::amount(n.to_string()).raw(true))),
            false,
        ),
        _ => (
            token,
            Some(bound(gist::amount(n.to_string()).raw(true))),
            false,
        ),
    }
}

fn seaport(m: &Msg, domain: &Value, s: &mut Out) {
    let canonical = expect_contract(
        domain,
        &[
            (SEAPORT_16, "Seaport 1.6"),
            (SEAPORT_15, "Seaport 1.5"),
            (SEAPORT_14, "Seaport 1.4"),
            (SEAPORT_11, "Seaport 1.1"),
        ],
        "Seaport",
        s,
    );
    let offerer = m.addr("offerer");
    let offer = m.message["offer"].as_array().cloned().unwrap_or_default();
    let consideration = m.message["consideration"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    let order_type = match u8::try_from(&m.uint("orderType")) {
        Ok(0) => "full fills only, anyone can fulfil",
        Ok(1) => "partial fills, anyone can fulfil",
        Ok(2) => {
            "full fills only, restricted: fulfilled by the offerer, or with the zone's approval (a zone can approve anyone)"
        }
        Ok(3) => {
            "partial fills, restricted: fulfilled by the offerer, or with the zone's approval (a zone can approve anyone)"
        }
        Ok(4) => "contract order",
        _ => "unknown",
    };
    let mut rows = vec![
        row("Offerer", &offerer),
        row("Order type", order_type),
        row("Valid from", time(&m.uint("startTime"), 256)),
        row("Valid until", time(&m.uint("endTime"), 256)),
        row("Zone", m.addr("zone")),
        row(
            "Conduit key",
            if uint(&m.message["conduitKey"]) == BigUint::default() {
                "none: Seaport transfers the items itself".to_owned()
            } else {
                format!(
                    "{}: items move through that conduit",
                    m.message["conduitKey"].as_str().unwrap_or("?")
                )
            },
        ),
        row("Counter", m.uint("counter").to_string()),
    ];
    for (i, item) in offer.iter().enumerate() {
        let label = format!("Gives {}", i + 1);
        let units = seaport_units(item).and_then(|(t, n)| s.units_row(&label, &t, &n, 256));
        rows.push(row(label, seaport_item(item, false)));
        rows.extend(units);
    }
    for (i, item) in consideration.iter().enumerate() {
        let label = format!("Must be paid {}", i + 1);
        let units = seaport_units(item).and_then(|(t, n)| s.units_row(&label, &t, &n, 256));
        rows.push(row(label, seaport_item(item, true)));
        rows.extend(units);
    }
    s.grant(
        "Seaport order",
        rows,
        if matches!(u8::try_from(&m.uint("orderType")), Ok(2 | 3)) {
            format!(
                "The offerer, or whoever the zone {} approves, may fulfil the order while it is valid (a restricted \
                 order, as Seaport defines FULL_RESTRICTED and PARTIAL_RESTRICTED) and receives every offered item \
                 from the offerer, provided each consideration item is paid to its recipient in the same fulfilment.",
                m.addr("zone")
            )
        } else {
            "Whoever fulfils the order while it is valid (anyone: the order type does not restrict it) receives every \
             offered item from the offerer, provided each consideration item is paid to its recipient in the same \
             fulfilment."
                .to_owned()
        },
        if canonical { "the verifying contract is Seaport, as published" } else { "the verifying contract behaves as Seaport does, which is not the case here (see the risks)" },
    );
    let mainnet = domain.get("chainId").and_then(value::chain_id) == Some(1);
    let returned: Vec<&Value> = consideration
        .iter()
        .filter(|c| addr(&c["recipient"]) == offerer)
        .collect();
    // What comes back is the whole order's: one leg only for one item given.
    let mut back_scaled = false;
    // One item paid to the offerer: what comes back, for all that is given
    // together where several are (set on the group, if they form one).
    let counter = match returned.as_slice() {
        [one] => {
            let (asset, amount, scaled) = seaport_leg(one, mainnet, true, s);
            back_scaled = scaled;
            Some(GistLeg {
                asset: Some(asset),
                amount,
                party: None,
            })
        }
        _ => None,
    };
    if returned.len() > 1 {
        s.gist_gaps.push(Finding {
            title: "What comes back for each item given".into(),
            detail: format!(
                "The order gives {} item(s) together for {} item(s) paid to the offerer: what comes back is not \
                 split between what is given, so it is listed in the order above, not with each item here.",
                offer.len(),
                returned.len()
            ),
            basis: Basis::inconclusive("not reduced to the summary's items"),
            typed: None,
        });
    }
    for item in &offer {
        let (asset, amount, scaled) = seaport_leg(item, mainnet, false, s);
        let mut it = GistItem::new(
            GistKind::Order,
            in_units(Basis::Inference, scaled || back_scaled),
            GistSection::SignatureGrants,
            "Seaport order",
        )
        .asset(asset)
        .until(gist_time(&m.uint("endTime"), 256))
        .counter(counter.clone())
        .party(gist::party_at(
            &addr(&domain["verifyingContract"]),
            GistRole::Via,
        ))
        .account(whose_account(&offerer, m));
        it.counter_for_all = offer.len() > 1 && counter.is_some();
        if let Some(a) = amount {
            it = it.amount(a);
        }
        s.gist.push(it);
    }
    let to_offerer = consideration
        .iter()
        .any(|c| addr(&c["recipient"]) == offerer);
    if !offer.is_empty() && !to_offerer {
        s.signed_risk(
            "Nothing comes back to the offerer",
            "No consideration item is paid to the offerer: whoever fulfils the order takes the offered items, and \
             any payment goes to others.",
        );
    }
    // What comes back to the offerer: native coin can be weighed; anything
    // else's worth is not known here.
    let back: Vec<&Value> = consideration
        .iter()
        .filter(|c| addr(&c["recipient"]) == offerer)
        .collect();
    let native_back = back
        .iter()
        .filter(|c| matches!(u8::try_from(&uint(&c["itemType"])), Ok(0)))
        .map(|c| uint(&c["startAmount"]).max(uint(&c["endAmount"])))
        .fold(BigUint::default(), |a, b| a + b);
    let only_native = !back.is_empty()
        && back
            .iter()
            .all(|c| matches!(u8::try_from(&uint(&c["itemType"])), Ok(0)));
    if !offer.is_empty() && only_native && native_back < BigUint::from(1_000_000_000_000_000u64) {
        s.signed_risk(
            "Almost nothing comes back to the offerer",
            format!(
                "The offerer receives {native_back} wei ({} ETH) in all for what the order gives.",
                scaled(&native_back, 18)
            ),
        );
    }
    s.unknown(
        "What the items are worth",
        "Prices are not known here: compare what the order gives with what comes back to the offerer.",
    );
    let others: Vec<String> = consideration
        .iter()
        .filter(|c| addr(&c["recipient"]) != offerer)
        .map(|c| addr(&c["recipient"]))
        .collect();
    if !others.is_empty() && to_offerer {
        s.signed_risk(
            "Payments to others",
            format!(
                "{} consideration item(s) go to {} rather than the offerer (fees and royalties look like this; so \
                 does a diversion).",
                others.len(),
                {
                    // Each recipient once, with how many items go to it.
                    let mut distinct: Vec<(String, usize)> = Vec::new();
                    for o in &others {
                        match distinct.iter_mut().find(|(a, _)| a == o) {
                            Some((_, n)) => *n += 1,
                            None => distinct.push((o.clone(), 1)),
                        }
                    }
                    distinct
                        .iter()
                        .map(|(a, n)| if *n == 1 { a.clone() } else { format!("{a} ({n} items)") })
                        .collect::<Vec<_>>()
                        .join(", ")
                }
            ),
        );
    }
    if offer
        .iter()
        .chain(&consideration)
        .any(|i| matches!(u8::try_from(&uint(&i["itemType"])), Ok(4 | 5)))
    {
        s.unknown(
            "Which token ids a criteria item covers",
            "A criteria item matches any id under a Merkle root (or any id, for root 0); which ids is not determined here.",
        );
    }
    if never(&m.uint("endTime")) {
        s.signed_risk(
            "The order never expires",
            format!("Its end time is {}.", time(&m.uint("endTime"), 256)),
        );
    }
    not_signer_owner(&offerer, m, "offerer", s);
    s.unknown(
        "Whether the counter is current",
        "The offerer's counter at Seaport is not read here; raising it cancels the order.",
    );
    s.unknown(
        "Whether the items can move",
        "Seaport (or the conduit) needs the offerer's approval for each offered token; not read here.",
    );
    s.unknown(
        "Which tokens these are",
        "Names, symbols and decimals are not read here; amounts are in raw units.",
    );
}

fn cow(m: &Msg, domain: &Value, s: &mut Out) {
    let canonical = expect_contract(
        domain,
        &[(COW_SETTLEMENT, "CoW Protocol's settlement")],
        "CoW Protocol",
        s,
    );
    let zero = format!("0x{}", "0".repeat(40));
    let receiver = m.addr("receiver");
    let kind = m.message["kind"].as_str().unwrap_or_default().to_owned();
    let (sell, buy, sell_amount, buy_amount, fee) = (
        m.addr("sellToken"),
        m.addr("buyToken"),
        m.uint("sellAmount"),
        m.uint("buyAmount"),
        m.uint("feeAmount"),
    );
    let to = if receiver == zero {
        "the owner"
    } else {
        &receiver
    };
    let meaning = match kind.as_str() {
        "sell" => format!(
            "Solvers can settle this order until it expires: up to {sell_amount} of {sell} (plus up to {fee} \
             fee) is sold for at least {buy_amount} of {buy}, paid to {to}."
        ),
        "buy" => format!(
            "Solvers can settle this order until it expires: exactly {buy_amount} of {buy} is bought, paid to \
             {to}, for at most {sell_amount} of {sell} (plus up to {fee} fee)."
        ),
        _ => format!(
            "The order's kind is \"{kind}\", neither sell nor buy: the settlement contract rejects it."
        ),
    };
    let (sold, sell_scaled) = s.units_amount(&sell, &sell_amount, 256);
    let (buy_leg, buy_scaled) = s.units_amount(&buy, &buy_amount, 256);
    if kind == "sell" || kind == "buy" {
        let counter = GistLeg {
            asset: Some(gist::token_at(&buy)),
            amount: Some(if kind == "sell" {
                buy_leg.at_least()
            } else {
                buy_leg
            }),
            party: if receiver == zero || m.is_signer(&receiver) {
                None
            } else {
                gist::party_at(&receiver, GistRole::Recipient)
            },
        };
        let mut it = GistItem::new(
            GistKind::Order,
            in_units(Basis::Inference, sell_scaled || buy_scaled),
            GistSection::SignatureGrants,
            "CoW Protocol order",
        )
        .asset(gist::token_at(&sell))
        .until(gist_time(&m.uint("validTo"), 32))
        .counter(Some(counter));
        // A fee on top of the sell amount: the sell leg is not one number.
        if fee == BigUint::default() {
            it = it.amount(sold.at_most());
        } else {
            s.gist_gaps.push(Finding {
                title: "How much the order sells, with its fee".into(),
                detail: meaning.clone(),
                basis: Basis::Inference,
                typed: None,
            });
        }
        s.gist.push(it);
    }
    let mut rows = vec![
        row("Kind", &kind),
        row("Sell token", &sell),
        row("Sell amount", amount(&sell_amount, 256)),
    ];
    rows.extend(s.units_row("Sell amount", &sell, &sell_amount, 256));
    rows.push(row("Buy token", &buy));
    rows.push(row("Buy amount", amount(&buy_amount, 256)));
    rows.extend(s.units_row("Buy amount", &buy, &buy_amount, 256));
    s.grant(
        "CoW Protocol order",
        [rows, vec![
            row("Fee amount", fee.to_string()),
            row("Proceeds to", if receiver == zero { "the order's owner (receiver 0)".to_owned() } else { receiver.clone() }),
            row("Valid until", time(&m.uint("validTo"), 32)),
            row("Partially fillable", m.message["partiallyFillable"].as_bool().unwrap_or(false).to_string()),
            row("Sell from / buy into", format!(
                "{} / {}",
                m.message["sellTokenBalance"].as_str().unwrap_or("?"),
                m.message["buyTokenBalance"].as_str().unwrap_or("?")
            )),
            row("App data", m.message["appData"].as_str().unwrap_or("?")),
        ]].concat(),
        meaning,
        if canonical { "the verifying contract is CoW Protocol's settlement contract, as published (GPv2Order)" } else { "the verifying contract behaves as CoW Protocol's does, which is not the case here (see the risks)" },
    );
    if receiver != zero && !m.is_signer(&receiver) {
        s.signed_risk(
            "Proceeds go to another address",
            format!("What the order buys is paid to {receiver}, not to the signer."),
        );
    }
    s.unknown(
        "What the app data says",
        "App data is the hash of a document kept off chain; it can carry hooks run around the settlement and a \
         partner fee. What it says is read only from a document whose hash, computed here, is the signed one (see \
         the app data section).",
    );
    s.unknown(
        "Whether the tokens can move",
        "Settlement needs the owner's approval for the sell token (to CoW Protocol's vault relayer); not read here.",
    );
    s.unknown(
        "Which tokens these are",
        "Names, symbols and decimals are not read here; amounts are in raw units.",
    );
}

fn oneinch(m: &Msg, domain: &Value, s: &mut Out) {
    let canonical = expect_contract(
        domain,
        &[(ONEINCH_ROUTER, "1inch AggregationRouterV6")],
        "1inch",
        s,
    );
    let zero = format!("0x{}", "0".repeat(40));
    let traits = m.uint("makerTraits");
    let bits = |from: u32, width: u32| -> BigUint { (&traits >> from) & max_of(width) };
    let flag = |bit: u32| (&traits >> bit) & BigUint::from(1u8) == BigUint::from(1u8);
    let (maker, receiver) = (m.addr("maker"), m.addr("receiver"));
    let expiration = bits(80, 40);
    let sender = bits(0, 80);
    let flags: Vec<&str> = [
        (255, "no partial fills"),
        (254, "multiple fills allowed"),
        (252, "pre-interaction call"),
        (251, "post-interaction call"),
        (250, "epoch manager check"),
        (249, "has an extension"),
        (248, "uses Permit2"),
        (247, "unwraps WETH"),
    ]
    .into_iter()
    .filter(|(b, _)| flag(*b))
    .map(|(_, n)| n)
    .collect();
    let rests_on = "the verifying contract is 1inch's router and its maker traits are laid out as the protocol's \
                    published MakerTraitsLib says (read from its source, not checked against the deployed code)";
    let (making, taking) = (m.uint("makingAmount"), m.uint("takingAmount"));
    let (maker_asset, taker_asset) = (m.addr("makerAsset"), m.addr("takerAsset"));
    let mut legs = vec![row("Maker", &maker)];
    legs.push(row(
        "Gives",
        format!("{} of {}", amount(&making, 256), maker_asset),
    ));
    legs.extend(s.units_row("Gives", &maker_asset, &making, 256));
    legs.push(row(
        "For",
        format!("{} of {}", amount(&taking, 256), taker_asset),
    ));
    legs.extend(s.units_row("For", &taker_asset, &taking, 256));
    let (gives, gives_scaled) = s.units_amount(&maker_asset, &making, 256);
    let (asks, asks_scaled) = s.units_amount(&taker_asset, &taking, 256);
    s.grant(
        "1inch limit order",
        [legs, vec![
            row("Proceeds to", if receiver == zero { "the maker (receiver 0)".to_owned() } else { receiver.clone() }),
            Fact {
                label: "Expires".into(),
                value: if expiration == BigUint::default() { "never (expiration 0)".into() } else { time(&expiration, 40) },
                basis: Basis::Inference,
                typed: None,
            },
            Fact {
                label: "Who can fill".into(),
                value: if sender == BigUint::default() {
                    "anyone".into()
                } else {
                    format!("only an address ending in {:020x}", sender)
                },
                basis: Basis::Inference,
                typed: None,
            },
            Fact {
                label: "Flags".into(),
                value: if flags.is_empty() { "none".into() } else { flags.join(", ") },
                basis: Basis::Inference,
                typed: None,
            },
        ]].concat(),
        if flag(249) {
            "Whoever may fill the order (see above) can, until it expires, take the maker's asset in exchange for the \
             taker's; the order has an extension, which can change the amounts, so the signed rate is not a bound \
             (see below)."
        } else {
            "Whoever may fill the order (see above) can, until it expires, take the maker's asset in exchange for the \
             taker's, at the signed rate; partial fills take a proportional part unless the order forbids them."
        },
        if canonical { rests_on } else { "the verifying contract behaves as 1inch's router does, which is not the case here (see the risks)" },
    );
    s.gist.push(
        GistItem::new(
            GistKind::Order,
            in_units(Basis::Inference, gives_scaled || asks_scaled),
            GistSection::SignatureGrants,
            "1inch limit order",
        )
        .asset(gist::token_at(&maker_asset))
        .amount(gives)
        .until(if expiration == BigUint::default() {
            gist::until("never (expiration 0)", true)
        } else {
            gist_time(&expiration, 40)
        })
        .counter(Some(GistLeg {
            asset: Some(gist::token_at(&taker_asset)),
            amount: Some(asks),
            party: if receiver == zero || m.is_signer(&receiver) {
                None
            } else {
                gist::party_at(&receiver, GistRole::Recipient)
            },
        }))
        .account(whose_account(&maker, m)),
    );
    if receiver != zero && !m.is_signer(&receiver) {
        s.signed_risk(
            "Proceeds go to another address",
            format!("What the order receives is paid to {receiver}, not to the signer."),
        );
    }
    if expiration == BigUint::default() {
        s.risk(
            "The order never expires",
            "Its maker traits set no expiration.",
            Basis::Inference,
        );
    }
    if flag(249) || flag(252) || flag(251) {
        s.unknown(
            "What the order's extension or interactions do",
            "The order carries an extension or interaction calls (committed in its salt); what they do is not \
             interpreted here.",
        );
        // The signed amounts are then not a bound: said with the order.
        s.gist_gaps.extend(s.unknowns.last().cloned());
    }
    not_signer_owner(&maker, m, "maker", s);
    s.unknown(
        "Whether the tokens can move",
        "The router needs the maker's approval for the maker asset; not read here.",
    );
    s.unknown(
        "Which tokens these are",
        "Names, symbols and decimals are not read here; amounts are in raw units.",
    );
}

// --- Reading the chain ---------------------------------------------------------------

/// What to read on chain about a signature, and what each answer means.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ChainPlan {
    pub chain_id: u64,
    signer: [u8; 20],
    /// Read-only calls, each with what its answer means.
    pub calls: Vec<simulate::Call>,
    reads: Vec<Read>,
    /// Accounts to read whole, each with its role (to tell code from none).
    pub accounts: Vec<[u8; 20]>,
    roles: Vec<String>,
    /// Signed times to compare with the latest block's: label, value, width.
    deadlines: Vec<(String, BigUint, u32)>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum Read {
    Symbol([u8; 20]),
    Decimals([u8; 20]),
    /// `nonces(owner)` at a token, against the signed nonce.
    TokenNonce {
        signed: BigUint,
    },
    /// The contract's own domain separator, against the one computed here.
    DomainSeparator {
        computed: [u8; 32],
        getter: &'static str,
        /// Which word of the answer holds it (Seaport's `information()`: 1).
        word: usize,
    },
    /// ERC-20 `allowance(owner, spender)`.
    Allowance {
        token: [u8; 20],
        spender_name: String,
    },
    /// Permit2 `allowance(owner, token, spender)`: (amount, expiration, nonce).
    Permit2Allowance {
        token: [u8; 20],
        signed: BigUint,
    },
    /// Permit2 `nonceBitmap(owner, wordPos)`, and the signed nonce's bit.
    Permit2Nonce {
        bit: u32,
    },
    SafeOwners,
    SafeThreshold,
    SafeNonce {
        signed: BigUint,
    },
    SafeVersion,
    SeaportCounter {
        signed: BigUint,
    },
    /// `isApprovedForAll(offerer, operator)` at an offered collection: may
    /// Seaport (or its conduit) move the offered items.
    NftOperator {
        collection: [u8; 20],
        operator: String,
    },
    /// `ownerOf(id)` at an offered ERC-721 collection: does the offerer own
    /// the item it offers.
    NftOwner {
        collection: [u8; 20],
        id: BigUint,
        offerer: [u8; 20],
    },
}

/// OpenSea's conduit key, and the conduit it names (the address Seaport
/// moves items through for orders signed with it).
const OPENSEA_CONDUIT_KEY: &str =
    "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000";
const OPENSEA_CONDUIT: [u8; 20] = [
    0x1e, 0x00, 0x49, 0x78, 0x3f, 0x00, 0x8a, 0x00, 0x85, 0x19, 0x3e, 0x00, 0x00, 0x3d, 0x00, 0xcd,
    0x54, 0x00, 0x3c, 0x71,
];

/// At most this many collections' approvals are read for one order.
const MAX_COLLECTIONS: usize = 8;

/// The selector of a function signature, computed here.
fn selector(signature: &str) -> Vec<u8> {
    keccak(signature.as_bytes())[..4].to_vec()
}

fn word_address(a: [u8; 20]) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[12..].copy_from_slice(&a);
    w
}

fn word_uint(n: &BigUint) -> [u8; 32] {
    let mut w = [0u8; 32];
    let b = n.to_bytes_be();
    w[32 - b.len().min(32)..].copy_from_slice(&b[b.len().saturating_sub(32)..]);
    w
}

fn view(to: [u8; 20], signature: &str, args: &[[u8; 32]]) -> simulate::Call {
    let mut data = selector(signature);
    for a in args {
        data.extend(a);
    }
    simulate::Call {
        from: [0; 20],
        to: Some(to),
        data,
        gas: Some(300_000),
        ..simulate::Call::default()
    }
}

struct PlanBuilder {
    plan: ChainPlan,
}

impl PlanBuilder {
    fn call(&mut self, to: [u8; 20], signature: &str, args: &[[u8; 32]], read: Read) {
        self.plan.calls.push(view(to, signature, args));
        self.plan.reads.push(read);
    }
    fn account(&mut self, a: [u8; 20], role: impl Into<String>) {
        if !self.plan.accounts.contains(&a) {
            self.plan.accounts.push(a);
            self.plan.roles.push(role.into());
        }
    }
    /// An NFT collection's own symbol, read once.
    fn symbol(&mut self, t: [u8; 20]) {
        if !self.plan.reads.contains(&Read::Symbol(t)) {
            self.call(t, "symbol()", &[], Read::Symbol(t));
        }
    }
    fn token(&mut self, t: [u8; 20]) {
        if !self.plan.reads.contains(&Read::Symbol(t)) {
            self.call(t, "symbol()", &[], Read::Symbol(t));
            self.call(t, "decimals()", &[], Read::Decimals(t));
        }
    }
    fn deadline(&mut self, label: &str, n: BigUint, bits: u32) {
        self.plan.deadlines.push((label.into(), n, bits));
    }
}

/// What the chain view calls a Permit2-format verifying contract: Permit2
/// only at its canonical address.
const IMPOSTOR: &str = "The verifying contract (not Permit2's canonical address)";

fn permit2_name(at: [u8; 20]) -> &'static str {
    if value::hex(&at) == PERMIT2 {
        "Permit2"
    } else {
        IMPOSTOR
    }
}

fn permit2_inline(at: [u8; 20]) -> &'static str {
    if value::hex(&at) == PERMIT2 {
        "Permit2"
    } else {
        "the verifying contract (not Permit2's canonical address)"
    }
}

fn address_of(v: &Value) -> Option<[u8; 20]> {
    v.as_str().and_then(value::address)
}

/// A CoW order's signed app data and its chain (the domain's, or
/// `fallback`), for the app data section; `None` for anything else.
pub(crate) fn cow_app_data(json: &str, fallback: Option<u64>) -> Option<([u8; 32], Option<u64>)> {
    let typed: Value = serde_json::from_str(json).ok()?;
    let hashes = eip712::hash(&typed).ok()?;
    if hashes.primary_type.as_deref().and_then(Format::of) != Some(Format::Cow) {
        return None;
    }
    let raw = value::decode_hex(typed["message"]["appData"].as_str()?)?;
    let signed: [u8; 32] = raw.try_into().ok()?;
    let chain = typed["domain"]
        .get("chainId")
        .and_then(value::chain_id)
        .or(fallback);
    Some((signed, chain))
}

/// For calls (a transaction, a batch): the accounts their data grants to or
/// sends to (a spender, an operator, a recipient), whose code to read, as
/// a signature's spender's is. `None` when the data names none.
pub(crate) fn parties_plan(
    calls: &[(Option<&str>, Option<&str>, bool)],
    sender: Option<&str>,
    chain: Option<u64>,
) -> Option<ChainPlan> {
    let chain_id = chain?;
    let sender = sender.and_then(value::address);
    let mut plan = ChainPlan {
        chain_id,
        signer: sender.unwrap_or([0; 20]),
        calls: Vec::new(),
        reads: Vec::new(),
        accounts: Vec::new(),
        roles: Vec::new(),
        deadlines: Vec::new(),
    };
    for (to, data, valued) in calls {
        let data = data.and_then(value::decode_hex).unwrap_or_default();
        let Some(to) = to.and_then(value::address) else {
            continue;
        };
        // ETH sent with no call: the recipient is the party.
        if *valued && data.is_empty() && !plan.accounts.contains(&to) && Some(to) != sender {
            plan.accounts.push(to);
            plan.roles.push(format!("Party {}", value::hex(&to)));
        }
        for t in super::permissions::scan(to, &data, sender).touches {
            if !plan.accounts.contains(&t.to) && Some(t.to) != sender && t.to != [0; 20] {
                plan.accounts.push(t.to);
                plan.roles.push(format!("Party {}", value::hex(&t.to)));
            }
        }
    }
    (!plan.accounts.is_empty()).then_some(plan)
}

/// What to read for this typed data, on its domain's chain (or `fallback`).
/// `None` when the format is not recognized or no chain is known.
pub(crate) fn chain_plan(json: &str, signer: &str, fallback: Option<u64>) -> Option<ChainPlan> {
    let typed: Value = serde_json::from_str(json).ok()?;
    let hashes = eip712::hash(&typed).ok()?;
    let format = hashes.primary_type.as_deref().and_then(Format::of)?;
    let domain = &typed["domain"];
    let chain_id = domain
        .get("chainId")
        .and_then(value::chain_id)
        .or(fallback)?;
    let m = &typed["message"];
    let owner = value::address(signer)?;
    let verifying = address_of(&domain["verifyingContract"]);
    let mut b = PlanBuilder {
        plan: ChainPlan {
            chain_id,
            signer: owner,
            calls: Vec::new(),
            reads: Vec::new(),
            accounts: Vec::new(),
            roles: Vec::new(),
            deadlines: Vec::new(),
        },
    };
    let separator = |b: &mut PlanBuilder, contract: [u8; 20], getter: &'static str, word: usize| {
        b.call(
            contract,
            getter,
            &[],
            Read::DomainSeparator {
                computed: hashes.domain_separator,
                getter,
                word,
            },
        );
    };
    match format {
        Format::Eip2612 | Format::Dai => {
            let token = verifying?;
            let (owner_key, deadline_key) = if format == Format::Dai {
                ("holder", "expiry")
            } else {
                ("owner", "deadline")
            };
            let holder = address_of(&m[owner_key])?;
            b.token(token);
            b.call(
                token,
                "nonces(address)",
                &[word_address(holder)],
                Read::TokenNonce {
                    signed: uint(&m["nonce"]),
                },
            );
            separator(&mut b, token, "DOMAIN_SEPARATOR()", 0);
            if let Some(spender) = address_of(&m["spender"]) {
                b.call(
                    token,
                    "allowance(address,address)",
                    &[word_address(holder), word_address(spender)],
                    Read::Allowance {
                        token,
                        spender_name: "the spender".into(),
                    },
                );
                b.account(spender, "The spender");
            }
            b.account(token, "The token");
            let d = uint(&m[deadline_key]);
            if !(format == Format::Dai && d == BigUint::default()) {
                b.deadline("The signature's deadline", d, 256);
            }
        }
        Format::Permit2Single | Format::Permit2Batch => {
            let permit2 = verifying?;
            b.account(permit2, permit2_name(permit2));
            separator(&mut b, permit2, "DOMAIN_SEPARATOR()", 0);
            let spender = address_of(&m["spender"])?;
            b.account(spender, "The spender");
            let details: Vec<Value> = match &m["details"] {
                Value::Array(items) => items.clone(),
                single => vec![single.clone()],
            };
            for d in &details {
                let token = address_of(&d["token"])?;
                b.token(token);
                b.call(
                    token,
                    "allowance(address,address)",
                    &[word_address(owner), word_address(permit2)],
                    Read::Allowance {
                        token,
                        spender_name: permit2_inline(permit2).into(),
                    },
                );
                b.call(
                    permit2,
                    "allowance(address,address,address)",
                    &[
                        word_address(owner),
                        word_address(token),
                        word_address(spender),
                    ],
                    Read::Permit2Allowance {
                        token,
                        signed: uint(&d["nonce"]),
                    },
                );
                let e = uint(&d["expiration"]);
                if e != BigUint::default() {
                    b.deadline(&format!("The allowance for {}", value::hex(&token)), e, 48);
                }
            }
            b.deadline("The signature's deadline", uint(&m["sigDeadline"]), 256);
        }
        Format::Permit2Transfer
        | Format::Permit2BatchTransfer
        | Format::Permit2Witness
        | Format::UniswapX(_) => {
            let permit2 = verifying?;
            b.account(permit2, permit2_name(permit2));
            separator(&mut b, permit2, "DOMAIN_SEPARATOR()", 0);
            if let Some(spender) = address_of(&m["spender"]) {
                b.account(spender, "The spender");
            }
            let permitted: Vec<Value> = match &m["permitted"] {
                Value::Array(items) => items.clone(),
                single => vec![single.clone()],
            };
            for p in &permitted {
                let token = address_of(&p["token"])?;
                b.token(token);
                b.call(
                    token,
                    "allowance(address,address)",
                    &[word_address(owner), word_address(permit2)],
                    Read::Allowance {
                        token,
                        spender_name: permit2_inline(permit2).into(),
                    },
                );
            }
            // A UniswapX order's outputs: what it pays, in their units too.
            if let Format::UniswapX(_) = format {
                let w = &m["witness"];
                for o in w["outputs"]
                    .as_array()
                    .into_iter()
                    .chain(w["baseOutputs"].as_array())
                    .flatten()
                {
                    if let Some(t) = address_of(&o["token"]) {
                        b.token(t);
                    }
                }
            }
            let nonce = uint(&m["nonce"]);
            let bit = u32::try_from(&nonce & BigUint::from(255u8)).unwrap_or(0);
            b.call(
                permit2,
                "nonceBitmap(address,uint256)",
                &[word_address(owner), word_uint(&(nonce >> 8))],
                Read::Permit2Nonce { bit },
            );
            b.deadline("The signature's deadline", uint(&m["deadline"]), 256);
        }
        Format::SafeTx => {
            let safe = verifying?;
            b.account(safe, "The Safe");
            b.call(safe, "getOwners()", &[], Read::SafeOwners);
            b.call(safe, "getThreshold()", &[], Read::SafeThreshold);
            b.call(
                safe,
                "nonce()",
                &[],
                Read::SafeNonce {
                    signed: uint(&m["nonce"]),
                },
            );
            b.call(safe, "VERSION()", &[], Read::SafeVersion);
            separator(&mut b, safe, "domainSeparator()", 0);
            if let Some(to) = address_of(&m["to"]) {
                b.account(to, "The call's target");
            }
            // The other sides the Safe's call names (a transfer's recipient,
            // a spender, a MultiSend batch's targets): their code, at most 8.
            let data = m["data"]
                .as_str()
                .and_then(value::decode_hex)
                .unwrap_or_default();
            let mut parties: Vec<[u8; 20]> = Vec::new();
            let scan_call = |to: [u8; 20], data: &[u8], parties: &mut Vec<[u8; 20]>| {
                for t in super::permissions::scan(to, data, Some(safe)).touches {
                    if !parties.contains(&t.to) && t.to != safe && t.to != [0; 20] {
                        parties.push(t.to);
                    }
                }
            };
            if let Some(to) = address_of(&m["to"]) {
                match multisend_calls(&data) {
                    Some(calls) => {
                        for (_, target, value_wei, inner) in &calls {
                            if inner.is_empty()
                                && *value_wei > BigUint::default()
                                && !parties.contains(target)
                            {
                                parties.push(*target);
                            }
                            scan_call(*target, inner, &mut parties);
                        }
                    }
                    None => scan_call(to, &data, &mut parties),
                }
            }
            for p in parties.into_iter().take(8) {
                b.account(p, format!("Party {}", value::hex(&p)));
            }
        }
        Format::Seaport => {
            let seaport = verifying?;
            separator(&mut b, seaport, "information()", 1);
            let offerer = address_of(&m["offerer"])?;
            b.call(
                seaport,
                "getCounter(address)",
                &[word_address(offerer)],
                Read::SeaportCounter {
                    signed: uint(&m["counter"]),
                },
            );
            for item in m["offer"]
                .as_array()
                .into_iter()
                .flatten()
                .chain(m["consideration"].as_array().into_iter().flatten())
            {
                match u8::try_from(&uint(&item["itemType"])) {
                    Ok(1) => b.token(address_of(&item["token"])?),
                    // A collection: its symbol() alone, one read for each.
                    Ok(2..=5) => b.symbol(address_of(&item["token"])?),
                    _ => {}
                }
            }
            for c in m["consideration"].as_array().into_iter().flatten() {
                if let Some(r) = address_of(&c["recipient"]) {
                    b.account(r, format!("Recipient {}", value::hex(&r)));
                }
            }
            // Who moves the offered items: Seaport itself (no conduit key),
            // or OpenSea's conduit; another key's conduit is not known here.
            let key = m["conduitKey"]
                .as_str()
                .unwrap_or_default()
                .to_ascii_lowercase();
            let operator = if uint(&m["conduitKey"]) == BigUint::default() {
                Some((seaport, "Seaport"))
            } else if key == OPENSEA_CONDUIT_KEY {
                Some((OPENSEA_CONDUIT, "OpenSea's conduit"))
            } else {
                None
            };
            if let Some((op, name)) = operator {
                let mut collections: Vec<[u8; 20]> = Vec::new();
                for item in m["offer"].as_array().into_iter().flatten() {
                    if matches!(u8::try_from(&uint(&item["itemType"])), Ok(2..=5))
                        && let Some(c) = address_of(&item["token"])
                        && !collections.contains(&c)
                        && collections.len() < MAX_COLLECTIONS
                    {
                        collections.push(c);
                    }
                }
                // Each offered ERC-721 item: whether the offerer owns it.
                let mut owned = 0;
                for item in m["offer"].as_array().into_iter().flatten() {
                    if matches!(u8::try_from(&uint(&item["itemType"])), Ok(2))
                        && let Some(c) = address_of(&item["token"])
                        && owned < MAX_COLLECTIONS
                    {
                        let id = uint(&item["identifierOrCriteria"]);
                        b.call(
                            c,
                            "ownerOf(uint256)",
                            &[word_uint(&id)],
                            Read::NftOwner {
                                collection: c,
                                id,
                                offerer,
                            },
                        );
                        owned += 1;
                    }
                }
                for c in collections {
                    b.call(
                        c,
                        "isApprovedForAll(address,address)",
                        &[word_address(offerer), word_address(op)],
                        Read::NftOperator {
                            collection: c,
                            operator: name.into(),
                        },
                    );
                }
            }
            b.deadline("The order's end time", uint(&m["endTime"]), 256);
        }
        Format::Cow => {
            if let Some(settlement) = verifying {
                separator(&mut b, settlement, "domainSeparator()", 0);
            }
            for key in ["sellToken", "buyToken"] {
                b.token(address_of(&m[key])?);
            }
            if let Some(r) = address_of(&m["receiver"]).filter(|r| *r != [0; 20]) {
                b.account(r, "The receiver");
            }
            b.deadline("The order's validity", uint(&m["validTo"]), 32);
        }
        Format::OneInch => {
            let router = verifying?;
            let maker_asset = address_of(&m["makerAsset"])?;
            let maker = address_of(&m["maker"])?;
            b.token(maker_asset);
            b.token(address_of(&m["takerAsset"])?);
            b.call(
                maker_asset,
                "allowance(address,address)",
                &[word_address(maker), word_address(router)],
                Read::Allowance {
                    token: maker_asset,
                    spender_name: "the 1inch router".into(),
                },
            );
            let expiration = (uint(&m["makerTraits"]) >> 80u32) & max_of(40);
            if expiration != BigUint::default() {
                b.deadline("The order's expiration", expiration, 40);
            }
        }
    }
    Some(b.plan)
}

/// What was read on chain, and what it shows, kept apart from the message.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChainView {
    pub status: super::contracts::SectionStatus,
    /// Why nothing was read, when nothing was.
    pub skipped: Option<String>,
    pub facts: Vec<Fact>,
    /// What the answers show about the signature (expired, already used,
    /// not approved, the spender has no code…).
    pub findings: Vec<Finding>,
    /// Titles of the unknowns these reads answered (every read behind each
    /// one succeeded); the view drops them from what cannot be determined.
    pub answered: Vec<String>,
}

fn word(answer: Option<&Vec<u8>>, i: usize) -> Option<BigUint> {
    answer
        .filter(|a| a.len() >= 32 * (i + 1))
        .map(|a| BigUint::from_bytes_be(&a[32 * i..32 * (i + 1)]))
}

fn addresses(answer: Option<&Vec<u8>>) -> Option<Vec<[u8; 20]>> {
    let a = answer?;
    let offset = usize::try_from(word(Some(a), 0)?).ok()?;
    let len = usize::try_from(BigUint::from_bytes_be(a.get(offset..offset + 32)?)).ok()?;
    (0..len.min(256))
        .map(|i| {
            let w = a.get(offset + 32 + 32 * i..offset + 64 + 32 * i)?;
            w[..12]
                .iter()
                .all(|b| *b == 0)
                .then(|| w[12..].try_into().ok())
                .flatten()
        })
        .collect()
}

/// A raw amount in the token's own units, when it reported its decimals.
pub(super) fn scaled(n: &BigUint, decimals: u32) -> String {
    let s = n.to_string();
    let d = decimals as usize;
    if d == 0 {
        return s;
    }
    let padded = format!("{s:0>width$}", width = d + 1);
    let (int, frac) = padded.split_at(padded.len() - d);
    let frac = frac.trim_end_matches('0');
    if frac.is_empty() {
        int.to_owned()
    } else {
        format!("{int}.{frac}")
    }
}

/// Why nothing is read on chain for this signature.
pub(crate) fn chain_skipped(section: &SignatureSection, signer_known: bool) -> ChainView {
    ChainView {
        status: super::contracts::SectionStatus::Done,
        skipped: Some(if section.grants.is_empty() {
            "the format is not one elume interprets, or its digest could not be computed".into()
        } else if !signer_known {
            "the request does not name its signer, whose state these reads are about".into()
        } else {
            "the request names no chain: enter a chain ID above and inspect again".into()
        }),
        facts: Vec::new(),
        findings: Vec::new(),
        answered: Vec::new(),
    }
}

/// Which unknown a read answers, if it succeeds.
fn answers(r: &Read) -> &'static [&'static str] {
    match r {
        Read::Symbol(_) | Read::Decimals(_) => &["Which token this is", "Which tokens these are"],
        Read::TokenNonce { .. } | Read::SafeNonce { .. } => &["Whether the nonce is current"],
        Read::Permit2Allowance { .. } => &["Whether the nonces are current"],
        Read::Permit2Nonce { .. } => &["Whether the nonce is unused"],
        Read::Allowance { spender_name, .. } if spender_name == "Permit2" => {
            &["Whether Permit2 may move these tokens"]
        }
        Read::Allowance { spender_name, .. } if spender_name == "the 1inch router" => {
            &["Whether the tokens can move"]
        }
        Read::SafeOwners | Read::SafeThreshold => &["Who owns the Safe"],
        Read::SeaportCounter { .. } => &["Whether the counter is current"],
        Read::NftOperator { .. } | Read::NftOwner { .. } => &["Whether the items can move"],
        _ => &[],
    }
}

/// Each token read: its symbol and decimals, as it answered them.
pub(crate) type TokenRead = ([u8; 20], Option<String>, Option<u32>);

fn read_tokens(plan: &ChainPlan, read: &simulate::StateRead) -> Vec<TokenRead> {
    let mut tokens: Vec<TokenRead> = Vec::new();
    for (r, a) in plan.reads.iter().zip(&read.answers) {
        match r {
            Read::Symbol(t) => tokens.push((*t, a.as_deref().and_then(simulate::abi_string), None)),
            Read::Decimals(t) => {
                if let Some(entry) = tokens.iter_mut().find(|(x, ..)| x == t) {
                    entry.2 = word(a.as_ref(), 0)
                        .and_then(|d| u32::try_from(d).ok())
                        .filter(|d| *d <= 77);
                }
            }
            _ => {}
        }
    }
    tokens
}

/// A restricted Seaport order's zone (order type 2 or 3, a zone other than
/// the zero address): the account whose code approves other fulfillers.
pub(crate) fn restricted_zone(c: &super::Classified) -> Option<[u8; 20]> {
    let crate::sign_request::SignRequest::TypedData(td) = &c.request else {
        return None;
    };
    let v: Value = serde_json::from_str(&td.json).ok()?;
    if v.get("primaryType").and_then(Value::as_str) != Some("OrderComponents") {
        return None;
    }
    let m = v.get("message")?;
    if !matches!(u8::try_from(&uint(&m["orderType"])), Ok(2 | 3)) {
        return None;
    }
    address_of(&m["zone"]).filter(|z| *z != [0u8; 20])
}

/// The chain view's findings about one token (Permit2 not approved on it):
/// (token, title), from the same reads.
pub(crate) fn token_findings(
    plan: &ChainPlan,
    read: &simulate::StateRead,
) -> Vec<([u8; 20], &'static str)> {
    let now = BigUint::from(read.timestamp);
    let expired = plan.deadlines.iter().filter_map(|(label, n, bits)| {
        let token = label.strip_prefix(ALLOWANCE_FOR).and_then(value::address)?;
        (*n < now && *n != max_of(*bits) && !never(n)).then_some((token, ALLOWANCE_EXPIRED))
    });
    let mut out: Vec<([u8; 20], &'static str)> = expired.collect();
    out.extend(
        plan.reads
            .iter()
            .zip(&read.answers)
            .filter_map(|(r, a)| match r {
                Read::Allowance {
                    token,
                    spender_name,
                } if spender_name == "Permit2"
                    && word(a.as_ref(), 0) == Some(BigUint::default()) =>
                {
                    Some((*token, "Permit2 cannot move this token yet"))
                }
                _ => None,
            }),
    );
    out
}

/// A Permit2 batch item's own expiration, as its deadline is labelled.
const ALLOWANCE_FOR: &str = "The allowance for ";
/// The finding for an item whose own allowance expiration is past.
pub(crate) const ALLOWANCE_EXPIRED: &str = "An allowance has already expired";

/// The tokens the chain view states ("Token 0x…: USDC, 6 decimals"): each
/// token's own answers.
pub(crate) fn tokens(plan: &ChainPlan, read: &simulate::StateRead) -> Vec<TokenRead> {
    read_tokens(plan, read)
}

/// The chain section for a plan and its read.
pub(crate) fn chain_view(
    plan: &ChainPlan,
    read: Option<&Result<simulate::StateRead, String>>,
    step: Option<String>,
) -> ChainView {
    let mut v = ChainView {
        status: super::contracts::SectionStatus::Done,
        skipped: None,
        facts: Vec::new(),
        findings: Vec::new(),
        answered: Vec::new(),
    };
    let read = match read {
        None => {
            v.status = super::contracts::SectionStatus::Pending {
                step: step.unwrap_or_else(|| "Reading the chain…".into()),
            };
            return v;
        }
        Some(Err(e)) => {
            v.findings.push(Finding {
                title: "The chain could not be read".into(),
                detail: format!(
                    "{}. Nothing is shown rather than a partial answer.",
                    capitalize(e)
                ),
                basis: Basis::inconclusive(e.clone()),
                typed: None,
            });
            return v;
        }
        Some(Ok(r)) => r,
    };
    // An unknown is answered when every read that bears on it succeeded.
    let mut bearing: Vec<(&str, bool)> = Vec::new();
    for (r, a) in plan.reads.iter().zip(&read.answers) {
        for title in answers(r) {
            match bearing.iter_mut().find(|(t, _)| t == title) {
                Some((_, ok)) => *ok &= a.is_some(),
                None => bearing.push((title, a.is_some())),
            }
        }
    }
    v.answered = bearing
        .into_iter()
        .filter(|(_, ok)| *ok)
        .map(|(t, _)| t.to_owned())
        .collect();
    let rpc = read
        .rpc
        .as_ref()
        .map_or_else(|| "an RPC".into(), crate::contract_source::rpc_name);
    let basis = Basis::rpc(match read.position.as_deref() {
        Some(pos) => format!(
            "read on chain {} on {}, every read pinned to that hash; calls run in revm as eth_call would; not \
             proven",
            plan.chain_id,
            pos.words(&rpc)
        ),
        None => format!(
            "read on chain {} at block {} ({}) from {rpc}, every read pinned to that hash; calls run in revm as \
             eth_call would; not proven",
            plan.chain_id,
            read.block,
            value::hex(&read.hash)
        ),
    });
    match read.position.as_deref() {
        Some(pos) => {
            v.facts.push(Fact {
                label: "Read at".into(),
                value: pos.heading(&format!(" on chain {}", plan.chain_id)),
                basis: basis.clone(),
                typed: None,
            });
            // The block's earlier transactions: applied from the trace, or not.
            for (label, value, basis) in super::simulation::position_facts(pos, &rpc)
                .into_iter()
                .skip(1)
            {
                v.facts.push(Fact {
                    label: label.into(),
                    value,
                    basis,
                    typed: (label == "Earlier in the block")
                        .then(|| super::simulation::earlier_in_block(pos))
                        .flatten(),
                });
            }
        }
        None => v.facts.push(Fact {
            label: "Read at".into(),
            value: format!("block {} on chain {}", read.block, plan.chain_id),
            basis: basis.clone(),
            typed: None,
        }),
    }
    // Tokens first, so amounts can be shown in their units.
    let tokens = read_tokens(plan, read);
    let token_basis = Basis::claim("the token's own symbol() and decimals(), read on chain");
    for (t, symbol, decimals) in &tokens {
        v.facts.push(Fact {
            label: format!("Token {}", value::hex(t)),
            value: match (symbol, decimals) {
                (Some(s), Some(d)) => format!("{s}, {d} decimals"),
                (Some(s), None) => format!("{s} (no decimals reported)"),
                (None, Some(d)) => format!("no symbol reported, {d} decimals"),
                (None, None) => "answers neither symbol() nor decimals(): maybe not a token".into(),
            },
            basis: token_basis.clone(),
            typed: None,
        });
    }
    let units = |t: &[u8; 20], n: &BigUint, bits: u32| -> String {
        if *n == max_of(bits) {
            return "unlimited".into();
        }
        let shown = match tokens.iter().find(|(x, ..)| x == t) {
            Some((_, Some(s), Some(d))) => format!("{} {s}", scaled(n, *d)),
            _ => format!("{n} (raw units)"),
        };
        // The same threshold as every other amount of the report.
        if unlimited(n) {
            format!("{shown}: unlimited in effect (2^128 raw units or more)")
        } else {
            shown
        }
    };
    let finding = |v: &mut ChainView, title: &str, detail: String| {
        v.findings.push(Finding {
            title: title.into(),
            detail,
            basis: basis.clone(),
            typed: None,
        });
    };

    for (r, a) in plan.reads.iter().zip(&read.answers) {
        let w0 = word(a.as_ref(), 0);
        match r {
            Read::Symbol(_) | Read::Decimals(_) => {}
            Read::TokenNonce { signed } => match w0 {
                Some(current) if current == *signed => v.facts.push(Fact {
                    label: "Nonce".into(),
                    value: format!("current: {current} is the next the token expects"),
                    basis: basis.clone(),
                    typed: None,
                }),
                Some(current) if current > *signed => finding(&mut v, "The nonce is already used", format!(
                    "The token expects nonce {current}; this signature's nonce {signed} was used already, so it can no longer be submitted."
                )),
                Some(current) => finding(&mut v, "A later nonce", format!(
                    "The token expects nonce {current}; this signature (nonce {signed}) becomes usable only after the earlier ones are used."
                )),
                None => finding(&mut v, "No nonce answered", "The contract does not answer nonces(owner): it may not implement this permit.".into()),
            },
            Read::DomainSeparator { computed, getter, word: at } => match a
                .as_ref()
                .and_then(|a| a.get(32 * at..32 * (at + 1)))
                .filter(|_| *at > 0 || a.as_ref().is_some_and(|a| a.len() == 32))
            {
                Some(theirs) if theirs == computed => v.facts.push(Fact {
                    label: "Domain".into(),
                    value: format!(
                        "matches the contract's own {getter}: the domain the request signs is the one this contract checks \
                         (whether it binds a chain is the domain's own, stated above)"
                    ),
                    basis: basis.clone(),
                    typed: None,
                }),
                Some(theirs) => finding(&mut v, "The contract's domain differs", format!(
                    "The contract's {getter} is {}, not the {} computed from the request: a signature over this request \
                     would not verify there (the name, version, chain or contract differ).",
                    value::hex(theirs), value::hex(computed)
                )),
                None => finding(&mut v, "No domain separator answered", format!("The contract does not answer {getter}.")),
            },
            // No word answered (no code there, a call that returns
            // nothing): the allowance is undetermined, never 0.
            Read::Allowance { token, spender_name } if w0.is_none() => {
                v.facts.push(Fact {
                    label: format!("Current allowance to {spender_name}"),
                    value: format!(
                        "not determined: {} answers no allowance (an empty return)",
                        value::hex(token)
                    ),
                    basis: basis.clone(),
                    typed: None,
                });
            }
            Read::Allowance { token, spender_name } => {
                let allowed = w0.unwrap_or_default();
                if spender_name == "Permit2" && allowed == BigUint::default() {
                    finding(&mut v, "Permit2 cannot move this token yet", format!(
                        "The signer has not approved Permit2 on {}: the signature does nothing until an approval transaction is sent.",
                        value::hex(token)
                    ));
                } else {
                    v.facts.push(Fact {
                        label: format!("Current allowance to {spender_name}"),
                        value: format!("{} of {}", units(token, &allowed, 256), value::hex(token)),
                        basis: basis.clone(),
                        typed: Some(super::StatementDetail::AllowanceAtBlock {
                            spender: spender_name.to_string(),
                            token: value::checksum(token),
                            amount_raw: allowed.to_string(),
                            expiration_unix: None,
                            block: read.block,
                        }),
                    });
                }
            }
            Read::Permit2Allowance { token, signed } => {
                let p2 = if plan.roles.iter().any(|r| r == IMPOSTOR) { "The verifying contract" } else { "Permit2" };
                let (amount, expiration, nonce) = (w0, word(a.as_ref(), 1), word(a.as_ref(), 2));
                if let (Some(amount), Some(expiration), Some(nonce)) = (amount, expiration, nonce) {
                    v.facts.push(Fact {
                        label: format!("{p2} allowance now ({})", value::hex(token)),
                        value: if amount == BigUint::default() && expiration == BigUint::default() {
                            "none".into()
                        } else {
                            format!("{}, until {}", units(token, &amount, 160), time(&expiration, 48))
                        },
                        basis: basis.clone(),
                        typed: Some(super::StatementDetail::AllowanceAtBlock {
                            spender: p2.to_owned(),
                            token: value::checksum(token),
                            amount_raw: amount.to_string(),
                            expiration_unix: Some(expiration.to_string()),
                            block: read.block,
                        }),
                    });
                    if nonce == *signed {
                        v.facts.push(Fact { label: format!("{p2} nonce"), value: format!("current: {nonce}"), basis: basis.clone(), typed: None });
                    } else if nonce > *signed {
                        finding(&mut v, "The nonce is already used", format!("{p2} expects nonce {nonce} for this token and spender; the signed nonce {signed} can no longer be used."));
                    } else {
                        finding(&mut v, "A later nonce", format!("{p2} expects nonce {nonce}; the signed nonce {signed} is not usable yet."));
                    }
                }
            }
            Read::Permit2Nonce { bit } => {
                let p2 = if plan.roles.iter().any(|r| r == IMPOSTOR) { "The verifying contract" } else { "Permit2" };
                if let Some(bitmap) = w0 {
                    if (bitmap >> *bit) & BigUint::from(1u8) == BigUint::from(1u8) {
                        finding(&mut v, "The nonce is already used", format!("{p2} has marked this signature's nonce as used: it can no longer be used."));
                    } else {
                        v.facts.push(Fact { label: format!("{p2} nonce"), value: "unused".into(), basis: basis.clone(), typed: None });
                    }
                }
            }
            Read::SafeOwners => match addresses(a.as_ref()) {
                Some(owners) => {
                    v.facts.push(Fact {
                        label: "Safe owners".into(),
                        value: owners.iter().map(|o| value::hex(o)).collect::<Vec<_>>().join(", "),
                        basis: basis.clone(),
                        typed: None,
                    });
                    if !owners.contains(&plan.signer) {
                        finding(&mut v, "The signer is not an owner", format!(
                            "{} is not among the Safe's owners: the Safe does not count this signature.",
                            value::hex(&plan.signer)
                        ));
                    }
                }
                None => finding(&mut v, "Not a Safe, as far as it answers", "The verifying contract does not answer getOwners().".into()),
            },
            Read::SafeThreshold => {
                if let Some(t) = w0 {
                    v.facts.push(Fact { label: "Safe threshold".into(), value: format!("{t} signature(s) needed"), basis: basis.clone(), typed: None });
                }
            }
            Read::SafeNonce { signed } => match w0 {
                Some(n) if n == *signed => v.facts.push(Fact { label: "Safe nonce".into(), value: format!("current: {n}, the next transaction to execute"), basis: basis.clone(), typed: None }),
                Some(n) if n > *signed => finding(&mut v, "The nonce is already used", format!("The Safe's nonce is {n}: a transaction with nonce {signed} was executed already, so this one can no longer be.")),
                Some(n) => finding(&mut v, "A later nonce", format!("The Safe's nonce is {n}: this transaction (nonce {signed}) can execute only after the ones before it.")),
                None => {}
            },
            Read::SafeVersion => {
                if let Some(version) = a.as_deref().and_then(simulate::abi_string) {
                    v.facts.push(Fact { label: "Safe version".into(), value: version, basis: Basis::claim("the Safe's own VERSION(), read on chain"), typed: None });
                }
            }
            Read::NftOwner { collection, id, offerer } => {
                match a.as_ref().filter(|a| a.len() == 32).map(|a| <[u8; 20]>::try_from(&a[12..]).unwrap_or_default()) {
                    Some(owner) if owner == *offerer => {}
                    Some(owner) => finding(&mut v, "The offerer does not own an offered item", format!(
                        "{} #{id} belongs to {}, not the offerer: the order cannot be filled while it does.",
                        value::hex(collection),
                        value::hex(&owner)
                    )),
                    None => {}
                }
            }
            Read::NftOperator { collection, operator } => match w0 {
                Some(one) if one == BigUint::from(1u8) => v.facts.push(Fact {
                    label: format!("Approval of {}", value::hex(collection)),
                    value: format!("{operator} may move the offerer's items of this collection"),
                    basis: basis.clone(),
                    typed: None,
                }),
                Some(_) => finding(&mut v, "The order cannot be filled yet", format!(
                    "The offerer has not approved {operator} on {}: the offered items cannot move until it does, so \
                     the order cannot be filled as it stands.",
                    value::hex(collection)
                )),
                None => finding(&mut v, "No approval answered", format!(
                    "{} does not answer isApprovedForAll: whether the items can move is not known.",
                    value::hex(collection)
                )),
            },
            Read::SeaportCounter { signed } => match w0 {
                Some(c) if c == *signed => v.facts.push(Fact { label: "Seaport counter".into(), value: format!("current: {c}"), basis: basis.clone(), typed: None }),
                Some(c) => finding(&mut v, "The order is cancelled", format!("The offerer's counter is {c}, not the signed {signed}: Seaport no longer accepts this order.")),
                None => finding(&mut v, "No counter answered", "The verifying contract does not answer getCounter().".into()),
            },
        }
    }

    for (a, role) in plan.accounts.iter().zip(&plan.roles) {
        let Some(account) = read
            .accounts
            .get(plan.accounts.iter().position(|x| x == a).unwrap_or(0))
        else {
            continue;
        };
        let code = &account.code;
        if code.is_empty() {
            let title = match role.as_str() {
                "The spender" => Some("The spender has no code"),
                "Permit2" | "The token" | "The Safe" | IMPOSTOR => {
                    Some("No contract at the verifying address")
                }
                // A recipient, a target or a receiver with no code at the
                // block: a fact, not a finding.
                _ => None,
            };
            match title {
                Some(title) => {
                    finding(
                        &mut v,
                        title,
                        format!(
                            "{role} ({}) has no code at block {}: code can still be deployed there later (CREATE2), \
                             and until then no contract's code runs for it.",
                            value::hex(a),
                            read.block
                        ),
                    );
                    if let Some(f) = v.findings.last_mut() {
                        f.typed = Some(super::StatementDetail::NoCodeAt {
                            role: role.clone(),
                            address: value::checksum(a),
                            block: read.block,
                        });
                    }
                }
                None => v.facts.push(Fact {
                    label: role.clone(),
                    value: format!(
                        "{}: no code at block {}{}",
                        value::hex(a),
                        read.block,
                        if *a == plan.signer {
                            " (the signer)"
                        } else {
                            ""
                        }
                    ),
                    basis: basis.clone(),
                    typed: None,
                }),
            }
        } else if code.len() == 23 && code.starts_with(&[0xef, 0x01, 0x00]) {
            v.facts.push(Fact {
                label: role.clone(),
                value: format!(
                    "{}: an account delegated (EIP-7702) to {}",
                    value::hex(a),
                    value::hex(&code[3..])
                ),
                basis: basis.clone(),
                typed: None,
            });
        } else {
            v.facts.push(Fact {
                label: role.clone(),
                value: format!(
                    "{}: a contract ({} bytes of code)",
                    value::hex(a),
                    code.len()
                ),
                basis: basis.clone(),
                typed: None,
            });
            // Safe's own contracts, by their code.
            if let Some(d) = super::safe_deployments::by_code(code) {
                v.facts.push(Fact {
                    label: format!("{role}, by its code"),
                    value: format!(
                        "{}: its code is that of the published {} deployment ({}){}",
                        d.describe(),
                        d.kind,
                        d.address,
                        if value::hex(a) == d.address {
                            ", and this is that address"
                        } else {
                            ", deployed again here"
                        }
                    ),
                    basis: Basis::verified(
                        "the code's keccak256, computed here, equals the hash safe-deployments publishes for that \
                         deployment (each checked against its code on Ethereum mainnet, November 2026)",
                    ),
                    typed: None,
                });
            }
        }
    }

    for (label, n, bits) in &plan.deadlines {
        // Never, or never in practice: the grant says so already.
        if *n == max_of(*bits) || never(n) {
            continue;
        }
        let now = BigUint::from(read.timestamp);
        if *n < now {
            // One token's allowance expiring is that item's, not the
            // signature's: the signature stays usable for the others.
            let title = if label.starts_with(ALLOWANCE_FOR) {
                ALLOWANCE_EXPIRED
            } else {
                "Already expired"
            };
            finding(
                &mut v,
                title,
                format!(
                    "{label} ({}) is before the time of block {} ({}), read on chain: it can no longer be used.",
                    time(n, *bits),
                    read.block,
                    utc(read.timestamp)
                ),
            );
            if let Some(f) = v.findings.last_mut() {
                f.typed = Some(super::StatementDetail::PastDeadline {
                    label: label.clone(),
                    token: label
                        .strip_prefix(ALLOWANCE_FOR)
                        .and_then(value::address)
                        .map(|a| value::checksum(&a)),
                    deadline_unix: n.to_string(),
                    block: read.block,
                    block_unix: read.timestamp,
                });
            }
        } else {
            let days = (n - &now) / BigUint::from(86_400u32);
            v.facts.push(Fact {
                label: label.clone(),
                value: format!(
                    "{} from the time of block {} ({}), read on chain",
                    if days == BigUint::default() {
                        "less than a day".to_owned()
                    } else {
                        format!("about {days} day(s)")
                    },
                    read.block,
                    utc(read.timestamp)
                ),
                basis: basis.clone(),
                typed: None,
            });
        }
    }
    v
}

#[cfg(test)]
mod tests {
    #[test]
    fn multisend_batches_are_read_call_by_call() {
        // Two packed calls: a CALL to 0x…11 with 4 bytes, a DELEGATECALL to 0x…22 with none.
        let mut packed = vec![0u8];
        packed.extend([0u8; 19]);
        packed.push(0x11);
        packed.extend([0u8; 32]);
        let mut len = [0u8; 32];
        len[31] = 4;
        packed.extend(len);
        packed.extend([0xaa; 4]);
        packed.push(1);
        packed.extend([0u8; 19]);
        packed.push(0x22);
        packed.extend([0u8; 64]);
        let mut data = vec![0x8d, 0x80, 0xff, 0x0a];
        let mut w = [0u8; 32];
        w[31] = 0x20;
        data.extend(w);
        let mut n = [0u8; 32];
        n[31] = u8::try_from(packed.len()).unwrap();
        data.extend(n);
        data.extend(&packed);
        data.resize(data.len().div_ceil(32) * 32 + 4, 0);
        let ops = super::multisend_ops(&data).unwrap();
        let mut a = [0u8; 20];
        a[19] = 0x11;
        let mut b = [0u8; 20];
        b[19] = 0x22;
        assert_eq!(ops, vec![(0, a, Some([0xaa; 4])), (1, b, None)]);
        assert!(super::multisend_ops(&[0x12, 0x34, 0x56, 0x78]).is_none());
        // A call whose data runs past the end is not a batch.
        let cut = &data[..data.len() - 40];
        assert!(super::multisend_ops(cut).is_none());
    }
    use super::*;

    const SIGNER: &str = "0x1111111111111111111111111111111111111111";

    fn plan_of(name: &str) -> ChainPlan {
        let path = format!(
            "{}/src/inspect/fixtures/signatures/{name}.json",
            env!("CARGO_MANIFEST_DIR")
        );
        let request: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        chain_plan(request["params"][1].as_str().unwrap(), SIGNER, None).unwrap()
    }

    fn words(ws: &[BigUint]) -> Option<Vec<u8>> {
        Some(ws.iter().flat_map(word_uint).collect())
    }

    fn abi_str(s: &str) -> Option<Vec<u8>> {
        let mut out = word_uint(&BigUint::from(32u8)).to_vec();
        out.extend(word_uint(&BigUint::from(s.len())));
        let mut b = s.as_bytes().to_vec();
        b.resize(s.len().div_ceil(32) * 32, 0);
        out.extend(b);
        Some(out)
    }

    fn state(
        plan: &ChainPlan,
        answer: impl Fn(&Read) -> Option<Vec<u8>>,
        code: impl Fn(&str) -> Vec<u8>,
    ) -> simulate::StateRead {
        simulate::StateRead {
            block: 100,
            hash: [7; 32],
            timestamp: 1_790_000_000,
            rpc: None,
            answers: plan.reads.iter().map(answer).collect(),
            position: None,
            accounts: plan
                .roles
                .iter()
                .map(|r| simulate::AccountState {
                    code: code(r),
                    ..simulate::AccountState::default()
                })
                .collect(),
        }
    }

    fn titles(v: &ChainView) -> Vec<&str> {
        v.findings.iter().map(|f| f.title.as_str()).collect()
    }

    fn fact<'a>(v: &'a ChainView, label: &str) -> Option<&'a str> {
        v.facts
            .iter()
            .find(|f| f.label == label)
            .map(|f| f.value.as_str())
    }

    /// P0.6 The review's Permit2 permit, its signature deadline (2026-09-21)
    /// before the time of the block read (2026-11-20): expired, said
    /// against that block, by number and UTC time.
    #[test]
    fn an_expired_permit_is_said_against_the_block_read() {
        let request: Value = serde_json::from_str(
            &std::fs::read_to_string(format!(
                "{}/src/inspect/fixtures/review/r05-permit2-single.json",
                env!("CARGO_MANIFEST_DIR")
            ))
            .unwrap(),
        )
        .unwrap();
        let plan = chain_plan(
            request["params"][1].as_str().unwrap(),
            request["params"][0].as_str().unwrap(),
            None,
        )
        .unwrap();
        let mut read = state(&plan, |_| None, |_| Vec::new());
        read.timestamp = 1_795_600_000;
        let v = chain_view(&plan, Some(&Ok(read)), None);
        let expired = v
            .findings
            .iter()
            .find(|f| f.title == "Already expired")
            .expect("expired");
        assert!(
            expired
                .detail
                .contains("(1790000000)) is before the time of block 100 (2026-11-25"),
            "{}",
            expired.detail
        );
        assert!(expired.detail.contains("UTC"));
    }

    /// P1.13 A Seaport listing: whether Seaport may move the offered NFTs,
    /// read; not approved, the order cannot be filled as it stands.
    #[test]
    fn a_listing_reads_whether_its_items_can_move() {
        let plan = plan_of("seaport_listing");
        assert!(
            plan.reads
                .iter()
                .any(|r| matches!(r, Read::NftOperator { operator, .. } if operator == "Seaport"))
        );
        let read = state(
            &plan,
            |r| match r {
                Read::NftOperator { .. } => words(&[BigUint::default()]),
                // Owned by someone else.
                Read::NftOwner { .. } => words(&[BigUint::from(0x77u8)]),
                _ => None,
            },
            |_| Vec::new(),
        );
        let v = chain_view(&plan, Some(&Ok(read)), None);
        assert!(
            titles(&v).contains(&"The order cannot be filled yet"),
            "{:?}",
            titles(&v)
        );
        assert!(titles(&v).contains(&"The offerer does not own an offered item"));
        assert!(v.answered.iter().any(|a| a == "Whether the items can move"));
    }

    #[test]
    fn a_permit2_allowance_read_on_chain() {
        let plan = plan_of("permit2_single");
        assert_eq!(plan.chain_id, 1);
        // Permit2 not approved; Permit2's nonce for the pair is 0 (current);
        // the spender has no code; USDC answers its symbol and decimals.
        let read = state(
            &plan,
            |r| match r {
                Read::Symbol(_) => abi_str("USDC"),
                Read::Decimals(_) => words(&[BigUint::from(6u8)]),
                Read::Allowance { .. } => words(&[BigUint::default()]),
                Read::Permit2Allowance { .. } => {
                    words(&[BigUint::default(), BigUint::default(), BigUint::default()])
                }
                _ => None,
            },
            |role| {
                if role == "Permit2" {
                    vec![0x60, 0x00]
                } else {
                    Vec::new()
                }
            },
        );
        let v = chain_view(&plan, Some(&Ok(read)), None);
        let t = titles(&v);
        assert!(t.contains(&"Permit2 cannot move this token yet"), "{t:?}");
        assert!(t.contains(&"The spender has no code"), "{t:?}");
        assert_eq!(fact(&v, "Permit2 nonce"), Some("current: 0"));
        assert_eq!(
            fact(&v, "Token 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"),
            Some("USDC, 6 decimals")
        );
        let token = v
            .facts
            .iter()
            .find(|f| f.label.starts_with("Token "))
            .unwrap();
        assert!(
            matches!(token.basis, Basis::Claim { .. }),
            "a token's symbol is its own claim"
        );
        assert!(
            v.findings
                .iter()
                .all(|f| matches!(f.basis, Basis::Rpc { .. }))
        );
        // The signature's deadline (2027) is after the block's time (2026).
        assert!(
            fact(&v, "The signature's deadline")
                .unwrap()
                .starts_with("about ")
        );
        let answered: Vec<&str> = v.answered.iter().map(String::as_str).collect();
        for want in [
            "Whether Permit2 may move these tokens",
            "Whether the nonces are current",
            "Which tokens these are",
        ] {
            assert!(answered.contains(&want), "{answered:?}");
        }
    }

    #[test]
    fn an_eip2612_permit_checks_its_nonce_and_domain_against_the_token() {
        let plan = plan_of("eip2612_usdc_unlimited");
        let computed = match plan
            .reads
            .iter()
            .find(|r| matches!(r, Read::DomainSeparator { .. }))
        {
            Some(Read::DomainSeparator { computed, .. }) => *computed,
            _ => panic!(),
        };
        let with = |nonce: u8, separator: [u8; 32], timestamp: u64| {
            let mut read = state(
                &plan,
                |r| match r {
                    Read::TokenNonce { .. } => words(&[BigUint::from(nonce)]),
                    Read::DomainSeparator { .. } => Some(separator.to_vec()),
                    Read::Allowance { .. } => words(&[BigUint::from(5u8)]),
                    _ => None,
                },
                |_| vec![0x60],
            );
            read.timestamp = timestamp;
            chain_view(&plan, Some(&Ok(read)), None)
        };
        let v = with(0, computed, 1_790_000_000);
        assert!(fact(&v, "Nonce").unwrap().starts_with("current"));
        assert!(fact(&v, "Domain").unwrap().starts_with("matches"));
        assert!(
            fact(&v, "Current allowance to the spender")
                .unwrap()
                .starts_with("5 (raw units)")
        );

        let v = with(1, [9; 32], 1_900_000_000);
        let t = titles(&v);
        for want in [
            "The nonce is already used",
            "The contract's domain differs",
            "Already expired",
        ] {
            assert!(t.contains(&want), "{t:?}");
        }
    }

    #[test]
    fn a_safe_transaction_read_on_chain() {
        let plan = plan_of("safe_change_threshold");
        let mut owners = word_uint(&BigUint::from(32u8)).to_vec();
        owners.extend(word_uint(&BigUint::from(1u8)));
        owners.extend(word_address([0x22; 20]));
        let read = state(
            &plan,
            |r| match r {
                Read::SafeOwners => Some(owners.clone()),
                Read::SafeThreshold => words(&[BigUint::from(1u8)]),
                Read::SafeNonce { .. } => words(&[BigUint::from(9u8)]),
                Read::SafeVersion => abi_str("1.4.1"),
                _ => None,
            },
            |role| {
                if role == "The Safe" {
                    vec![0x60]
                } else {
                    [vec![0xef, 0x01, 0x00], vec![0x44; 20]].concat()
                }
            },
        );
        let v = chain_view(&plan, Some(&Ok(read)), None);
        let t = titles(&v);
        assert!(t.contains(&"The signer is not an owner"), "{t:?}");
        assert!(t.contains(&"The nonce is already used"), "{t:?}");
        assert_eq!(fact(&v, "Safe version"), Some("1.4.1"));
        assert!(t.contains(&"No domain separator answered"));
    }

    #[test]
    fn a_failed_read_shows_nothing_but_why() {
        let plan = plan_of("permit2_single");
        let v = chain_view(
            &plan,
            Some(&Err("the latest block could not be read: down".into())),
            None,
        );
        assert!(v.facts.is_empty());
        assert_eq!(titles(&v), ["The chain could not be read"]);
        assert!(matches!(v.findings[0].basis, Basis::Inconclusive { .. }));
        let pending = chain_view(&plan, None, Some("Reading…".into()));
        assert!(matches!(
            pending.status,
            super::super::contracts::SectionStatus::Pending { .. }
        ));
    }

    #[test]
    fn selectors_are_computed_from_signatures() {
        // Spot checks against selectors as published (ERC-20, Safe).
        assert_eq!(
            value::hex(&selector("allowance(address,address)")),
            "0xdd62ed3e"
        );
        assert_eq!(value::hex(&selector("getOwners()")), "0xa0e67e2b");
        assert_eq!(
            value::hex(&selector("changeThreshold(uint256)")),
            "0x694e80c3"
        );
    }

    #[test]
    fn amounts_are_scaled_by_reported_decimals() {
        assert_eq!(scaled(&BigUint::from(1_500_000u32), 6), "1.5");
        assert_eq!(scaled(&BigUint::from(5u8), 6), "0.000005");
        assert_eq!(scaled(&BigUint::from(1_000_000u32), 6), "1");
        assert_eq!(scaled(&BigUint::from(7u8), 0), "7");
    }

    #[test]
    fn dates_are_utc_and_proleptic_gregorian() {
        assert_eq!(utc(0), "1970-01-01 00:00:00 UTC");
        assert_eq!(utc(951_782_400), "2000-02-29 00:00:00 UTC");
        assert_eq!(utc(1_700_000_000), "2023-11-14 22:13:20 UTC");
        assert_eq!(utc(4_102_444_799), "2099-12-31 23:59:59 UTC");
        assert_eq!(utc(253_402_300_799), "9999-12-31 23:59:59 UTC");
    }
}

/// Every format recognized was checked on chain: its typehash (or type
/// string) found in the deployed code of a contract that verifies it
/// (`fixtures/typehashes.json`, from `rust/tools/sim-replay/typehashes.mjs`).
#[cfg(test)]
mod on_chain {
    use super::*;

    #[test]
    fn every_recognized_format_was_found_in_deployed_code() {
        let checked: Value =
            serde_json::from_str(include_str!("fixtures/typehashes.json")).unwrap();
        let found: Vec<(&str, &str)> = checked["results"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|r| !r["found"].is_null())
            .map(|r| (r["type"].as_str().unwrap(), r["contract"].as_str().unwrap()))
            .collect();
        let permit2 = |head: &str, tail: &str| format!("{head}{tail}");
        for t in [
            EIP2612.to_owned(),
            DAI.to_owned(),
            permit2(
                "PermitSingle(PermitDetails details,address spender,uint256 sigDeadline)",
                PERMIT_DETAILS,
            ),
            permit2(
                "PermitBatch(PermitDetails[] details,address spender,uint256 sigDeadline)",
                PERMIT_DETAILS,
            ),
            permit2(
                "PermitTransferFrom(TokenPermissions permitted,address spender,uint256 nonce,uint256 deadline)",
                TOKEN_PERMISSIONS,
            ),
            permit2(
                "PermitBatchTransferFrom(TokenPermissions[] permitted,address spender,uint256 nonce,uint256 deadline)",
                TOKEN_PERMISSIONS,
            ),
            WITNESS_STUB.to_owned(),
            SAFE_TX.to_owned(),
            SEAPORT.to_owned(),
            COW.to_owned(),
            ONEINCH.to_owned(),
        ] {
            assert!(
                found.iter().any(|(ty, _)| *ty == t),
                "not checked on chain: {t}"
            );
            // And each is recognized as a format (the stub by prefix).
            if t != WITNESS_STUB {
                assert!(Format::of(&t).is_some(), "{t}");
            }
        }
        // The canonical addresses used are the ones checked.
        for (address, contract) in [
            (PERMIT2, "Permit2"),
            (SEAPORT_16, "Seaport 1.6"),
            (SEAPORT_15, "Seaport 1.5"),
            (SEAPORT_14, "Seaport 1.4"),
            (SEAPORT_11, "Seaport 1.1"),
            (COW_SETTLEMENT, "CoW GPv2Settlement"),
            (ONEINCH_ROUTER, "1inch AggregationRouterV6"),
        ] {
            assert!(
                checked["results"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .any(|r| r["contract"] == contract
                        && r["address"]
                            .as_str()
                            .is_some_and(|a| a.eq_ignore_ascii_case(address))),
                "{contract} {address}"
            );
        }
    }
}

/// What one of Safe's own libraries does when a Safe DELEGATECALLs it, as
/// it is published to be used; `None` for a contract not meant for it.
fn library_role(name: &str) -> Option<&'static str> {
    Some(match name {
        "MultiSendCallOnly" => {
            "runs the batch's calls one after another, each from the Safe, and refuses the whole batch if any of \
             them is a DELEGATECALL"
        }
        "MultiSend" => "runs the batch's calls one after another, each from the Safe",
        "SignMessageLib" => {
            "marks a message as signed by the Safe (for EIP-1271 checks), in the Safe's storage"
        }
        "CreateCall" => "deploys a contract, with the Safe as its deployer",
        "SafeMigration" => {
            "switches the Safe to another published Safe singleton, and may set its fallback handler"
        }
        "SafeToL2Migration" => "switches the Safe to the L2 version of its singleton",
        _ => return None,
    })
}

/// MultiSend's packed calls in `data` (a `multiSend(bytes)` call): each
/// call's operation and target; `None` if it is not one.
/// One MultiSend call: operation, target, selector.
type Packed = (u8, [u8; 20], Option<[u8; 4]>);

/// One MultiSend call, whole: operation, target, value (wei), data.
pub(crate) type BatchCall = (u8, [u8; 20], BigUint, Vec<u8>);

/// The calls of a `multiSend(bytes)` batch, as packed: `None` when the data
/// is not one (or does not decode exactly).
pub(crate) fn multisend_calls(data: &[u8]) -> Option<Vec<BatchCall>> {
    if data.get(..4)? != [0x8d, 0x80, 0xff, 0x0a] {
        return None;
    }
    let word = |at: usize| -> Option<usize> {
        let w = data.get(4 + at..4 + at + 32)?;
        if w[..24].iter().any(|b| *b != 0) {
            return None;
        }
        usize::try_from(u64::from_be_bytes(w[24..].try_into().ok()?)).ok()
    };
    let offset = word(0)?;
    let length = word(offset)?;
    let packed = data.get(4 + offset + 32..4 + offset + 32 + length)?;
    let mut out = Vec::new();
    let mut at = 0;
    while at < packed.len() {
        let head = packed.get(at..at + 85)?;
        let n = usize::try_from(BigUint::from_bytes_be(&head[53..85])).ok()?;
        let body = packed.get(at + 85..at + 85 + n)?;
        out.push((
            head[0],
            head[1..21].try_into().ok()?,
            BigUint::from_bytes_be(&head[21..53]),
            body.to_vec(),
        ));
        at += 85 + n;
    }
    Some(out)
}

/// A batch call as the grant's row states it: how, to whom, with how much
/// ETH, and what its data grants or sends, as the permission scan reads it.
fn batch_row(
    k: usize,
    (op, to, value_wei, data): &BatchCall,
    safe: Option<[u8; 20]>,
    coin: &str,
) -> Fact {
    let mut text = format!(
        "{} to {}{}",
        if *op == 1 { "DELEGATECALL" } else { "CALL" },
        value::hex(to),
        if *value_wei > BigUint::default() {
            format!(
                ", {} {coin} ({value_wei} wei)",
                value::with_decimals(&num_bigint::BigInt::from(value_wei.clone()), 18)
            )
        } else {
            String::new()
        }
    );
    if data.is_empty() {
        text.push_str(", no data");
    } else {
        text.push_str(&format!(
            ", {} bytes of data (selector {})",
            data.len(),
            value::hex(&data[..data.len().min(4)])
        ));
        if *op == 1 {
            // Run as the Safe: the target's own code decides, whatever a
            // token's ABI names its selector.
            text.push_str(&format!(
                ": {}'s code runs as the Safe itself (DELEGATECALL), with full control of its storage and assets; \
                 what its selector names in a token's ABI does not apply",
                value::hex(to)
            ));
        } else {
            let scan = super::permissions::scan(*to, data, safe);
            for f in scan.risks.iter().chain(&scan.effects) {
                text.push_str(&format!(": {}", f.detail));
            }
        }
    }
    row(format!("Batch call {}", k + 1), text)
}

fn multisend_ops(data: &[u8]) -> Option<Vec<Packed>> {
    if data.get(..4) != Some(&[0x8d, 0x80, 0xff, 0x0a][..]) {
        return None;
    }
    let word = |at: usize| -> Option<usize> {
        let w = data.get(4 + at..4 + at + 32)?;
        if w[..24].iter().any(|b| *b != 0) {
            return None;
        }
        usize::try_from(u64::from_be_bytes(w[24..].try_into().ok()?)).ok()
    };
    let offset = word(0)?;
    let length = word(offset)?;
    let packed = data.get(4 + offset + 32..4 + offset + 32 + length)?;
    let mut out = Vec::new();
    let mut at = 0;
    while at < packed.len() {
        let head = packed.get(at..at + 85)?;
        let n = usize::try_from(BigUint::from_bytes_be(&head[53..85])).ok()?;
        let selector = (n >= 4)
            .then(|| packed.get(at + 85..at + 89).and_then(|s| s.try_into().ok()))
            .flatten();
        out.push((head[0], head[1..21].try_into().ok()?, selector));
        at += 85 + n;
        if at > packed.len() {
            return None;
        }
    }
    Some(out)
}

/// A SafeTx DELEGATECALLing one of Safe's own libraries, recognized by its
/// code read on chain: the request-only "DELEGATECALL" risk becomes an
/// effect saying which library it is and what it does. Not for a MultiSend
/// whose batch itself holds a DELEGATECALL (that code is not identified),
/// nor before the chain has answered.
pub(crate) fn explain_library(
    sig: &mut SignatureSection,
    plan: &ChainPlan,
    read: &simulate::StateRead,
    call: &SafeCall,
) {
    if !call.delegate {
        return;
    }
    let Some(code) = plan
        .roles
        .iter()
        .position(|r| r == "The call's target")
        .and_then(|i| read.accounts.get(i))
        .map(|a| &a.code)
    else {
        return;
    };
    let Some(d) = super::safe_deployments::by_code(code) else {
        return;
    };
    let Some(role) = library_role(d.name) else {
        return;
    };
    let mut detail = format!(
        "The target's code is {} (its hash is the one safe-deployments publishes): a library Safe publishes to be \
         DELEGATECALLed, which {role}. It runs as the Safe, so what it does is done by the Safe itself.",
        d.describe()
    );
    if d.name == "MultiSend" || d.name == "MultiSendCallOnly" {
        let Some(ops) = multisend_ops(&call.data) else {
            return;
        };
        if d.name == "MultiSend" && ops.iter().any(|(op, ..)| *op == 1) {
            // A DELEGATECALL inside the batch runs code not identified here.
            return;
        }
        detail.push_str(&format!(
            " The batch holds {} call{}, none a DELEGATECALL; the simulation shows what they do.",
            ops.len(),
            if ops.len() == 1 { "" } else { "s" }
        ));
        // Calls in the batch to the Safe's own management, as if direct.
        let mut names: Vec<&str> = Vec::new();
        for (_, target, selector) in &ops {
            if *target != call.safe {
                continue;
            }
            if let Some(name) = selector.and_then(|sel| {
                SAFE_SELF_CALLS
                    .iter()
                    .find(|f| keccak(f.as_bytes())[..4] == sel)
            }) && !names.contains(name)
            {
                names.push(name);
            }
        }
        if !names.is_empty()
            && !sig
                .risks
                .iter()
                .any(|r| r.title == "Changes the Safe itself")
        {
            sig.risks.push(Finding {
                title: "Changes the Safe itself".into(),
                detail: format!(
                    "{} in the batch {} to the Safe's own {}: {} who controls the Safe or what can act for it.",
                    if names.len() == 1 { "A call" } else { "Calls" },
                    if names.len() == 1 { "is" } else { "are" },
                    names.join(", "),
                    if names.len() == 1 { "it changes" } else { "they change" }
                ),
                basis: signed(),
                typed: None,
            });
        }
    }
    let before = sig.risks.len();
    sig.risks.retain(|r| r.title != "DELEGATECALL");
    if sig.risks.len() == before {
        return;
    }
    sig.effects.push(Finding {
        title: format!("DELEGATECALL to {}", d.describe()),
        detail,
        basis: Basis::verified(
            "the target's code, read on chain, hashed here and found among Safe's published deployments \
             (safe-deployments, each checked against mainnet); the call's operation read from the signed message",
        ),
        typed: None,
    });
}
