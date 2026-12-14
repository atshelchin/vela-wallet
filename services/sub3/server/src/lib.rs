//! sub3.dev in one Cloudflare Worker: the website (static assets), the HTTP API and the PeerConnect v1 relay, for
//! production at `/` and the sandbox under `/sandbox` (docs/INTERFACES.md §8).
//!
//! - `[/sandbox]/v1/…`, `[/sandbox]/.well-known/jwks.json`: the API (`api`), without a database. It reads the chain;
//!   only `/v1/x402/…` sends transactions (a payer's signed payment, through Sub3Router), and a schedule finishes
//!   those of them that crossed from another network and were left half-way.
//!   The same schedule watches the relayer's gas (`api::watch`), and `guard` counts submitted payments exactly.
//! - `[/sandbox]/relay/v1/<room id>`: the relay (`relay`), one Durable Object per room.
//! - anything else: the website's files (`ASSETS`); Cloudflare serves those before the Worker runs.

pub mod api;
pub mod guard;
mod relay;

pub use guard::Guard;
pub use relay::Room;
use worker::*;

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let (scope, path) = api::Scope::of(&env, &req.path());
    if path.starts_with("/relay/") {
        // New connections per address are limited too, so that knowing a room id is not enough to crowd it out.
        if let Ok(limiter) = env.rate_limiter("LIMIT_RELAY") {
            let address = req.headers().get("CF-Connecting-IP")?.unwrap_or_default();
            if limiter.limit(address).await.is_ok_and(|o| !o.success) {
                return Response::error("too many connections\n", 429);
            }
        }
        return match sub3_pair::relay::room_from_path(&path) {
            Some(room) => relay::connect(req, &env, room).await,
            None => Response::error("not found\n", 404),
        };
    }
    if path.starts_with("/v1/") || path == "/.well-known/jwks.json" {
        if req.method() == Method::Options {
            return with_cors(Response::empty()?.with_status(204));
        }
        if !scope.served() {
            return with_cors(Response::error("this environment is not served here\n", 404)?);
        }
        return with_cors(api::handle(req, &scope, &path).await);
    }
    // A deployment that serves only the sandbox (staging) sends its root there.
    if !scope.is_sandbox() && !scope.served() && path == "/" {
        let mut url = req.url()?;
        url.set_path(api::scope::SANDBOX_PREFIX);
        return Response::redirect_with_status(url, 302);
    }
    // Not an API path and no file matched: the site's own 404 (or nothing, in local development without assets).
    match env.assets("ASSETS") {
        Ok(assets) => assets.fetch_request(req).await,
        Err(_) => Response::error("not found\n", 404),
    }
}

/// On a schedule (`[triggers]` in wrangler.toml): x402 payments made on another network whose request stopped
/// half-way are brought to their end, and the relayer's gas is checked, in every environment this deployment
/// serves.
#[event(scheduled)]
async fn scheduled(_event: ScheduledEvent, env: Env, _ctx: ScheduleContext) {
    for path in ["/", api::scope::SANDBOX_PREFIX] {
        let (scope, _) = api::Scope::of(&env, path);
        if !scope.served() {
            continue;
        }
        match api::sweep(&scope).await {
            Ok(0) => {}
            Ok(finished) => console_log!("sweep {}: finished {} crossing(s)", scope.base(), finished),
            Err(error) => console_warn!("sweep {}: {}", scope.base(), error.message),
        }
        if let Err(error) = api::watch_relayer(&scope).await {
            console_warn!("watch {}: {}", scope.base(), error.message);
        }
    }
}

/// Every API answer is public: any page may read it.
fn with_cors(mut response: Response) -> Result<Response> {
    let headers = response.headers_mut();
    headers.set("Access-Control-Allow-Origin", "*")?;
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")?;
    // x402: a client pays with PAYMENT-SIGNATURE and reads the requirements and the settlement from the others.
    headers.set("Access-Control-Allow-Headers", "Content-Type, PAYMENT-SIGNATURE")?;
    headers.set("Access-Control-Expose-Headers", "PAYMENT-REQUIRED, PAYMENT-RESPONSE")?;
    headers.set("Access-Control-Max-Age", "86400")?;
    Ok(response)
}
