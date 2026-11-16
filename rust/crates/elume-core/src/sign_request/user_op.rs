//! ERC-4337 user operations, by every route they arrive:
//!
//! - `eth_sendUserOperation [userOp, entryPoint]`: the bundler RPC, in the
//!   v0.6 shape (`initCode`, `paymasterAndData`) or the v0.7+ shape
//!   (`factory`/`factoryData`, `paymaster`/`paymasterData`);
//! - EIP-712 `PackedUserOperation` under domain `ERC4337`: how EntryPoint
//!   v0.8 and later have the account owner sign;
//! - EIP-712 `SafeOp`: Safe's 4337 module, with the EntryPoint in the message.
//!
//! (Before v0.8 most accounts sign the bare userOpHash with `personal_sign`,
//! which is indistinguishable from any other 32-byte hash: `Note::LooksLikeHash`.)

use serde_json::{Map, Value};

use super::hex::{
    address, address_str, as_object, byte_len, bytes, field, invalid, opt_address,
    opt_nonempty_bytes, quantity, selector,
};
use super::{ClassifyError, EntryPointVersion, TypedData, UserOpSource, UserOperation};

/// The canonical EntryPoint deployments (same address on every chain).
pub const ENTRY_POINTS: [(&str, EntryPointVersion); 4] = [
    (
        "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789",
        EntryPointVersion::V06,
    ),
    (
        "0x0000000071727de22e5e9d8baf0edac6f37da032",
        EntryPointVersion::V07,
    ),
    (
        "0x4337084d9e255ff0702461cf8895ce9e3b5ff108",
        EntryPointVersion::V08,
    ),
    (
        "0x433709009b8330fda32311df1c2afa402ed8d009",
        EntryPointVersion::V09,
    ),
];

/// The version of a known EntryPoint, for any capitalization of its address.
#[must_use]
pub fn entry_point_version(address: &str) -> Option<EntryPointVersion> {
    let address = address_str(address)?;
    ENTRY_POINTS
        .iter()
        .find(|(known, _)| *known == address)
        .map(|(_, version)| *version)
}

pub(super) fn parse_bundler(params: &[Value]) -> Result<UserOperation, ClassifyError> {
    let [op, entry_point, ..] = params else {
        return Err(invalid("expected [userOperation, entryPoint]"));
    };
    let op = as_object(op, "the user operation")?;
    let entry_point = address(entry_point, "the entryPoint")?;
    let version = entry_point_version(&entry_point);

    let v06_shape = op.contains_key("initCode") || op.contains_key("paymasterAndData");
    match version {
        Some(EntryPointVersion::V06) if !v06_shape => {
            return Err(invalid("a v0.7+ shaped user operation for EntryPoint v0.6"));
        }
        Some(v) if v != EntryPointVersion::V06 && v06_shape => {
            return Err(invalid(
                "a v0.6 shaped user operation for a v0.7+ EntryPoint",
            ));
        }
        _ => {}
    }

    let (init, paymaster) = if v06_shape {
        (
            Init::of(opt_nonempty_bytes(op, "initCode")?)?,
            paymaster_of(opt_nonempty_bytes(op, "paymasterAndData")?)?,
        )
    } else {
        let factory = opt_address(op, "factory")?;
        let data = opt_nonempty_bytes(op, "factoryData")?;
        (
            Init::new(factory.map(|f| (f, data.unwrap_or_else(|| "0x".into())))),
            opt_address(op, "paymaster")?,
        )
    };

    let call_data = required_bytes(op, "callData")?;
    Ok(UserOperation {
        source: UserOpSource::Bundler,
        entry_point: Some(entry_point),
        entry_point_version: version,
        sender: required_address(op, "sender")?,
        nonce: required_quantity(op, "nonce")?,
        selector: selector(&call_data),
        call_data,
        deploys_account: init.deploys,
        factory: init.factory,
        factory_data: init.data,
        eip7702_marker: init.marker,
        paymaster,
        chain_id: None,
    })
}

