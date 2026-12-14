//! The Solidity compiler's standard JSON, both ways: the input the shell's
//! compiler runs, and the output the compare reads. The channel's sources
//! and settings are kept as given; only `outputSelection` is ours, because
//! it changes what solc reports, never the code it produces. It asks for the
//! target contract alone: `legacyAssembly`, which locates metadata, is large.

use serde_json::{Map, Value, json};

use super::bytecode::{Compiled, Span};
use crate::inspect::msg::{Msg, MsgSep, QuoteBy, slot};

/// A release build name as the official list spells it: `0.8.24+commit.e11b9ed9`.
/// Accepts a leading `v`. Nightlies and other builds are refused: only
/// releases are in the list the compiler is fetched from.
#[must_use]
pub fn release_version(raw: &str) -> Option<String> {
    let version = raw.trim().strip_prefix('v').unwrap_or(raw.trim());
    let (number, commit) = version.split_once("+commit.")?;
    let parts: Vec<&str> = number.split('.').collect();
    let numeric = parts.len() == 3
        && parts
            .iter()
            .all(|p| !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit()));
    let commit_ok = commit.len() == 8 && commit.bytes().all(|b| b.is_ascii_hexdigit());
    (numeric && commit_ok).then(|| version.to_ascii_lowercase())
}

/// `(major, minor, patch)` of a release name.
#[must_use]
pub fn version_triple(version: &str) -> Option<(u32, u32, u32)> {
    let number = release_version(version)?;
    let mut parts = number
        .split('+')
        .next()?
        .split('.')
        .map(|p| p.parse::<u32>().ok());
    Some((parts.next()??, parts.next()??, parts.next()??))
}

/// The contract to pick from the output. `path` is unknown when the channel
/// gives only a name; then every file is searched.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Target {
    pub path: Option<String>,
    pub name: String,
}

const OUTPUT: [&str; 5] = [
    "abi",
    "evm.deployedBytecode.object",
    "evm.deployedBytecode.immutableReferences",
    "evm.deployedBytecode.linkReferences",
    "evm.legacyAssembly",
];

/// The channel's standard JSON input with our output selection.
///
/// # Errors
/// When the input is not a standard JSON object with sources.
pub fn compile_input(input: Value, target: &Target) -> Result<String, Msg> {
    Ok(with_output(input, target)?.to_string())
}

/// The same input with a space appended to every source: it changes the
/// metadata hashes and nothing else, which is how [`super::bytecode::metadata_spans`]
/// finds them.
///
/// # Errors
/// As [`compile_input`].
pub fn edited_input(input: Value, target: &Target) -> Result<String, Msg> {
    let mut input = with_output(input, target)?;
    if let Some(sources) = input.get_mut("sources").and_then(Value::as_object_mut) {
        for source in sources.values_mut().filter_map(Value::as_object_mut) {
            if let Some(Value::String(content)) = source.get_mut("content") {
                content.push(' ');
            }
            // The declared hash would no longer match, and solc would refuse it.
            source.remove("keccak256");
        }
    }
    Ok(input.to_string())
}

fn with_output(mut input: Value, target: &Target) -> Result<Value, Msg> {
    let object = input
        .as_object_mut()
        .ok_or_else(|| crate::msg!(CompileInputNotObject))?;
    if !object.get("sources").is_some_and(Value::is_object) {
        return Err(crate::msg!(CompileNoSources));
    }
    object.insert("language".into(), json!("Solidity"));
    let settings = object
        .entry("settings")
        .or_insert_with(|| json!({}))
        .as_object_mut()
        .ok_or_else(|| crate::msg!(CompileSettingsNotObject))?;
    let file = target.path.clone().unwrap_or_else(|| "*".into());
    settings.insert(
        "outputSelection".into(),
        json!({ file: { target.name.clone(): OUTPUT } }),
    );
    Ok(input)
}

