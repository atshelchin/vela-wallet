//! One renderer per ERC-7730 field format (`formatters.ts`).

use num_bigint::BigInt;
use num_traits::{Signed, ToPrimitive};
use serde_json::Value;

use super::{
    Embedded, MAX_DEPTH, TokenInfo, Tx, Units, UnitsSource, Warning,
    fields::Ctx,
    spec::{self, FieldSpec},
    value::{self, Arg, Resolved},
    warn,
};

#[derive(Debug, Default)]
pub(crate) struct Rendered {
    pub rendered: String,
    pub embedded: Option<Embedded>,
    pub warning: Option<Warning>,
    pub token_address: Option<String>,
    pub raw_address: Option<String>,
    pub units: Option<super::Units>,
}

fn with(rendered: String, warning: Option<Warning>) -> Rendered {
    Rendered {
        rendered,
        warning,
        ..Rendered::default()
    }
}

pub(crate) async fn render(arg: &Arg, format: &str, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    match format {
        "amount" => native_amount(arg, ctx).await,
        "tokenAmount" => token_amount(arg, field, ctx).await,
        "nftName" => nft_name(arg, field, ctx).await,
        "date" => date(arg, field, ctx).await,
        "duration" => duration(arg),
        "unit" => unit(arg, field, ctx),
        "enum" => enumeration(arg, field, ctx),
        "chainId" => chain_id(arg, ctx).await,
        "calldata" => calldata(arg, field, ctx).await,
        "addressName" => address_name(arg, field, ctx).await,
        "tokenTicker" => token_ticker(arg, field, ctx).await,
        _ => raw(arg),
    }
}

#[must_use]
pub(crate) fn render_raw(arg: &Arg) -> String {
    match arg {
        Arg::Address(a) => value::checksum(a),
        Arg::Uint(n) | Arg::Int(n) => n.to_string(),
        Arg::Bool(b) => b.to_string(),
        Arg::Str(s) => s.clone(),
        Arg::Bytes(b) => value::hex(b),
    }
}

fn raw(arg: &Arg) -> Rendered {
    Rendered {
        rendered: render_raw(arg),
        raw_address: match arg {
            Arg::Address(a) => Some(value::checksum(a)),
            _ => None,
        },
        ..Rendered::default()
    }
}

fn mismatch(arg: &Arg, expected: &str, format: &str) -> Rendered {
    with(
        render_raw(arg),
        Some(warn(
            "ARGUMENT_TYPE_MISMATCH",
            format!(
                "Format {format} expects {expected} but got {}",
                arg.type_name()
            ),
        )),
    )
}

fn number(arg: &Arg) -> Option<&BigInt> {
    arg.number()
}

async fn native_amount(arg: &Arg, ctx: &Ctx<'_>) -> Rendered {
    let Some(n) = number(arg) else {
        return mismatch(arg, "uint or int", "amount");
    };
    let chain = match ctx.chain_id {
        Some(id) => ctx.engine.external.chain(id).await,
        None => None,
    };
    match chain {
        None => with(
            render_raw(arg),
            Some(warn("UNKNOWN_CHAIN", "Chain info could not be resolved")),
        ),
        Some(chain) => Rendered {
            rendered: format!(
                "{} {}",
                value::with_decimals(n, chain.native.decimals),
                chain.native.symbol
            ),
            units: Some(units(&chain.native, UnitsSource::Chain, None, None)),
            ..Rendered::default()
        },
    }
}

fn units(
    token: &TokenInfo,
    source: UnitsSource,
    address: Option<String>,
    threshold: Option<String>,
) -> Units {
    Units {
        symbol: token.symbol.clone(),
        decimals: token.decimals,
        source,
        native: address.is_none(),
        token: address,
        threshold,
    }
}