/// `Some` when the typed data is a user operation in one of the known forms.
pub(super) fn from_typed_data(
    typed: &TypedData,
    message: &Map<String, Value>,
) -> Result<Option<UserOperation>, ClassifyError> {
    let domain = typed.domain.clone().unwrap_or_default();
    let (sender_key, entry_point) = match typed.primary_type.as_deref() {
        // EntryPoint v0.8+: the EntryPoint is the verifying contract.
        Some("PackedUserOperation") if domain.name.as_deref() == Some("ERC4337") => (
            "sender",
            Some(domain.verifying_contract.clone().ok_or_else(|| {
                invalid("a PackedUserOperation domain needs `verifyingContract`")
            })?),
        ),
        // Safe4337Module: the verifying contract is the module, the EntryPoint is in the message.
        Some("SafeOp") if message.contains_key("safe") && message.contains_key("entryPoint") => {
            ("safe", opt_address(message, "entryPoint")?)
        }
        _ => return Ok(None),
    };

    let call_data = required_bytes(message, "callData")?;
    let init = Init::of(opt_nonempty_bytes(message, "initCode")?)?;
    Ok(Some(UserOperation {
        entry_point_version: entry_point.as_deref().and_then(entry_point_version),
        entry_point,
        sender: required_address(message, sender_key)?,
        nonce: required_quantity(message, "nonce")?,
        selector: selector(&call_data),
        call_data,
        deploys_account: init.deploys,
        factory: init.factory,
        factory_data: init.data,
        eip7702_marker: init.marker,
        paymaster: paymaster_of(opt_nonempty_bytes(message, "paymasterAndData")?)?,
        chain_id: domain.chain_id,
        source: UserOpSource::TypedData(typed.clone()),
    }))
}

/// EntryPoint v0.8+: `initCode` starting with this marks an EIP-7702
/// sender (no deployment). The constant is in v0.8's and v0.9's deployed
/// code on Ethereum mainnet (checked November 2026), not in v0.6's or v0.7's.
const EIP7702_MARKER: &str = "0x7702000000000000000000000000000000000000";

/// What `initCode` (or `factory` and `factoryData`) asks of the EntryPoint.
struct Init {
    deploys: bool,
    factory: Option<String>,
    data: Option<String>,
    marker: bool,
}

impl Init {
    fn new(factory: Option<(String, String)>) -> Self {
        let marker = factory.as_ref().is_some_and(|(f, _)| f == EIP7702_MARKER);
        let (factory, data) = factory.unzip();
        Self {
            deploys: factory.is_some() && !marker,
            factory,
            data,
            marker,
        }
    }

    /// `initCode`: the factory's address, then the data it is called with.
    fn of(init_code: Option<String>) -> Result<Self, ClassifyError> {
        let split = init_code
            .map(|hex| {
                if byte_len(&hex) < 20 {
                    Err(invalid("`initCode` is shorter than a factory address"))
                } else {
                    Ok((hex[..42].to_owned(), format!("0x{}", &hex[42..])))
                }
            })
            .transpose()?;
        Ok(Self::new(split))
    }
}

/// `paymasterAndData` starts with the paymaster's address.
fn paymaster_of(paymaster_and_data: Option<String>) -> Result<Option<String>, ClassifyError> {
    paymaster_and_data
        .map(|hex| {
            if byte_len(&hex) < 20 {
                Err(invalid("`paymasterAndData` is shorter than an address"))
            } else {
                Ok(hex[..42].to_owned())
            }
        })
        .transpose()
}

fn required<'a>(object: &'a Map<String, Value>, key: &str) -> Result<&'a Value, ClassifyError> {
    field(object, key).ok_or_else(|| invalid(format!("the user operation has no `{key}`")))
}

fn required_address(object: &Map<String, Value>, key: &str) -> Result<String, ClassifyError> {
    address(required(object, key)?, key)
}

fn required_bytes(object: &Map<String, Value>, key: &str) -> Result<String, ClassifyError> {
    bytes(required(object, key)?, key)
}

fn required_quantity(object: &Map<String, Value>, key: &str) -> Result<String, ClassifyError> {
    quantity(required(object, key)?, key)
}