/// What one compiled contract gives the compare.
#[derive(Debug, Clone)]
pub struct Contract {
    pub path: String,
    pub name: String,
    pub abi: Value,
    pub compiled: Compiled,
    /// Every `.auxdata` in `legacyAssembly` (this contract's and embedded
    /// ones'), hex. `None` when the output has no `legacyAssembly`.
    pub auxdatas: Option<Vec<String>>,
}

#[derive(Debug)]
pub struct CompileOutput(Map<String, Value>);

impl CompileOutput {
    /// # Errors
    /// The compiler's own errors, or an output that does not read.
    pub fn parse(output: &str) -> Result<Self, Msg> {
        let value: Value =
            serde_json::from_str(output).map_err(|_| crate::msg!(CompileOutputNotJson))?;
        let object = value
            .as_object()
            .ok_or_else(|| crate::msg!(CompileOutputNotObject))?;
        let errors: Vec<String> = object
            .get("errors")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter(|e| e.get("severity").and_then(Value::as_str) == Some("error"))
            .map(|e| {
                e.get("formattedMessage")
                    .or_else(|| e.get("message"))
                    .and_then(Value::as_str)
                    .unwrap_or("error")
                    .trim()
                    .chars()
                    .take(300)
                    .collect()
            })
            .collect();
        if !errors.is_empty() {
            return Err(crate::msg!(CompileReportedErrors, errors: list(
                errors
                    .into_iter()
                    .map(|e| slot::quote(e, QuoteBy::Tool))
                    .collect(),
                MsgSep::Dot
            )));
        }
        let contracts = object
            .get("contracts")
            .and_then(Value::as_object)
            .ok_or_else(|| crate::msg!(CompileOutputNoContracts))?;
        Ok(Self(contracts.clone()))
    }

    /// Every contract matching the target: one when the path is known, maybe
    /// several same-named ones from different files when it is not.
    ///
    /// # Errors
    /// When no contract matches or a match does not read.
    pub fn find(&self, target: &Target) -> Result<Vec<Contract>, Msg> {
        let mut found = Vec::new();
        for (path, file) in &self.0 {
            if target.path.as_ref().is_some_and(|p| p != path) {
                continue;
            }
            if let Some(contract) = file.get(&target.name) {
                found.push(read_contract(path, &target.name, contract)?);
            }
        }
        if found.is_empty() {
            return Err(crate::msg!(CompileOutputNoContract, name: ident(&target.name)));
        }
        Ok(found)
    }
}

fn read_contract(path: &str, name: &str, contract: &Value) -> Result<Contract, Msg> {
    let deployed = contract
        .pointer("/evm/deployedBytecode")
        .ok_or_else(|| crate::msg!(CompileNoDeployedBytecode, name: ident(name)))?;
    let object = deployed
        .get("object")
        .and_then(Value::as_str)
        .ok_or_else(|| crate::msg!(CompileNoBytecodeObject, name: ident(name)))?;
    Ok(Contract {
        path: path.to_owned(),
        name: name.to_owned(),
        abi: contract.get("abi").cloned().unwrap_or_else(|| json!([])),
        compiled: Compiled {
            object: object.to_owned(),
            // linkReferences: { file: { library: [ {start, length} ] } }
            libraries: spans(deployed.get("linkReferences"), 2)?,
            // immutableReferences: { astId: [ {start, length} ] }
            immutables: spans(deployed.get("immutableReferences"), 1)?,
            metadata: super::bytecode::Metadata::Trailing,
        },
        auxdatas: contract.pointer("/evm/legacyAssembly").map(|assembly| {
            let mut found = Vec::new();
            auxdatas(assembly, &mut found);
            found
        }),
    })
}

/// lib-sourcify's walk: `.auxdata` values, through `.data` and numbered sub-assemblies.
fn auxdatas(branch: &Value, found: &mut Vec<String>) {
    let Some(object) = branch.as_object() else {
        return;
    };
    for (key, value) in object {
        match key.as_str() {
            ".auxdata" => {
                if let Some(hex) = value.as_str() {
                    found.push(hex.to_ascii_lowercase());
                }
            }
            ".code" => {}
            _ if key == ".data" || key.parse::<u64>().is_ok() => auxdatas(value, found),
            _ => {}
        }
    }
}