async fn token_amount(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let Some(amount) = number(arg) else {
        return mismatch(arg, "uint or int", "tokenAmount");
    };
    let param_error = |m: &str| {
        with(
            render_raw(arg),
            Some(warn("FORMAT_PARAM_RESOLUTION_ERROR", m)),
        )
    };

    if field.either("token", "tokenPath").and_then(Value::as_str) == Some("$.metadata.token") {
        let meta = ctx.metadata.and_then(|m| m.get("token"));
        let ticker = meta.and_then(|t| spec::text(t, "ticker"));
        // Decimals a uint256 cannot have are no decimals.
        let decimals = meta
            .and_then(|t| t.get("decimals"))
            .and_then(Value::as_u64)
            .filter(|d| value::usable_decimals(*d).is_some());
        return match (ticker, decimals) {
            (Some(ticker), Some(decimals)) => {
                let token = TokenInfo {
                    name: meta
                        .and_then(|t| spec::text(t, "name"))
                        .unwrap_or_else(|| ticker.clone()),
                    symbol: ticker,
                    decimals: u32::try_from(decimals).unwrap_or(0),
                };
                let address = meta
                    .and_then(|t| t.get("address"))
                    .and_then(Value::as_str)
                    .filter(|a| value::is_address_string(a))
                    .map(str::to_ascii_lowercase);
                // A token the descriptor names by ticker alone is no native
                // coin: its contract is not stated (review 6, 16).
                let mut units = units(
                    &token,
                    UnitsSource::DescriptorMetadata,
                    address,
                    threshold_message(field, amount, ctx),
                );
                units.native = false;
                Rendered {
                    rendered: token_text(amount, &token, field, ctx),
                    units: Some(units),
                    ..Rendered::default()
                }
            }
            _ => param_error("$.metadata.token is missing required ticker or decimals"),
        };
    }

    let chain_id = match param_chain_id(field, ctx) {
        ChainParam::Absent => ctx.chain_id,
        ChainParam::Unresolved => {
            return param_error("chainId or chainIdPath param could not be resolved");
        }
        ChainParam::Value(id) => Some(id),
    };
    let Some(chain_id) = chain_id else {
        return with(
            render_raw(arg),
            Some(warn(
                "CONTAINER_MISSING_CHAIN_ID",
                "Cannot format tokenAmount without a chainId on the container",
            )),
        );
    };
    let Some(token_address) = address_param(field, "token", "tokenPath", ctx) else {
        return param_error("token or tokenPath param could not be resolved");
    };
    let checksummed = value::address(&token_address).map(|a| value::checksum(&a));

    if is_native(&token_address, field, ctx) {
        return match ctx.engine.external.chain(chain_id).await {
            None => Rendered {
                rendered: render_raw(arg),
                token_address: checksummed,
                warning: Some(warn("UNKNOWN_CHAIN", "Chain info could not be resolved")),
                ..Rendered::default()
            },
            Some(chain) => Rendered {
                rendered: token_text(amount, &chain.native, field, ctx),
                token_address: checksummed,
                units: Some(units(
                    &chain.native,
                    UnitsSource::Chain,
                    None,
                    threshold_message(field, amount, ctx),
                )),
                ..Rendered::default()
            },
        };
    }
    match ctx.engine.external.token(chain_id, &token_address).await {
        None => Rendered {
            rendered: render_raw(arg),
            token_address: checksummed,
            warning: Some(warn("UNKNOWN_TOKEN", "Token could not be resolved")),
            ..Rendered::default()
        },
        Some(token) => Rendered {
            rendered: token_text(amount, &token, field, ctx),
            token_address: checksummed,
            units: Some(units(
                &token,
                UnitsSource::Token,
                Some(token_address.clone()),
                threshold_message(field, amount, ctx),
            )),
            ..Rendered::default()
        },
    }
}

fn token_text(amount: &BigInt, token: &TokenInfo, field: &FieldSpec, ctx: &Ctx<'_>) -> String {
    match threshold_message(field, amount, ctx) {
        Some(message) => format!("{message} {}", token.symbol),
        None => format!(
            "{} {}",
            value::with_decimals(amount, token.decimals),
            token.symbol
        ),
    }
}

/// The `message` (default "Unlimited") when the amount reaches `threshold`.
fn threshold_message(field: &FieldSpec, amount: &BigInt, ctx: &Ctx<'_>) -> Option<String> {
    let spec = field.param("threshold")?;
    let message = field.param("message").unwrap_or("Unlimited").to_owned();
    let threshold = match ctx.scope.resolve(spec) {
        None => value::parse_bigint(spec),
        Some(Resolved::Arg(Arg::Uint(n) | Arg::Int(n))) => Some(n),
        Some(Resolved::Arg(Arg::Str(s))) => value::parse_bigint(&s),
        Some(Resolved::Arg(Arg::Bytes(b)) | Resolved::Slice(b)) => Some(value::unsigned(&b)),
        Some(_) => None,
    }?;
    (*amount >= threshold).then_some(message)
}

