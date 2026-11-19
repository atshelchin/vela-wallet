//! Watches what the relayer holds for gas, on the environment's network and on every network payments can come
//! from, and says so on Telegram when it runs low: a relayer without gas answers every payment with 502 and
//! leaves crossings half-way until it is filled again.
//!
//! Runs on the schedule (`scheduled` in src/lib.rs). The secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` say
//! where reports go; without them a low balance is only logged. `guard` remembers what was reported, so that a
//! balance is reported when it becomes low, when it becomes critical, every few hours while it stays low, and
//! once when it is enough again.

use alloy_primitives::Address;
use serde_json::json;
use worker::{Fetch, Headers, Method, Request, RequestInit};

use super::chains::{self, Network};
use super::{ApiError, Scope, x402};
use crate::guard::{self, Level};

/// Below how much the relayer's balance is low on the environment's own network, in whole gas tokens, where
/// `NETWORK` does not say (`relayer_low`). On Arc gas is paid in USDC and a purchase costs about 2 cents.
pub const LOW_HERE: &str = "2";
/// The same on a network payments come from (ETH on Base: a crossing costs a few millionths).
pub const LOW_AT_SOURCE: &str = "0.002";
/// A balance below this share of "low" is critical: it is reported again at once.
const CRITICAL_SHARE: u128 = 5;
/// Gas tokens have 18 decimals on every network sub3 uses (Arc's USDC as gas has, too).
const GAS_DECIMALS: usize = 18;

/// A decimal number of whole tokens in the smallest unit: "0.002" is 2 * 10^15.
pub fn parse_tokens(text: &str) -> Option<u128> {
    let (whole, fraction) = text.trim().split_once('.').unwrap_or((text.trim(), ""));
    let digits = |s: &str| s.bytes().all(|b| b.is_ascii_digit());
    if whole.is_empty() || !digits(whole) || !digits(fraction) || fraction.len() > GAS_DECIMALS {
        return None;
    }
    let padded = format!("{fraction:0<width$}", width = GAS_DECIMALS);
    whole.parse::<u128>().ok()?.checked_mul(10u128.pow(GAS_DECIMALS as u32))?.checked_add(padded.parse().ok()?)
}

/// The smallest unit as whole tokens with up to six decimals, cut: 1234567890000000000 is "1.234567".
pub fn format_tokens(amount: u128) -> String {
    let one = 10u128.pow(GAS_DECIMALS as u32);
    let fraction = format!("{:06}", amount % one / 10u128.pow(GAS_DECIMALS as u32 - 6));
    let fraction = fraction.trim_end_matches('0');
    if fraction.is_empty() { (amount / one).to_string() } else { format!("{}.{}", amount / one, fraction) }
}

/// How low `balance` is against `low`: 0 enough, 1 low, 2 critical.
pub fn level(balance: u128, low: u128) -> Level {
    if balance >= low {
        0
    } else if balance >= low / CRITICAL_SHARE {
        1
    } else {
        2
    }
}

/// What is said about a balance at `level` (0: it is enough again).
pub fn message(site: &str, network: &Network, relayer: Address, balance: u128, low: u128, level: Level) -> String {
    let headline = match level {
        0 => "sub3 relayer: balance is enough again",
        1 => "sub3 relayer: balance is LOW",
        _ => "sub3 relayer: balance is CRITICAL. Payments are about to fail",
    };
    format!(
        "{headline}\n{site}\nNetwork: {} ({})\nRelayer: {relayer}\nBalance: {} (low below {})\n{}",
        network.name,
        network.id,
        format_tokens(balance),
        format_tokens(low),
        if level == 0 { "Nothing to do." } else { "Send gas tokens to the relayer on this network." },
    )
}

