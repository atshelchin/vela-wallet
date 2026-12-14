//! Writes the TypeScript side of every type crossing the bridge, one package
//! per app (each app's `Event`/`Effect`/`ViewModel` would collide in one).
//!
//!   cargo run -p elume-typegen -- <out-dir>
//!
//! Driven by `scripts/build-core.mjs`, which keeps only the `.ts` sources and
//! puts them in `src/lib/core/generated/`. Uses crux_core 0.20's `facet_typegen`.

use std::{env, path::PathBuf, process::ExitCode};

use crux_core::type_generation::facet::{Config, TypeGenError, TypeRegistry};

fn main() -> ExitCode {
    let Some(out) = env::args_os().nth(1).map(PathBuf::from) else {
        eprintln!("usage: elume-typegen <out-dir>");
        return ExitCode::FAILURE;
    };

    let result = (|| -> Result<(), TypeGenError> {
        use elume_core::waitlist;
        // One line per app: package name (= directory and module name), app type.
        TypeRegistry::new()
            .register_app::<waitlist::Waitlist>()?
            .build()?
            .typescript(&Config::builder("waitlist", out.join("waitlist")).build())?;
        TypeRegistry::new()
            .register_app::<waitlist::join::JoinRequest>()?
            .build()?
            .typescript(&Config::builder("waitlist_join", out.join("waitlist_join")).build())?;
        TypeRegistry::new()
            .register_app::<elume_core::inspect::Inspect>()?
            .build()?
            .typescript(&Config::builder("inspect", out.join("inspect")).build())?;
        // Every title the core can emit, enumerated from its source.
        let titles = out.join("titles");
        std::fs::create_dir_all(&titles).map_err(|e| TypeGenError::Generation(e.to_string()))?;
        std::fs::write(
            titles.join("core-titles.ts"),
            elume_core::titles::typescript(),
        )
        .map_err(|e| TypeGenError::Generation(e.to_string()))?;
        // Each brief line's id, with the slot roles and conditions it may carry.
        std::fs::write(
            titles.join("brief-table.ts"),
            elume_core::inspect::brief_table_typescript(),
        )
        .map_err(|e| TypeGenError::Generation(e.to_string()))?;
        // Each message id, its English template and its slots (core round 24).
        std::fs::write(
            titles.join("msg-table.ts"),
            elume_core::inspect::msg::msg_table_typescript(),
        )
        .map_err(|e| TypeGenError::Generation(e.to_string()))?;
        Ok(())
    })();

    // The TypeScript unions carry their variant's name as `kind`: a field of
    // a struct variant with that name would overwrite it (and `value` holds
    // a newtype variant's payload). Refuse to generate such a type.
    let result = result.and_then(|()| tag_collisions(&out));
    // Two Rust types with one name are one TypeScript type: the generator
    // keeps one silently, and decoding the other breaks. Refuse them.
    let result = result.and_then(|()| {
        use facet::Facet;
        let found = duplicate_names(&[
            <elume_core::inspect::ViewModel as Facet>::SHAPE,
            <elume_core::inspect::Event as Facet>::SHAPE,
            // Each effect's operation and its answer.
            <elume_core::contract_source::HttpGet as Facet>::SHAPE,
            <elume_core::contract_source::HttpResponse as Facet>::SHAPE,
            <elume_core::contract_source::CachedGet as Facet>::SHAPE,
            <elume_core::contract_source::CachedResponse as Facet>::SHAPE,
            <elume_core::contract_source::RpcCall as Facet>::SHAPE,
            <elume_core::contract_source::RpcResponse as Facet>::SHAPE,
            <elume_core::contract_source::CompileRequest as Facet>::SHAPE,
            <elume_core::contract_source::CompileResponse as Facet>::SHAPE,
        ]);
        if found.is_empty() {
            Ok(())
        } else {
            Err(TypeGenError::Generation(format!(
                "types sharing a name (the TypeScript keeps one): {}",
                found.join("; ")
            )))
        }
    });

    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("typegen failed: {e}");
            ExitCode::FAILURE
        }
    }
}

/// The user types reachable from `roots` (fields, variants, type
/// parameters) that share a name but are different declarations: each as
/// `Name: module_a, module_b`.
fn duplicate_names(roots: &[&'static facet::Shape]) -> Vec<String> {
    use facet::{Type, UserType};
    use std::collections::BTreeMap;
    let mut seen: BTreeMap<&'static str, Vec<(facet::DeclId, String)>> = BTreeMap::new();
    let mut visited: Vec<facet::ConstTypeId> = Vec::new();
    let mut stack: Vec<&'static facet::Shape> = roots.to_vec();
    while let Some(shape) = stack.pop() {
        if visited.contains(&shape.id) {
            continue;
        }
        visited.push(shape.id);
        stack.extend(shape.type_params.iter().map(|p| p.shape));
        stack.extend(shape.inner);
        let fields: Vec<&'static facet::Field> = match &shape.ty {
            Type::User(UserType::Struct(s)) => s.fields.iter().collect(),
            Type::User(UserType::Enum(e)) => e
                .variants
                .iter()
                .flat_map(|v| v.data.fields.iter())
                .collect(),
            _ => continue,
        };
        stack.extend(fields.iter().map(|f| f.shape()));
        let entry = seen.entry(shape.type_identifier).or_default();
        if !entry.iter().any(|(d, _)| *d == shape.decl_id) {
            entry.push((shape.decl_id, shape.module_path.unwrap_or("?").to_owned()));
        }
    }
    seen.into_iter()
        .filter(|(_, v)| v.len() > 1)
        .map(|(name, v)| {
            format!(
                "{name}: {}",
                v.into_iter().map(|(_, m)| m).collect::<Vec<_>>().join(", ")
            )
        })
        .collect()
}

