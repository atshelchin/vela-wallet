//! ERC-8176: whether an auditor the user trusts attested a descriptor
//! (`attestations.ts`). Auditors sign EAS offchain attestations over the
//! descriptor's hash; the registry keeps them under `sigs/`. A signature is
//! believed only after it recovers to the auditor, the hash is our own hash
//! of the merged descriptor, and EAS on Ethereum mainnet has no revocation.

use k256::ecdsa::{RecoveryId, Signature, VerifyingKey};
use num_bigint::BigInt;
use serde_json::Value;

use super::{Registry, value};

/// The canonical ERC-8176 schema (`bytes32 descriptorHash`).
pub const SCHEMA_UID: &str = "0xe023eef113c1670774801c34b377fdf612dd8a4d2fa92fe382e15bd91fafb5c2";
/// EAS on Ethereum mainnet.
pub const EAS: &str = "0xa1207f3bba224e2c9c3c6d5af63d0eb1582ce587";
const VERSION: u64 = 2;
const DOMAIN_TYPE: &str =
    "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)";
const ATTEST_TYPE: &str = "Attest(uint16 version,bytes32 schema,address recipient,uint64 time,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,bytes32 salt)";

/// RFC 8785 (JCS) canonical JSON: keys sorted by UTF-16 code units.
#[must_use]
pub fn canonical_json(v: &Value) -> String {
    match v {
        Value::Array(items) => format!(
            "[{}]",
            items
                .iter()
                .map(canonical_json)
                .collect::<Vec<_>>()
                .join(",")
        ),
        Value::Object(map) => {
            let mut entries: Vec<(&String, &Value)> = map.iter().collect();
            entries.sort_by(|(a, _), (b, _)| a.encode_utf16().cmp(b.encode_utf16()));
            let body = entries
                .iter()
                .map(|(k, v)| format!("{}:{}", Value::String((*k).clone()), canonical_json(v)))
                .collect::<Vec<_>>()
                .join(",");
            format!("{{{body}}}")
        }
        other => other.to_string(),
    }
}

/// keccak256 of the canonical JSON of the merged descriptor.
#[must_use]
pub fn descriptor_hash(descriptor: &Value) -> String {
    value::hex(&value::keccak(canonical_json(descriptor).as_bytes()))
}