/// A constant address or a path to one, as lowercase hex.
fn address_param(field: &FieldSpec, key: &str, alt: &str, ctx: &Ctx<'_>) -> Option<String> {
    let spec = field.either(key, alt)?.as_str()?;
    if value::is_address_string(spec) {
        return Some(spec.to_ascii_lowercase());
    }
    value::to_address(ctx.scope.resolve(spec).as_ref()).map(|a| value::hex(&a))
}

/// `address` matches a candidate given as a literal or a path (`nativeCurrencyAddress`, `senderAddress`).
fn matches_candidates(address: &str, candidates: Option<&Value>, ctx: &Ctx<'_>) -> bool {
    let list: Vec<&Value> = match candidates {
        None => return false,
        Some(Value::Array(items)) => items.iter().collect(),
        Some(one) => vec![one],
    };
    list.into_iter().filter_map(Value::as_str).any(|candidate| {
        if value::is_address_string(candidate) {
            return candidate.eq_ignore_ascii_case(address);
        }
        match ctx.scope.resolve(candidate) {
            Some(Resolved::Arg(Arg::Address(a))) => value::hex(&a) == address,
            Some(Resolved::Slice(b)) => value::hex(&b) == address,
            Some(Resolved::Arg(Arg::Str(s))) => s.to_ascii_lowercase() == address,
            _ => false,
        }
    })
}

fn is_native(token: &str, field: &FieldSpec, ctx: &Ctx<'_>) -> bool {
    matches_candidates(
        token,
        field
            .params
            .get("nativeCurrencyAddress")
            .filter(|v| !is_falsy(v)),
        ctx,
    )
}

/// JavaScript falsiness of a JSON value.
fn is_falsy(v: &Value) -> bool {
    match v {
        Value::Null => true,
        Value::Bool(b) => !b,
        Value::Number(n) => n.as_f64() == Some(0.0),
        Value::String(s) => s.is_empty(),
        _ => false,
    }
}

enum ChainParam {
    Absent,
    Unresolved,
    Value(u64),
}

/// `params.chainId ?? params.chainIdPath`: a number, a numeric string, or a path.
fn param_chain_id(field: &FieldSpec, ctx: &Ctx<'_>) -> ChainParam {
    let Some(spec) = field
        .either("chainId", "chainIdPath")
        .filter(|v| !is_falsy(v))
    else {
        return ChainParam::Absent;
    };
    if let Some(n) = spec.as_u64() {
        return ChainParam::Value(n);
    }
    if let Some(s) = spec.as_str() {
        if let Some(n) = js_number(s).filter(|n| *n > 0) {
            return ChainParam::Value(n);
        }
        let resolved = match ctx.scope.resolve(s) {
            Some(Resolved::Arg(Arg::Uint(n) | Arg::Int(n))) => Some(n),
            Some(Resolved::Arg(Arg::Bytes(b)) | Resolved::Slice(b)) => Some(value::unsigned(&b)),
            _ => None,
        };
        if let Some(n) =
            resolved.filter(|n| *n <= BigInt::from(9_007_199_254_740_991_u64) && !n.is_negative())
        {
            return n.to_u64().map_or(ChainParam::Unresolved, ChainParam::Value);
        }
    }
    ChainParam::Unresolved
}

/// JavaScript's `Number(s)` when it is a non-negative integer.
fn js_number(s: &str) -> Option<u64> {
    let t = s.trim();
    if t.is_empty() {
        return None;
    }
    if let Some(hex) = t.strip_prefix("0x").or_else(|| t.strip_prefix("0X")) {
        return u64::from_str_radix(hex, 16).ok();
    }
    let f: f64 = t.parse().ok()?;
    (f.fract() == 0.0 && (0.0..=9_007_199_254_740_991.0).contains(&f)).then_some(f as u64)
}

async fn nft_name(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let Some(id) = number(arg) else {
        return mismatch(arg, "uint or int", "nftName");
    };
    let Some(chain_id) = ctx.chain_id else {
        return with(
            render_raw(arg),
            Some(warn(
                "CONTAINER_MISSING_CHAIN_ID",
                "Cannot format nftName without a chainId on the container",
            )),
        );
    };
    let Some(collection) = address_param(field, "collection", "collectionPath", ctx) else {
        return with(
            render_raw(arg),
            Some(warn(
                "FORMAT_PARAM_RESOLUTION_ERROR",
                "collection or collectionPath param could not be resolved",
            )),
        );
    };
    match ctx
        .engine
        .external
        .nft_collection(chain_id, &collection)
        .await
    {
        None => with(
            render_raw(arg),
            Some(warn(
                "UNKNOWN_NFT_COLLECTION",
                "NFT collection name could not be resolved",
            )),
        ),
        Some(name) => with(format!("{name} #{id}"), None),
    }
}