/// The `{start, length}` lists `depth` object levels down.
fn spans(value: Option<&Value>, depth: usize) -> Result<Vec<Span>, Msg> {
    let Some(value) = value else {
        return Ok(Vec::new());
    };
    let bad = || crate::msg!(CompileReferenceListUnreadable);
    if depth == 0 {
        return value
            .as_array()
            .ok_or_else(bad)?
            .iter()
            .map(|span| {
                let get = |key| {
                    span.get(key)
                        .and_then(Value::as_u64)
                        .and_then(|n| usize::try_from(n).ok())
                        .ok_or_else(bad)
                };
                Ok(Span {
                    start: get("start")?,
                    length: get("length")?,
                })
            })
            .collect();
    }
    let mut all = Vec::new();
    for inner in value.as_object().ok_or_else(bad)?.values() {
        all.extend(spans(Some(inner), depth - 1)?);
    }
    Ok(all)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn release_versions_only() {
        assert_eq!(
            release_version("v0.8.24+commit.e11b9ed9").as_deref(),
            Some("0.8.24+commit.e11b9ed9")
        );
        assert_eq!(
            release_version("0.6.6+commit.6c089d02").as_deref(),
            Some("0.6.6+commit.6c089d02")
        );
        for bad in [
            "0.8.24",
            "v0.8.25-nightly.2024.1.1+commit.e11b9ed9",
            "vyper:0.3.10",
            "0.8+commit.e11b9ed9",
            "0.8.24+commit.xyz",
        ] {
            assert_eq!(release_version(bad), None, "{bad}");
        }
    }

    #[test]
    fn input_keeps_settings_and_sets_output() {
        let target = Target {
            path: Some("A.sol".into()),
            name: "A".into(),
        };
        let input = compile_input(json!({
            "language": "Solidity",
            "sources": { "A.sol": { "content": "contract A {}" } },
            "settings": { "optimizer": { "enabled": true, "runs": 200 }, "outputSelection": { "*": { "*": ["evm.gasEstimates"] } } }
        }), &target)
        .unwrap();
        let input: Value = serde_json::from_str(&input).unwrap();
        assert_eq!(input["settings"]["optimizer"]["runs"], 200);
        assert_eq!(
            input["settings"]["outputSelection"]["A.sol"]["A"],
            json!(OUTPUT)
        );
        assert!(input["settings"]["outputSelection"].get("*").is_none());
        assert!(compile_input(json!({ "settings": {} }), &target).is_err());

        let edited: Value = serde_json::from_str(
            &edited_input(
                json!({ "sources": { "A.sol": { "content": "contract A {}", "keccak256": "0x00" } } }),
                &target,
            )
            .unwrap(),
        )
        .unwrap();
        assert_eq!(edited["sources"]["A.sol"]["content"], "contract A {} ");
        assert!(edited["sources"]["A.sol"].get("keccak256").is_none());
        assert_eq!(version_triple("v0.4.11+commit.68ef5810"), Some((0, 4, 11)));
    }

    #[test]
    fn output_errors_and_lookup() {
        let err = CompileOutput::parse(r#"{"errors":[{"severity":"warning","message":"w"},{"severity":"error","formattedMessage":"ParserError: x"}]}"#)
            .unwrap_err();
        assert!(err.text().contains("ParserError: x") && !err.text().contains(" w"));

        let output =
            CompileOutput::parse(include_str!("fixtures/router_solc_output.json")).unwrap();
        let by_name = output
            .find(&Target {
                path: None,
                name: "UniswapV2Router02".into(),
            })
            .unwrap();
        assert_eq!(by_name.len(), 1);
        assert_eq!(by_name[0].compiled.immutables.len(), 54);
        assert!(
            output
                .find(&Target {
                    path: Some("Other.sol".into()),
                    name: "UniswapV2Router02".into()
                })
                .is_err()
        );
    }
}