/// Every generated union variant whose fields include the tag (`kind`) or,
/// beside other fields, the payload key (`value`): an error naming each.
fn tag_collisions(out: &std::path::Path) -> Result<(), TypeGenError> {
    let mut found = Vec::new();
    for package in ["inspect", "waitlist", "waitlist_join"] {
        let Ok(entries) = std::fs::read_dir(out.join(package)) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().is_none_or(|e| e != "ts") {
                continue;
            }
            let text = std::fs::read_to_string(&path)
                .map_err(|e| TypeGenError::Generation(e.to_string()))?;
            found.extend(collisions_in(&text));
        }
    }
    if found.is_empty() {
        Ok(())
    } else {
        Err(TypeGenError::Generation(format!(
            "union variants with a field named like the generated tag: {}",
            found.join("; ")
        )))
    }
}

/// The variant lines of `text` (`| { kind: "Name"; field: T; … }`) with a
/// field named `kind`, or `value` beside other fields.
fn collisions_in(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    // A struct field named like a reserved word is a constructor parameter
    // TypeScript refuses (`public function: …`).
    const RESERVED: [&str; 12] = [
        "function", "class", "default", "delete", "new", "return", "switch", "this", "throw",
        "typeof", "var", "void",
    ];
    for line in text.lines() {
        let t = line.trim_start();
        let union = t.starts_with("| { kind: \"") || t.starts_with("{ kind: \"");
        if !(t.starts_with("constructor (") || union) {
            continue;
        }
        for word in RESERVED {
            if line.contains(&format!("public {word}:"))
                || (union && line.contains(&format!("; {word}:")))
            {
                out.push(format!(
                    "a field named `{word}` (a reserved word): {}",
                    t.trim()
                ));
            }
        }
    }
    for line in text.lines() {
        let line = line.trim();
        let Some(rest) = line
            .strip_prefix("| { kind: \"")
            .or_else(|| line.strip_prefix("{ kind: \""))
        else {
            continue;
        };
        let Some((name, fields)) = rest.split_once('"') else {
            continue;
        };
        let names: Vec<&str> = fields
            .split(';')
            .filter_map(|f| f.trim().split_once(':').map(|(n, _)| n.trim()))
            .collect();
        if names.contains(&"kind") || (names.contains(&"value") && names.len() > 1) {
            out.push(name.to_owned());
        }
    }
    out
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_field_named_like_the_tag_is_refused() {
        assert_eq!(
            super::collisions_in(r#"    | { kind: "OnlyOnceExecuted"; kind: AccountKind }"#),
            ["OnlyOnceExecuted"]
        );
        assert!(
            super::collisions_in(
                r#"    | { kind: "Amount"; role: AmountRole; amount: GistAmount }"#
            )
            .is_empty()
        );
        assert!(super::collisions_in(r#"    | { kind: "Http"; value: HttpGet }"#).is_empty());
    }

    #[test]
    fn a_field_named_like_a_reserved_word_is_refused() {
        assert_eq!(
            super::collisions_in(r#"    | { kind: "CallNamed"; function: str; by: NamedBy }"#)
                .len(),
            1
        );
        assert_eq!(
            super::collisions_in(
                "    constructor (public grade: Grade, public function: Optional<F>) {"
            )
            .len(),
            1
        );
    }

    /// Two declarations with one name are refused; one used twice is not.
    #[test]
    fn types_sharing_a_name_are_refused() {
        use facet::Facet;
        mod a {
            #[derive(facet::Facet)]
            pub struct Same {
                pub x: u8,
            }
        }
        mod b {
            #[derive(facet::Facet)]
            pub struct Same {
                pub y: u16,
            }
        }
        #[derive(facet::Facet)]
        struct Root {
            a: a::Same,
            b: b::Same,
            again: Vec<a::Same>,
        }
        let found = super::duplicate_names(&[<Root as Facet>::SHAPE]);
        assert_eq!(found.len(), 1, "{found:?}");
        assert!(found[0].starts_with("Same: "), "{found:?}");
        #[derive(facet::Facet)]
        struct Fine {
            a: a::Same,
            again: Option<a::Same>,
        }
        assert!(super::duplicate_names(&[<Fine as Facet>::SHAPE]).is_empty());
    }
}