async fn date(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let Some(n) = number(arg) else {
        return mismatch(arg, "uint or int", "date");
    };
    match field.param("encoding") {
        Some("timestamp") => timestamp(n).map_or_else(
            || {
                with(
                    render_raw(arg),
                    Some(warn("UNKNOWN_ENCODING", "Failed to parse timestamp value")),
                )
            },
            |t| with(t, None),
        ),
        Some("blockheight") => {
            let Some(chain_id) = ctx.chain_id else {
                return with(
                    render_raw(arg),
                    Some(warn(
                        "CONTAINER_MISSING_CHAIN_ID",
                        "Cannot format blockheight without a chainId on the container",
                    )),
                );
            };
            match ctx.engine.external.block_timestamp(chain_id, n).await {
                None => with(
                    render_raw(arg),
                    Some(warn(
                        "UNKNOWN_BLOCK",
                        "Block timestamp could not be resolved",
                    )),
                ),
                Some(seconds) => timestamp(&BigInt::from(seconds)).map_or_else(
                    || {
                        with(
                            render_raw(arg),
                            Some(warn("UNKNOWN_ENCODING", "Failed to parse timestamp value")),
                        )
                    },
                    |t| with(t, None),
                ),
            }
        }
        other => with(
            render_raw(arg),
            Some(warn(
                "UNKNOWN_ENCODING",
                format!(
                    "Unsupported or missing encoding: {}",
                    other.unwrap_or("(none)")
                ),
            )),
        ),
    }
}

/// Seconds since 1970 as `YYYY-MM-DD HH:MM:SSZ` (UTC), within JavaScript Date's range.
fn timestamp(seconds: &BigInt) -> Option<String> {
    let s = seconds.to_i64()?;
    // JavaScript Dates reach ±8.64e15 ms.
    if s.unsigned_abs() > 8_640_000_000_000 {
        return None;
    }
    let days = s.div_euclid(86_400);
    let secs = s.rem_euclid(86_400);
    // Howard Hinnant's civil_from_days.
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    Some(format!(
        "{year}-{month:02}-{day:02} {:02}:{:02}:{:02}Z",
        secs / 3600,
        (secs % 3600) / 60,
        secs % 60
    ))
}

fn duration(arg: &Arg) -> Rendered {
    let Some(n) = number(arg) else {
        return mismatch(arg, "uint or int", "duration");
    };
    let total = n.abs();
    let hours = &total / 3600;
    let minutes = (&total % 3600) / 60;
    let seconds = &total % 60;
    with(format!("{hours:0>2}:{minutes:0>2}:{seconds:0>2}"), None)
}

fn unit(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let Some(n) = number(arg) else {
        return mismatch(arg, "uint or int", "unit");
    };
    let base = match field.param("base") {
        None => String::new(),
        Some(b) if b.starts_with("$.metadata.") => spec::metadata_value(ctx.metadata, b)
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned(),
        Some(b) => b.to_owned(),
    };
    let decimals = match field.params.get("decimals").and_then(Value::as_u64) {
        None => 0,
        Some(d) => match value::usable_decimals(d) {
            Some(d) => d,
            None => {
                return with(
                    render_raw(arg),
                    Some(warn(
                        "FORMAT_PARAM_RESOLUTION_ERROR",
                        format!("decimals {d} is more than a uint256 amount can have"),
                    )),
                );
            }
        },
    };
    let formatted = value::with_decimals(n, decimals);
    if field.params.get("prefix") != Some(&Value::Bool(true)) {
        return with(format!("{formatted}{base}"), None);
    }
    for (exponent, symbol) in [
        (24, "Y"),
        (21, "Z"),
        (18, "E"),
        (15, "P"),
        (12, "T"),
        (9, "G"),
        (6, "M"),
        (3, "k"),
    ] {
        let total = BigInt::from(10).pow(exponent + decimals);
        if *n >= total {
            return with(
                format!(
                    "{}{symbol}{base}",
                    value::with_decimals(n, decimals + exponent)
                ),
                None,
            );
        }
    }
    with(format!("{formatted}{base}"), None)
}