/// `<dir>/sigs/<name>.eip155-1-<checksummed attester>.json`.
#[must_use]
pub fn attestation_path(descriptor_path: &str, attester: &[u8; 20]) -> String {
    let (dir, file) = descriptor_path
        .rfind('/')
        .map_or(("", descriptor_path), |i| {
            (&descriptor_path[..=i], &descriptor_path[i + 1..])
        });
    let name = file.strip_suffix(".json").unwrap_or(file);
    format!(
        "{dir}sigs/{name}.eip155-1-{}.json",
        value::checksum(attester)
    )
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Attestation {
    /// The user trusts no auditor, so nothing was checked.
    NoTrustedAuditors,
    /// A trusted auditor's attestation checks out.
    Attested { auditor: String, uid: String },
    /// None of the trusted auditors has a valid attestation; why, per auditor.
    NotAttested { reasons: Vec<String> },
    /// The check itself could not be made (registry or chain unreachable).
    Unchecked { reason: String },
}

/// Checks `descriptor` (as merged) against each trusted auditor in turn.
pub async fn check(
    registry: &dyn Registry,
    descriptor_path: &str,
    descriptor: &Value,
    trusted: &[String],
    now: u64,
) -> Attestation {
    if trusted.is_empty() {
        return Attestation::NoTrustedAuditors;
    }
    let hash = descriptor_hash(descriptor);
    let mut reasons = Vec::new();
    for auditor in trusted {
        let Some(address) = value::address(auditor.trim()) else {
            reasons.push(format!("'{auditor}' is not an address"));
            continue;
        };
        let name = value::checksum(&address);
        let file = match registry
            .fetch(&attestation_path(descriptor_path, &address))
            .await
        {
            Err(reason) => return Attestation::Unchecked { reason },
            Ok(None) => {
                reasons.push(format!("{name} has published no attestation for it"));
                continue;
            }
            Ok(Some(file)) => file,
        };
        let (signer, uid) = match verify(&file, &hash, now) {
            Ok(ok) => ok,
            Err(reason) => {
                reasons.push(format!("{name}: {reason}"));
                continue;
            }
        };
        if signer != address {
            reasons.push(format!(
                "{name}: the attestation was signed by {}",
                value::checksum(&signer)
            ));
            continue;
        }
        match revoked(registry, &address, &uid).await {
            Err(reason) => return Attestation::Unchecked { reason },
            Ok(true) => reasons.push(format!("{name}: attestation {uid} was revoked")),
            Ok(false) => return Attestation::Attested { auditor: name, uid },
        }
    }
    Attestation::NotAttested { reasons }
}

fn bytes32(v: Option<&Value>, what: &str) -> Result<Vec<u8>, String> {
    v.and_then(Value::as_str)
        .and_then(value::decode_hex)
        .filter(|b| b.len() == 32)
        .ok_or_else(|| format!("malformed attestation: {what} is not 32 bytes"))
}

fn word_u(n: &BigInt) -> Vec<u8> {
    value::word(n, 32)
}

fn address_word(a: &[u8; 20]) -> Vec<u8> {
    let mut w = vec![0u8; 12];
    w.extend_from_slice(a);
    w
}

fn integer(v: Option<&Value>) -> Option<BigInt> {
    match v? {
        Value::Number(n) => n.as_u64().map(BigInt::from),
        Value::String(s) => value::parse_bigint(s),
        _ => None,
    }
}

/// The offline checks of ERC-8176; the signer and the recomputed UID.
fn verify(file: &Value, hash: &str, now: u64) -> Result<([u8; 20], String), String> {
    let sig = file.get("sig").ok_or("malformed attestation: no sig")?;
    let (Some(domain), Some(message), Some(signature)) =
        (sig.get("domain"), sig.get("message"), sig.get("signature"))
    else {
        return Err(
            "malformed attestation: sig.domain, sig.message, or sig.signature is missing".into(),
        );
    };
    if message.get("version").and_then(Value::as_u64) != Some(VERSION) {
        return Err(format!(
            "unsupported offchain attestation version {}",
            message.get("version").unwrap_or(&Value::Null)
        ));
    }
    let schema = message
        .get("schema")
        .and_then(Value::as_str)
        .unwrap_or_default();
    if !schema.eq_ignore_ascii_case(SCHEMA_UID) {
        return Err(format!(
            "schema {schema} is not the canonical ERC-8176 schema"
        ));
    }
    let data = message
        .get("data")
        .and_then(Value::as_str)
        .unwrap_or_default();
    if !data.eq_ignore_ascii_case(hash) {
        return Err(format!(
            "attested descriptor hash {data} does not match the computed hash {hash}"
        ));
    }
    let name = domain.get("name").and_then(Value::as_str);
    let version = domain.get("version").and_then(Value::as_str);
    let chain = domain.get("chainId").and_then(value::chain_id);
    let contract = domain.get("verifyingContract").and_then(Value::as_str);
    let (Some(name), Some(version), Some(1), Some(contract)) = (name, version, chain, contract)
    else {
        return Err(
            "attestation domain does not pin the canonical EAS contract on Ethereum mainnet".into(),
        );
    };
    if !contract.eq_ignore_ascii_case(EAS) {
        return Err(
            "attestation domain does not pin the canonical EAS contract on Ethereum mainnet".into(),
        );
    }

    let time = integer(message.get("time"));
    let expiration = integer(message.get("expirationTime"));
    let revocable = message.get("revocable").and_then(Value::as_bool);
    let recipient = message
        .get("recipient")
        .and_then(Value::as_str)
        .and_then(value::address);
    let (Some(time), Some(expiration), Some(revocable), Some(recipient)) =
        (time, expiration, revocable, recipient)
    else {
        return Err("malformed attestation: message fields are missing".into());
    };
    let ref_uid = bytes32(message.get("refUID"), "refUID")?;
    let salt = bytes32(message.get("salt"), "salt")?;
    let schema = bytes32(message.get("schema"), "schema")?;
    let data_bytes = value::decode_hex(data).ok_or("malformed attestation: data is not hex")?;
    if expiration != BigInt::from(0) && expiration <= BigInt::from(now) {
        return Err(format!("attestation expired at {expiration}"));
    }

    let separator = value::keccak(
        &[
            value::keccak(DOMAIN_TYPE.as_bytes()).to_vec(),
            value::keccak(name.as_bytes()).to_vec(),
            value::keccak(version.as_bytes()).to_vec(),
            word_u(&BigInt::from(1)),
            address_word(&value::address(contract).ok_or("bad contract")?),
        ]
        .concat(),
    );
    let struct_hash = value::keccak(
        &[
            value::keccak(ATTEST_TYPE.as_bytes()).to_vec(),
            word_u(&BigInt::from(VERSION)),
            schema.clone(),
            address_word(&recipient),
            word_u(&time),
            word_u(&expiration),
            word_u(&BigInt::from(u8::from(revocable))),
            ref_uid.clone(),
            value::keccak(&data_bytes).to_vec(),
            salt.clone(),
        ]
        .concat(),
    );
    let digest = value::keccak(&[&[0x19, 0x01][..], &separator, &struct_hash].concat());
    let signer = recover(&digest, signature)
        .ok_or("malformed attestation: invalid signature or encoding")?;

    // The UID is recomputed, not read: revocations are keyed by it.
    let uid = value::hex(&value::keccak(
        &[
            value::word(&BigInt::from(VERSION), 2),
            message
                .get("schema")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .as_bytes()
                .to_vec(),
            recipient.to_vec(),
            vec![0u8; 20],
            value::word(&time, 8),
            value::word(&expiration, 8),
            vec![u8::from(revocable)],
            ref_uid,
            data_bytes,
            salt,
            vec![0u8; 4],
        ]
        .concat(),
    ));

    if let Some(declared) = file.get("signer") {
        let matches = declared.as_str().and_then(value::address) == Some(signer);
        if !matches {
            return Err(format!(
                "signature recovers {}, not the declared signer {declared}",
                value::checksum(&signer)
            ));
        }
    }
    if let Some(declared) = sig.get("uid")
        && !declared
            .as_str()
            .is_some_and(|d| d.eq_ignore_ascii_case(&uid))
    {
        return Err(format!(
            "declared attestation uid {declared} does not match the computed uid {uid}"
        ));
    }
    Ok((signer, uid))
}

fn recover(digest: &[u8; 32], signature: &Value) -> Option<[u8; 20]> {
    let r = value::parse_bigint(signature.get("r")?.as_str()?)?;
    let s = value::parse_bigint(signature.get("s")?.as_str()?)?;
    let v = signature.get("v")?.as_u64()?;
    let recovery = u8::try_from(if v >= 27 { v - 27 } else { v }).ok()?;
    let mut sig =
        Signature::from_slice(&[value::word(&r, 32), value::word(&s, 32)].concat()).ok()?;
    let mut id = RecoveryId::from_byte(recovery)?;
    if let Some(normalized) = sig.normalize_s() {
        sig = normalized;
        id = RecoveryId::new(!id.is_y_odd(), id.is_x_reduced());
    }
    let key = VerifyingKey::recover_from_prehash(digest, &sig, id).ok()?;
    let point = key.to_encoded_point(false);
    let hash = value::keccak(&point.as_bytes()[1..]);
    hash[12..].try_into().ok()
}

/// `getRevokeOffchain(attester, uid)` on EAS mainnet: non-zero is revoked.
async fn revoked(registry: &dyn Registry, attester: &[u8; 20], uid: &str) -> Result<bool, String> {
    let selector = &value::keccak(b"getRevokeOffchain(address,bytes32)")[..4];
    let uid = value::decode_hex(uid).ok_or("bad uid")?;
    let data = value::hex(&[selector, &address_word(attester), &uid].concat());
    let result = registry.eth_call(1, EAS, &data).await?;
    let bytes = value::decode_hex(&result).ok_or("getRevokeOffchain did not return hex")?;
    if bytes.len() != 32 {
        return Err(format!(
            "unexpected getRevokeOffchain result of {} bytes",
            bytes.len()
        ));
    }
    Ok(bytes.iter().any(|b| *b != 0))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn canonical_json_sorts_keys() {
        assert_eq!(
            canonical_json(&json!({ "b": 1, "a": [true, null, "x\n"], "A": { "z": 1.5 } })),
            r#"{"A":{"z":1.5},"a":[true,null,"x\n"],"b":1}"#
        );
    }

    #[test]
    fn paths_of_attestations() {
        let auditor = value::address("0x3846c3a30e62075fa916216b35ef04b8f53931f6").unwrap();
        assert_eq!(
            attestation_path(
                "registry/circle/eip712-TransferWithAuthorization.json",
                &auditor
            ),
            "registry/circle/sigs/eip712-TransferWithAuthorization.eip155-1-0x3846c3A30E62075Fa916216b35EF04B8F53931f6.json"
        );
    }
}
