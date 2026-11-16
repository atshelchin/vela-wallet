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
        Ok(())
    })();

    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("typegen failed: {e}");
            ExitCode::FAILURE
        }
    }
}