fn enumeration(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let key = match arg {
        Arg::Uint(n) | Arg::Int(n) => n.to_string(),
        Arg::Bool(b) => b.to_string(),
        _ => return mismatch(arg, "uint, int or bool", "enum"),
    };
    let label = field
        .param("$ref")
        .and_then(|r| spec::metadata_entry(ctx.metadata, r, &key))
        .and_then(Value::as_str);
    match label {
        Some(label) => with(label.to_owned(), None),
        None => with(
            render_raw(arg),
            Some(warn(
                "FORMAT_PARAM_RESOLUTION_ERROR",
                "Enum label could not be resolved",
            )),
        ),
    }
}

async fn chain_id(arg: &Arg, ctx: &Ctx<'_>) -> Rendered {
    let Some(n) = number(arg) else {
        return mismatch(arg, "uint or int", "chainId");
    };
    let chain = match n.to_u64() {
        Some(id) => ctx.engine.external.chain(id).await,
        None => None,
    };
    match chain {
        None => with(
            render_raw(arg),
            Some(warn("UNKNOWN_CHAIN", "Chain info could not be resolved")),
        ),
        Some(chain) => with(chain.name, None),
    }
}

async fn calldata(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let Arg::Bytes(bytes) = arg else {
        return mismatch(arg, "bytes", "calldata");
    };
    let param_error = |m: &str| {
        with(
            render_raw(arg),
            Some(warn("FORMAT_PARAM_RESOLUTION_ERROR", m)),
        )
    };
    let Some(callee) = address_param(field, "callee", "calleePath", ctx) else {
        return param_error("callee or calleePath param could not be resolved");
    };
    let chain_id = match param_chain_id(field, ctx) {
        ChainParam::Absent => ctx.chain_id,
        ChainParam::Unresolved => {
            return param_error("chainId or chainIdPath param could not be resolved");
        }
        ChainParam::Value(id) => Some(id),
    };
    let Some(chain_id) = chain_id else {
        return with(
            render_raw(arg),
            Some(warn(
                "CONTAINER_MISSING_CHAIN_ID",
                "Cannot format embedded calldata without a chainId on the container",
            )),
        );
    };
    if ctx.depth + 1 > MAX_DEPTH {
        return with(
            render_raw(arg),
            Some(warn(
                "EMBEDDED_CALLDATA_NOT_SUPPORTED",
                format!("Embedded calldata nested deeper than {MAX_DEPTH} levels is not followed"),
            )),
        );
    }

    let selector = selector_param(field, ctx);
    let data: Vec<u8> = match &selector {
        Some(s) => s.iter().chain(bytes.iter()).copied().collect(),
        None => bytes.clone(),
    };
    let amount = amount_param(field, ctx);
    let spender = address_param(field, "spender", "spenderPath", ctx);
    let tx = Tx {
        chain_id,
        to: callee.clone(),
        data: data.clone(),
        value: amount,
        from: spender,
    };
    let (display, _) = ctx.engine.format_at(&tx, ctx.depth + 1).await;
    Rendered {
        rendered: value::hex(&data),
        embedded: Some(Embedded {
            display,
            callee: value::address(&callee).map(|a| value::checksum(&a)),
            chain_id: (Some(chain_id) != ctx.chain_id).then_some(chain_id),
        }),
        ..Rendered::default()
    }
}

fn selector_param(field: &FieldSpec, ctx: &Ctx<'_>) -> Option<Vec<u8>> {
    let spec = field.either("selector", "selectorPath")?.as_str()?;
    if spec.starts_with("0x") && spec.len() == 10 {
        return value::decode_hex(spec);
    }
    match ctx.scope.resolve(spec)? {
        Resolved::Arg(Arg::Bytes(b)) | Resolved::Slice(b) => Some(b.into_iter().take(4).collect()),
        _ => None,
    }
}

fn amount_param(field: &FieldSpec, ctx: &Ctx<'_>) -> Option<BigInt> {
    let spec = field.either("amount", "amountPath")?.as_str()?;
    match ctx.scope.resolve(spec) {
        None => value::parse_bigint(spec),
        Some(Resolved::Arg(Arg::Uint(n) | Arg::Int(n))) => Some(n),
        Some(Resolved::Arg(Arg::Str(s))) => value::parse_bigint(&s),
        Some(Resolved::Arg(Arg::Bytes(b)) | Resolved::Slice(b)) => Some(value::unsigned(&b)),
        Some(_) => None,
    }
}

