//! Uniswap Universal Router: `execute(bytes commands, bytes[] inputs[, uint256
//! deadline])`. Each command byte names an action and its input's layout;
//! the tables follow Uniswap's `Commands.sol` (v1.6.0 and main), the
//! dispatchers' `abi.decode` equivalents, and v4-periphery's `Actions.sol`.
//!
//! The versions disagree, so the version decides what is read:
//! - the command type is `command & 0x3f` in v1, `& 0x7f` since v2;
//! - 0x07 is a placeholder in v1, PAY_PORTION_FULL_PRECISION since v2;
//! - 0x10–0x20 are NFT-marketplace commands in v1, V4 and position-manager
//!   commands since v2.
//!
//! The version comes from the verified ABI (v2 has `poolManager()`); when it is
//! unknown, only the commands both versions share are interpreted.

use num_bigint::BigUint;

use super::MAX_DEPTH;
use crate::calldata::{self, Decoded, Function, Value};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Version {
    /// v2 or later: V4 commands, `0x7f` type mask.
    V2,
    /// Not established: only the commands every version shares.
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Plan {
    pub commands: Vec<Command>,
    /// What makes the router revert, or what is not interpreted.
    pub problems: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Command {
    /// The command byte as given.
    pub byte: u8,
    pub name: Option<&'static str>,
    /// FLAG_ALLOW_REVERT: a failure of this command does not revert the plan.
    pub allow_revert: bool,
    pub input: Input,
    /// What the decoded values mean to the router (recipient flags, routes…).
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Input {
    Args {
        function: Function,
        decoded: Decoded,
    },
    SubPlan(Plan),
    /// V4_SWAP: the actions, by name; their parameters are not decoded.
    Actions(Vec<String>),
    /// Calldata the router sends to its position manager (an address fixed in
    /// its code, not in the request).
    PositionManagerCall(Vec<u8>),
    NotInterpreted(String),
    Malformed(String),
}

/// MSG_SENDER and ADDRESS_THIS (both versions).
const MSG_SENDER: [u8; 20] = address_of(1);
const ADDRESS_THIS: [u8; 20] = address_of(2);

const fn address_of(n: u8) -> [u8; 20] {
    let mut a = [0u8; 20];
    a[19] = n;
    a
}

/// The plan of a Universal Router `execute`, when the contract is one.
#[must_use]
pub fn from_execute(
    function: &Function,
    values: &[Value],
    contract: Option<&str>,
    version: Version,
) -> Option<Plan> {
    let signature = function.signature();
    if contract != Some("UniversalRouter")
        || !(signature == "execute(bytes,bytes[],uint256)" || signature == "execute(bytes,bytes[])")
    {
        return None;
    }
    let (Some(Value::Bytes(commands)), Some(Value::Array(inputs))) =
        (values.first(), values.get(1))
    else {
        return Some(Plan {
            commands: Vec::new(),
            problems: vec!["the commands or inputs are malformed".into()],
        });
    };
    let inputs: Vec<Vec<u8>> = inputs
        .iter()
        .map(|v| match v {
            Value::Bytes(b) => b.clone(),
            _ => Vec::new(),
        })
        .collect();
    Some(plan(commands, &inputs, version, 0))
}

/// The version an ABI shows, from its function names.
#[must_use]
pub fn version_of<'a>(function_names: impl IntoIterator<Item = &'a str>) -> Version {
    if function_names.into_iter().any(|n| n == "poolManager") {
        Version::V2
    } else {
        Version::Unknown
    }
}

#[must_use]
pub fn plan(commands: &[u8], inputs: &[Vec<u8>], version: Version, depth: u32) -> Plan {
    let mut problems = Vec::new();
    if commands.len() != inputs.len() {
        problems.push(format!(
            "{} commands but {} inputs: the router reverts (LengthMismatch)",
            commands.len(),
            inputs.len()
        ));
    }
    let commands = commands
        .iter()
        .zip(inputs)
        .map(|(byte, input)| command(*byte, input, version, depth))
        .collect();
    Plan { commands, problems }
}

fn command(byte: u8, input: &[u8], version: Version, depth: u32) -> Command {
    let allow_revert = byte & 0x80 != 0;
    let mut out = Command {
        byte,
        name: None,
        allow_revert,
        input: Input::NotInterpreted(String::new()),
        notes: Vec::new(),
    };
    let code = match version {
        Version::V2 => byte & 0x7f,
        Version::Unknown if byte & 0x40 != 0 => {
            out.input = Input::NotInterpreted(
                "a command code above 0x3f reads differently by router version, which is not established".into(),
            );
            return out;
        }
        Version::Unknown => byte & 0x3f,
    };
    let shared = |name: &'static str, layouts: &[&'static str]| {
        (Some(name), Spec::Layouts(layouts.to_vec()))
    };
    let (name, spec) = match code {
        0x00 => shared(
            "V3_SWAP_EXACT_IN",
            &[
                "i(address recipient,uint256 amountIn,uint256 amountOutMin,bytes path,bool payerIsUser)",
                "i(address recipient,uint256 amountIn,uint256 amountOutMin,bytes path,bool payerIsUser,uint256[])",
            ],
        ),
        0x01 => shared(
            "V3_SWAP_EXACT_OUT",
            &[
                "i(address recipient,uint256 amountOut,uint256 amountInMax,bytes path,bool payerIsUser)",
                "i(address recipient,uint256 amountOut,uint256 amountInMax,bytes path,bool payerIsUser,uint256[])",
            ],
        ),
        0x02 => shared(
            "PERMIT2_TRANSFER_FROM",
            &["i(address token,address recipient,uint160 amount)"],
        ),
        0x03 => shared(
            "PERMIT2_PERMIT_BATCH",
            &[
                "i(((address token,uint160 amount,uint48 expiration,uint48 nonce)[] details,address spender,uint256 sigDeadline) permitBatch,bytes signature)",
            ],
        ),
        0x04 => shared(
            "SWEEP",
            &["i(address token,address recipient,uint256 amountMin)"],
        ),
        0x05 => shared(
            "TRANSFER",
            &["i(address token,address recipient,uint256 value)"],
        ),
        0x06 => shared(
            "PAY_PORTION",
            &["i(address token,address recipient,uint256 bips)"],
        ),
        0x07 if version == Version::V2 => shared(
            "PAY_PORTION_FULL_PRECISION",
            &["i(address token,address recipient,uint256 portion)"],
        ),
        0x08 => shared(
            "V2_SWAP_EXACT_IN",
            &[
                "i(address recipient,uint256 amountIn,uint256 amountOutMin,address[] path,bool payerIsUser)",
                "i(address recipient,uint256 amountIn,uint256 amountOutMin,address[] path,bool payerIsUser,uint256[])",
            ],
        ),
        0x09 => shared(
            "V2_SWAP_EXACT_OUT",
            &[
                "i(address recipient,uint256 amountOut,uint256 amountInMax,address[] path,bool payerIsUser)",
                "i(address recipient,uint256 amountOut,uint256 amountInMax,address[] path,bool payerIsUser,uint256[])",
            ],
        ),
        0x0a => shared(
            "PERMIT2_PERMIT",
            &[
                "i(((address token,uint160 amount,uint48 expiration,uint48 nonce) details,address spender,uint256 sigDeadline) permitSingle,bytes signature)",
            ],
        ),
        0x0b => shared("WRAP_ETH", &["i(address recipient,uint256 amount)"]),
        0x0c => shared("UNWRAP_WETH", &["i(address recipient,uint256 amountMin)"]),
        0x0d => shared(
            "PERMIT2_TRANSFER_FROM_BATCH",
            &["i((address from,address to,uint160 amount,address token)[] batchDetails)"],
        ),
        0x0e => shared(
            "BALANCE_CHECK_ERC20",
            &["i(address owner,address token,uint256 minBalance)"],
        ),
        0x21 => (Some("EXECUTE_SUB_PLAN"), Spec::SubPlan),
        0x10 if version == Version::V2 => (Some("V4_SWAP"), Spec::V4Actions),
        0x11 if version == Version::V2 => {
            (Some("V3_POSITION_MANAGER_PERMIT"), Spec::PositionManager)
        }
        0x12 if version == Version::V2 => (Some("V3_POSITION_MANAGER_CALL"), Spec::PositionManager),
        0x13 if version == Version::V2 => shared(
            "V4_INITIALIZE_POOL",
            &[
                "i((address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) poolKey,uint160 sqrtPriceX96)",
            ],
        ),
        0x14 if version == Version::V2 => (Some("V4_POSITION_MANAGER_CALL"), Spec::PositionManager),
        0x40 if version == Version::V2 => (
            Some("ACROSS_V4_DEPOSIT_V3"),
            Spec::Unsupported("a third-party bridge command, not interpreted here"),
        ),
        0x10..=0x20 => (
            None,
            Spec::Unsupported(
                "in router v1 an NFT-marketplace command, since v2 a V4 command; the version is not established",
            ),
        ),
        _ => (
            None,
            Spec::Unsupported("no such command: the router reverts (InvalidCommandType)"),
        ),
    };
    out.name = name;
    out.input = match spec {
        Spec::Layouts(layouts) => match args(&layouts, input) {
            Ok((function, decoded)) => {
                out.notes = notes(&function, &decoded, code);
                Input::Args { function, decoded }
            }
            Err(e) => Input::Malformed(e),
        },
        Spec::SubPlan if depth + 1 >= MAX_DEPTH => {
            Input::NotInterpreted(format!("sub-plans nest more than {MAX_DEPTH} levels deep"))
        }
        Spec::SubPlan => match args(&["i(bytes commands,bytes[] inputs)"], input) {
            Ok((_, decoded)) => match (decoded.values.first(), decoded.values.get(1)) {
                (Some(Value::Bytes(commands)), Some(Value::Array(inputs))) => {
                    let inputs: Vec<Vec<u8>> = inputs
                        .iter()
                        .map(|v| match v {
                            Value::Bytes(b) => b.clone(),
                            _ => Vec::new(),
                        })
                        .collect();
                    Input::SubPlan(plan(commands, &inputs, version, depth + 1))
                }
                _ => Input::Malformed("the sub-plan is malformed".into()),
            },
            Err(e) => Input::Malformed(e),
        },
        Spec::V4Actions => match args(&["i(bytes actions,bytes[] params)"], input) {
            Ok((_, decoded)) => match decoded.values.first() {
                Some(Value::Bytes(actions)) => {
                    Input::Actions(actions.iter().map(|a| action(*a)).collect())
                }
                _ => Input::Malformed("the actions are malformed".into()),
            },
            Err(e) => Input::Malformed(e),
        },
        Spec::PositionManager => Input::PositionManagerCall(input.to_vec()),
        Spec::Unsupported(reason) => Input::NotInterpreted(reason.into()),
    };
    out
}

enum Spec {
    Layouts(Vec<&'static str>),
    SubPlan,
    V4Actions,
    PositionManager,
    Unsupported(&'static str),
}

/// The first layout that decodes cleanly, else the first that decodes.
fn args(layouts: &[&str], input: &[u8]) -> Result<(Function, Decoded), String> {
    let mut first = None;
    let mut error = String::new();
    for layout in layouts {
        let function =
            calldata::parse_signature(layout).map_err(|e| format!("layout {layout}: {e}"))?;
        match calldata::decode(&function.params, input) {
            Ok(decoded) if decoded.anomalies.is_empty() => return Ok((function, decoded)),
            Ok(decoded) => {
                first.get_or_insert((function, decoded));
            }
            Err(e) if error.is_empty() => error = e,
            Err(_) => {}
        }
    }
    first.ok_or_else(|| format!("the input does not decode: {error}"))
}

/// v4-periphery `Actions.sol`.
fn action(code: u8) -> String {
    let name = match code {
        0x00 => "INCREASE_LIQUIDITY",
        0x01 => "DECREASE_LIQUIDITY",
        0x02 => "MINT_POSITION",
        0x03 => "BURN_POSITION",
        0x04 => "INCREASE_LIQUIDITY_FROM_DELTAS",
        0x05 => "MINT_POSITION_FROM_DELTAS",
        0x06 => "SWAP_EXACT_IN_SINGLE",
        0x07 => "SWAP_EXACT_IN",
        0x08 => "SWAP_EXACT_OUT_SINGLE",
        0x09 => "SWAP_EXACT_OUT",
        0x0a => "DONATE",
        0x0b => "SETTLE",
        0x0c => "SETTLE_ALL",
        0x0d => "SETTLE_PAIR",
        0x0e => "TAKE",
        0x0f => "TAKE_ALL",
        0x10 => "TAKE_PORTION",
        0x11 => "TAKE_PAIR",
        0x12 => "CLOSE_CURRENCY",
        0x13 => "CLEAR_OR_TAKE",
        0x14 => "SWEEP",
        0x15 => "WRAP",
        0x16 => "UNWRAP",
        0x17 => "MINT_6909",
        0x18 => "BURN_6909",
        0x19 => "UNWIND_WITH_FALLBACK",
        other => return format!("unknown action 0x{other:02x}"),
    };
    format!("{name} (0x{code:02x})")
}

/// What decoded values mean to the router.
fn notes(function: &Function, decoded: &Decoded, code: u8) -> Vec<String> {
    let mut notes = Vec::new();
    let contract_balance = BigUint::from(1u8) << 255u32;
    for (param, value) in function.params.iter().zip(&decoded.values) {
        let name = param.name.as_deref().unwrap_or_default();
        match value {
            Value::Address(a) if *a == MSG_SENDER && matches!(name, "recipient" | "to") => notes.push(format!(
                "`{name}` is address 1, the router's MSG_SENDER: the account that called the router"
            )),
            Value::Address(a) if *a == ADDRESS_THIS && matches!(name, "recipient" | "to") => notes.push(format!(
                "`{name}` is address 2, the router's ADDRESS_THIS: the router keeps it for a later command"
            )),
            Value::Uint(n) if *n == contract_balance => notes.push(format!(
                "`{name}` is CONTRACT_BALANCE: the router's whole balance of the token"
            )),
            Value::Bytes(path) if name == "path" && matches!(code, 0x00 | 0x01) => {
                notes.push(match v3_path(path) {
                    Some(route) if code == 0x01 => format!("route, from the token out back to the token in: {route}"),
                    Some(route) => format!("route: {route}"),
                    None => format!(
                        "the path is {} bytes, not a V3 path (20-byte tokens joined by 3-byte fees): the swap reverts",
                        path.len()
                    ),
                });
            }
            Value::Bool(true) if name == "payerIsUser" => {
                notes.push("paid by the caller, through Permit2".into());
            }
            Value::Bool(false) if name == "payerIsUser" => {
                notes.push("paid from what the router already holds".into());
            }
            _ => {}
        }
    }
    notes
}

/// A V3 path: token (20) [fee (3) token (20)]+.
#[must_use]
pub fn v3_path(path: &[u8]) -> Option<String> {
    if path.len() < 43 || !(path.len() - 20).is_multiple_of(23) {
        return None;
    }
    let token = |at: usize| {
        crate::clear_signing::value::checksum(&path[at..at + 20].try_into().unwrap_or([0; 20]))
    };
    let mut route = token(0);
    let mut at = 20;
    while at < path.len() {
        let fee = u32::from_be_bytes([0, path[at], path[at + 1], path[at + 2]]);
        route.push_str(&format!(
            " →(fee {}.{:04}%)→ {}",
            fee / 10_000,
            fee % 10_000,
            token(at + 3)
        ));
        at += 23;
    }
    Some(route)
}
