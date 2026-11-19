//! The environment a request is for. One Worker serves production at `/` and the sandbox under `/sandbox`
//! (docs/INTERFACES.md §8): the same code, each with its own network, site and signing keys.
//!
//! The sandbox reads `SANDBOX_<NAME>` where production reads `<NAME>`: `SANDBOX_NETWORK`, `SANDBOX_SITE`, and the
//! secrets `SANDBOX_AUTH_SECRET`, `SANDBOX_JWT_KEYS` and `SANDBOX_RELAYER_KEY`, so that a sandbox session can never
//! pass as a production one and each environment's relayer has its own key. RPC endpoints are per chain (`RPC_<chainId>`) and shared. A deployment that has no `NETWORK` for an
//! environment does not serve it (staging serves only the sandbox).

use worker::Env;

/// The path prefix of the sandbox.
pub const SANDBOX_PREFIX: &str = "/sandbox";

/// Variables and secrets that differ between the environments of one deployment.
const SCOPED: &[&str] = &["NETWORK", "SITE", "AUTH_CHAINS", "AUTH_SECRET", "JWT_KEYS", "RELAYER_KEY"];

/// Whether `path` is in the sandbox, and the path within its scope.
pub fn split(path: &str) -> (bool, String) {
    match path.strip_prefix(SANDBOX_PREFIX) {
        Some("") => (true, "/".to_string()),
        Some(rest) if rest.starts_with('/') => (true, rest.to_string()),
        _ => (false, path.to_string()),
    }
}

pub struct Scope<'a> {
    env: &'a Env,
    sandbox: bool,
}

impl<'a> Scope<'a> {
    /// The scope of `path`, and the path within it: `/sandbox/v1/network` is the sandbox's `/v1/network`.
    pub fn of(env: &'a Env, path: &str) -> (Scope<'a>, String) {
        let (sandbox, rest) = split(path);
        (Scope { env, sandbox }, rest)
    }

    pub fn is_sandbox(&self) -> bool {
        self.sandbox
    }

    /// `""` for production, `"/sandbox"` for the sandbox: what the scope's URLs start with.
    pub fn base(&self) -> &'static str {
        if self.sandbox { SANDBOX_PREFIX } else { "" }
    }

    /// Whether this deployment serves the scope at all.
    pub fn served(&self) -> bool {
        self.var("NETWORK").is_ok()
    }

    fn name(&self, name: &str) -> String {
        if self.sandbox && SCOPED.contains(&name) { format!("SANDBOX_{name}") } else { name.to_string() }
    }

    /// A variable of this scope. `SUB3_ENVIRONMENT` is always `sandbox` under `/sandbox`.
    pub fn var(&self, name: &str) -> Result<String, ()> {
        if self.sandbox && name == "SUB3_ENVIRONMENT" {
            return Ok("sandbox".into());
        }
        self.env.var(&self.name(name)).map(|v| v.to_string()).map_err(|_| ())
    }

    /// A secret of this scope.
    pub fn secret(&self, name: &str) -> Result<String, ()> {
        self.env.secret(&self.name(name)).map(|v| v.to_string()).map_err(|_| ())
    }

    pub fn env(&self) -> &Env {
        self.env
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paths() {
        assert_eq!(split("/sandbox/v1/network"), (true, "/v1/network".into()));
        assert_eq!(split("/sandbox"), (true, "/".into()));
        assert_eq!(split("/sandbox/"), (true, "/".into()));
        assert_eq!(split("/v1/network"), (false, "/v1/network".into()));
        // Only the whole segment: /sandboxes is production's.
        assert_eq!(split("/sandboxes/v1"), (false, "/sandboxes/v1".into()));
    }

    #[test]
    fn scoped_names() {
        // The name mapping alone, without a Worker environment.
        let scoped = |name: &str| SCOPED.contains(&name);
        assert!(scoped("NETWORK") && scoped("JWT_KEYS") && scoped("AUTH_SECRET") && scoped("SITE"));
        assert!(scoped("RELAYER_KEY"));
        assert!(!scoped("RPC_5042002") && !scoped("SUB3_ENVIRONMENT"));
    }
}