/// Checks the relayer's balances of one environment and reports what is due. Returns how many reports were sent.
pub async fn watch_relayer(env: &Scope<'_>) -> Result<usize, ApiError> {
    let network = chains::load(env)?;
    // Only where payments are taken: elsewhere the relayer sends nothing.
    let (Some(_), Ok(key)) = (network.router, env.secret("RELAYER_KEY")) else {
        return Ok(0);
    };
    let relayer = x402::relayer_address(&key).ok_or_else(|| ApiError::internal("RELAYER_KEY is invalid"))?;
    let site = env.var("SITE").unwrap_or_else(|_| format!("environment {}", env.base()));
    let mut places = vec![(network.clone(), LOW_HERE)];
    places.extend(network.sources.iter().map(|s| (chains::source_network(env, &network, s), LOW_AT_SOURCE)));

    let mut sent = 0;
    for (place, default_low) in places {
        let low = place.relayer_low.as_deref().and_then(parse_tokens).or(parse_tokens(default_low)).unwrap_or(0);
        let balance = match chains::balance(&place, relayer).await {
            Ok(balance) => balance,
            Err(error) => {
                worker::console_warn!("watch: chain {} could not be read: {}", place.id, error.message);
                continue;
            }
        };
        let level = level(balance, low);
        let subject = format!("relayer:{}", place.id);
        if !guard::report_is_due(env.env(), env.base(), &subject, level).await {
            continue;
        }
        let text = message(&site, &place, relayer, balance, low, level);
        worker::console_warn!("watch: {}", text.replace('\n', " | "));
        // Remembered only once it was delivered: a report that could not be sent is tried again next time.
        if tell(env, &text).await {
            guard::reported(env.env(), env.base(), &subject, level).await;
            sent += 1;
        }
    }
    Ok(sent)
}

/// Sends `text` to the Telegram chat the deployment is configured with. False when it is not configured or
/// Telegram did not take it.
async fn tell(env: &Scope<'_>, text: &str) -> bool {
    let (Ok(token), Ok(chat)) = (env.env().secret("TELEGRAM_BOT_TOKEN"), env.env().secret("TELEGRAM_CHAT_ID")) else {
        return false;
    };
    let send = async {
        let headers = Headers::new();
        headers.set("Content-Type", "application/json").ok()?;
        let body = json!({ "chat_id": chat.to_string(), "text": text, "disable_web_page_preview": true });
        let mut init = RequestInit::new();
        init.with_method(Method::Post).with_headers(headers).with_body(Some(body.to_string().into()));
        // The token is part of the address: it is never logged.
        let url = format!("https://api.telegram.org/bot{token}/sendMessage");
        let response = Fetch::Request(Request::new_with_init(&url, &init).ok()?).send().await.ok()?;
        Some(response.status_code())
    };
    match send.await {
        Some(200) => true,
        status => {
            worker::console_warn!("watch: Telegram did not take a report (status {:?})", status);
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokens() {
        assert_eq!(parse_tokens("2"), Some(2_000_000_000_000_000_000));
        assert_eq!(parse_tokens("0.002"), Some(2_000_000_000_000_000));
        assert_eq!(parse_tokens(" 1.5 "), Some(1_500_000_000_000_000_000));
        assert_eq!(parse_tokens("0.000000000000000001"), Some(1));
        for bad in ["", ".5", "1e3", "-1", "0.0000000000000000001", "1,5", "0x10"] {
            assert_eq!(parse_tokens(bad), None, "{bad}");
        }
        assert_eq!(format_tokens(2_000_000_000_000_000_000), "2");
        assert_eq!(format_tokens(82_761_308_823_221_408), "0.082761");
        assert_eq!(format_tokens(1_999_999_999_999_999_999), "1.999999");
        assert_eq!(format_tokens(0), "0");
    }

    #[test]
    fn levels() {
        let low = parse_tokens("2").unwrap();
        assert_eq!(level(low, low), 0);
        assert_eq!(level(low - 1, low), 1);
        assert_eq!(level(low / 5, low), 1);
        assert_eq!(level(low / 5 - 1, low), 2);
        assert_eq!(level(0, low), 2);
        // No threshold: never low.
        assert_eq!(level(0, 0), 0);
    }

    #[test]
    fn the_message_says_where_what_and_what_to_do() {
        let network: Network = serde_json::from_value(
            json!({"id": 5042, "name": "Arc", "symbol": "USDC", "token": Address::ZERO, "contract": ""}),
        )
        .unwrap();
        let low = parse_tokens("2").unwrap();
        let text = message("https://sub3.dev", &network, Address::ZERO, low / 10, low, 2);
        assert!(
            text.contains("CRITICAL") && text.contains("Arc (5042)") && text.contains("Balance: 0.2 (low below 2)")
        );
        assert!(text.contains("https://sub3.dev") && text.contains("Send gas tokens"));
        assert!(message("s", &network, Address::ZERO, low, low, 0).contains("enough again"));
    }
}
