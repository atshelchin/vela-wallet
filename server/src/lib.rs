//! api.sub3.dev: the sub3 HTTP API and the PeerConnect v1 relay, in one Cloudflare Worker.
//!
//! - `/relay/v1/<room id>`: the relay (`relay`), one Durable Object per room.
//! - `/v1/…`: the API (`api`), read-only and without a database: every answer comes from the chains.

pub mod api;
mod relay;

pub use relay::Room;
use worker::*;

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let path = req.path();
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
    if req.method() == Method::Options {
        return with_cors(Response::empty()?.with_status(204));
    }
    with_cors(api::handle(req, &env).await)
}

/// Every API answer is public: any page may read it.
fn with_cors(mut response: Response) -> Result<Response> {
    let headers = response.headers_mut();
    headers.set("Access-Control-Allow-Origin", "*")?;
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")?;
    headers.set("Access-Control-Allow-Headers", "Content-Type")?;
    headers.set("Access-Control-Max-Age", "86400")?;
    Ok(response)
}