async fn address_name(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let Arg::Address(address) = arg else {
        return mismatch(arg, "address", "addressName");
    };
    let checksummed = value::checksum(address);
    let lower = checksummed.to_ascii_lowercase();

    if matches_candidates(
        &lower,
        field.params.get("senderAddress").filter(|v| !is_falsy(v)),
        ctx,
    ) {
        let sender = match ctx.scope.resolve("@.from") {
            Some(Resolved::Arg(Arg::Address(from))) => value::checksum(&from),
            _ => checksummed,
        };
        return Rendered {
            rendered: "Sender".into(),
            raw_address: Some(sender),
            ..Rendered::default()
        };
    }

    let strings = |key: &str| -> Option<Vec<String>> {
        field.params.get(key).and_then(Value::as_array).map(|a| {
            a.iter()
                .filter_map(Value::as_str)
                .map(str::to_owned)
                .collect()
        })
    };
    let types = strings("types");
    let sources = strings("sources");
    let try_source = |s: &str| {
        sources
            .as_ref()
            .is_none_or(|list| list.iter().any(|x| x == s))
    };
    let accepted = types.clone().unwrap_or_default();
    let type_warning = (!accepted.is_empty()).then(|| {
        warn(
            "ADDRESS_TYPE_MISMATCH",
            format!(
                "Resolved address type does not match expected types [{}]",
                accepted.join(", ")
            ),
        )
    });

    for (source, lookup) in [("local", true), ("ens", false)] {
        if !try_source(source) {
            continue;
        }
        let found = if lookup {
            ctx.engine.external.local_name(&lower, &accepted).await
        } else {
            ctx.engine.external.ens_name(&lower, &accepted).await
        };
        if let Some(name) = found {
            return Rendered {
                rendered: name.name,
                raw_address: Some(checksummed),
                warning: if name.type_match { None } else { type_warning },
                ..Rendered::default()
            };
        }
    }
    Rendered {
        rendered: checksummed.clone(),
        raw_address: Some(checksummed),
        warning: Some(warn(
            "UNKNOWN_ADDRESS",
            "Address name could not be resolved",
        )),
        ..Rendered::default()
    }
}

async fn token_ticker(arg: &Arg, field: &FieldSpec, ctx: &Ctx<'_>) -> Rendered {
    let Arg::Address(address) = arg else {
        return mismatch(arg, "address", "tokenTicker");
    };
    let chain_id = match param_chain_id(field, ctx) {
        ChainParam::Absent => ctx.chain_id,
        ChainParam::Unresolved => {
            return with(
                render_raw(arg),
                Some(warn(
                    "FORMAT_PARAM_RESOLUTION_ERROR",
                    "chainId or chainIdPath param could not be resolved",
                )),
            );
        }
        ChainParam::Value(id) => Some(id),
    };
    let Some(chain_id) = chain_id else {
        return with(
            render_raw(arg),
            Some(warn(
                "CONTAINER_MISSING_CHAIN_ID",
                "Cannot format tokenTicker without a chainId",
            )),
        );
    };
    match ctx
        .engine
        .external
        .token(chain_id, &value::hex(address))
        .await
    {
        None => with(
            render_raw(arg),
            Some(warn("UNKNOWN_TOKEN", "Token could not be resolved")),
        ),
        Some(token) => with(token.symbol, None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn timestamps_like_javascript_dates() {
        assert_eq!(timestamp(&BigInt::from(0)).unwrap(), "1970-01-01 00:00:00Z");
        assert_eq!(
            timestamp(&BigInt::from(1_700_000_000)).unwrap(),
            "2023-11-14 22:13:20Z"
        );
        assert_eq!(
            timestamp(&BigInt::from(-86_400)).unwrap(),
            "1969-12-31 00:00:00Z"
        );
        assert!(timestamp(&BigInt::from(9_000_000_000_000_i64)).is_none());
    }

    #[test]
    fn durations_and_numbers() {
        assert_eq!(
            duration(&Arg::Uint(BigInt::from(3_725))).rendered,
            "01:02:05"
        );
        assert_eq!(js_number(" 0x10 "), Some(16));
        assert_eq!(js_number("1.0"), Some(1));
        assert_eq!(js_number("1.5"), None);
    }
}
