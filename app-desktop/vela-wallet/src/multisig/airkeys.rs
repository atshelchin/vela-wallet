//! Spec 110 I4 on the desktop: a multisig owner outside Vela with no network
//! — an AirKeys phone — added by filming its `accounts` code and approving by
//! Lumen Code. Every rule is the core's (`vela_core::airkeys`: reading
//! `accounts`, the request byte for byte, judging what is filmed, the
//! accounts kept); this is the shell's part, without gpui:
//!
//! - the accounts this device learned, kept under the core's key in the
//!   desktop's one store (B41): labels that decide what is offered, never
//!   authority ([`kept_for`], [`learn`]);
//! - the speed the person chose last (Fast first, B45);
//! - one ask's screens as state ([`Approve`]): the code, the filming, one
//!   wait of five minutes (B46), what was dropped and why (B43);
//! - the "Scan AirKeys" screens ([`Scan`]): one account fills the entry,
//!   several are picked.
//!
//! The machines do not change (B8): the press is "Sign with another
//! wallet"'s (`approve_outside`), the machine's `outside_sign` is answered by
//! camera instead of PeerConnect when it names the member pressed for
//! ([`Machines::claim_airkeys`](super::machines::Machines)), and the
//! approval goes back as the outside session's (`outside_answered`).
//!
//! Offered only where the desktop can film a phone
//! ([`crate::executor::lumen_camera::can_film`]): macOS. Windows and Linux
//! have no capture backend in this build, so neither "Scan AirKeys" nor
//! "Approve with AirKeys" is shown there.

use std::sync::Mutex;

use serde_json::Value;
use vela_core::airkeys::{self, Account, AccountsError, AskError, Drop, Filmed, Pending};
use vela_core::app::multisig_outside::session::SessionRequest;
use vela_core::lumen::{Code, Speed};
use vela_core::multisig::EcdsaApproval;

use crate::executor::storage;

/// Where the speed the person chose last is kept (the web's key).
pub const SPEED_KEY: &str = "vela.lumen.speed";

/// Whether AirKeys is offered on this desktop.
#[must_use]
pub fn offered() -> bool {
    crate::executor::lumen_camera::can_film()
}

// ---------------------------------------------------------------------------
// What this device learned (B41)
// ---------------------------------------------------------------------------

/// The record as last read, by the store's generation: the proposal sheet
/// asks for every member row on every frame.
static KEPT: Mutex<Option<(u64, Option<String>)>> = Mutex::new(None);

/// The record under the core's key, as the core reads it (a string).
fn stored() -> Option<String> {
    let generation = storage::generation();
    if let Ok(kept) = KEPT.lock()
        && let Some((at, record)) = kept.as_ref()
        && *at == generation
    {
        return record.clone();
    }
    let record = storage::read_value(airkeys::KEPT_KEY)
        .ok()
        .flatten()
        .map(|value| match value {
            Value::String(text) => text,
            other => other.to_string(),
        });
    if let Ok(mut kept) = KEPT.lock() {
        *kept = Some((generation, record.clone()));
    }
    record
}

/// The account this device learned for `address`: only then is "Approve
/// with AirKeys" offered for that member (B42).
#[must_use]
pub fn kept_for(address: &str) -> Option<Account> {
    airkeys::kept_for(stored().as_deref(), address)
}

/// Keep every EVM account a filmed `accounts` code named (B41).
pub fn learn(accounts: &[Account]) {
    let record = airkeys::keep(stored().as_deref(), accounts);
    let value = storage::stored_value(&record);
    if let Err(error) = storage::write_value(airkeys::KEPT_KEY, value) {
        // Not kept: nothing is offered later on a guess.
        eprintln!("[vela-wallet] airkeys: the accounts were not kept: {error}");
    }
}

/// The speed the person chose last; Fast at first (B45).
#[must_use]
pub fn kept_speed() -> Speed {
    match storage::read_value(SPEED_KEY).ok().flatten() {
        Some(Value::String(s)) => speed_of(&s).unwrap_or(Speed::Fast),
        _ => Speed::Fast,
    }
}

fn keep_speed(speed: Speed) {
    let _ = storage::write_value(SPEED_KEY, Value::String(speed_name(speed).to_owned()));
}

/// The three speeds, in the order the screen offers them.
pub const SPEEDS: [Speed; 3] = [Speed::Slow, Speed::Fast, Speed::Ultra];

#[must_use]
pub fn speed_name(speed: Speed) -> &'static str {
    match speed {
        Speed::Slow => "slow",
        Speed::Fast => "fast",
        Speed::Ultra => "ultra",
    }
}

#[must_use]
pub fn speed_of(name: &str) -> Option<Speed> {
    SPEEDS.into_iter().find(|s| speed_name(*s) == name)
}

// ---------------------------------------------------------------------------
// "Approve with AirKeys"
// ---------------------------------------------------------------------------

/// The machine's request for an outside approval, answered by camera: who
/// is asked (as this device learned them) and what.
#[derive(Clone, Debug, PartialEq)]
pub struct Ask {
    pub request: SessionRequest,
    pub account: Account,
}

/// The press waiting for the machine's request: which proposal, which
/// member.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Expected {
    pub chain_id: u64,
    pub safe_tx_hash: String,
    pub owner: String,
}

/// What the machine's request is to the press waiting for it.
#[derive(Clone, Debug, PartialEq)]
pub enum Claim {
    /// Not the one pressed for: the outside wallet's session answers it.
    NotOurs,
    /// Ours, and the member is one it may ask: the camera answers it.
    Ask(Box<Ask>),
    /// Ours, but the member is not one it names (or this device no longer
    /// keeps it): nothing is shown and nothing is asked.
    Cancelled,
}

/// The web's `claim`: the request is the press's when it is an approval
/// (not a send), for the same proposal; then answered by camera when it
/// names the member pressed for and this device keeps that member's
/// account.
#[must_use]
pub fn claim(
    expected: &Expected,
    request: &SessionRequest,
    kept: impl Fn(&str) -> Option<Account>,
) -> Claim {
    if request.send.is_some()
        || expected.chain_id != request.chain_id
        || !expected
            .safe_tx_hash
            .eq_ignore_ascii_case(&request.safe_tx_hash)
    {
        return Claim::NotOurs;
    }
    let named = request
        .owners
        .iter()
        .any(|o| o.eq_ignore_ascii_case(&expected.owner));
    match kept(&expected.owner) {
        Some(account) if named => Claim::Ask(Box::new(Ask {
            request: request.clone(),
            account,
        })),
        _ => Claim::Cancelled,
    }
}

/// Which of the ask's screens is up.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Step {
    /// The request as a code, the digits, the speeds, "Scan the answer".
    Code,
    /// The camera, for the answer.
    Film,
    /// The wait ended: nothing taken; "Start again".
    TimedOut,
    /// Over AirKeys' 1 MiB: not shown, not cut.
    TooLarge,
    /// The core made no request (it cannot be shown as a code).
    Cannot,
}

/// One "Approve with AirKeys": its screens' state. Time is the caller's (ms).
pub struct Approve {
    pub ask: Ask,
    pub step: Step,
    pub pending: Option<Pending>,
    /// The request as a code, while it is shown.
    pub code: Option<Code>,
    pub speed: Speed,
    /// Why the last file filmed was not taken (B43).
    pub dropped: Option<Drop>,
    /// When the wait ends (ms).
    pub until_ms: f64,
}

impl Approve {
    /// The ask's first request, shown from `now_ms`. `random`: 16 fresh
    /// bytes for its id; `seed`: the code's.
    #[must_use]
    pub fn new(ask: Ask, speed: Speed, random: &[u8; 16], seed: u32, now_ms: f64) -> Self {
        let mut approve = Self {
            ask,
            step: Step::Code,
            pending: None,
            code: None,
            speed,
            dropped: None,
            until_ms: 0.0,
        };
        approve.begin(random, seed, now_ms);
        approve
    }

    /// A new request — a new id — and one wait from now (B46). "Start
    /// again" is this.
    pub fn begin(&mut self, random: &[u8; 16], seed: u32, now_ms: f64) {
        self.dropped = None;
        self.code = None;
        self.pending = None;
        let made = airkeys::ask(
            random,
            &self.ask.account,
            self.ask.request.chain_id,
            &self.ask.request.safe,
            &self.ask.request.tx,
        );
        match made {
            Ok(pending) => {
                self.code = Some(airkeys::code(&pending, self.speed, seed));
                self.pending = Some(pending);
                self.step = Step::Code;
                #[allow(
                    clippy::cast_precision_loss,
                    clippy::allow_attributes,
                    reason = "five minutes in ms"
                )]
                let wait = airkeys::WAIT_MS as f64;
                self.until_ms = now_ms + wait;
            }
            Err(AskError::TooLarge { .. }) => self.step = Step::TooLarge,
            Err(_) => self.step = Step::Cannot,
        }
    }

    /// "Scan the answer": the camera's screen.
    pub fn film(&mut self) {
        if self.pending.is_some() {
            self.dropped = None;
            self.step = Step::Film;
        }
    }

    /// "Show the code again".
    pub fn show_code(&mut self) {
        if self.pending.is_some() {
            self.dropped = None;
            self.step = Step::Code;
        }
    }

    /// Another speed: the same cells, another frame rate; kept for next
    /// time.
    pub fn set_speed(&mut self, speed: Speed) {
        self.speed = speed;
        if let Some(code) = self.code.as_mut() {
            code.set_speed(speed);
        }
        keep_speed(speed);
    }

    /// The wait, read at `now_ms`: `true` when it just ended — the code and
    /// the camera close, nothing is taken.
    pub fn tick(&mut self, now_ms: f64) -> bool {
        if self.pending.is_none() || now_ms < self.until_ms {
            return false;
        }
        self.pending = None;
        self.code = None;
        self.dropped = None;
        self.step = Step::TimedOut;
        true
    }

    /// One file the camera read, judged by the core: the owner's approval,
    /// or `None` (dropped, with its line, and filming goes on).
    pub fn judge(&mut self, bytes: &[u8]) -> Option<EcdsaApproval> {
        let pending = self.pending.as_ref()?;
        match airkeys::judge(pending, bytes) {
            Filmed::Approved { approval } => Some(approval),
            Filmed::Dropped { why } => {
                self.dropped = Some(why);
                None
            }
        }
    }
}

/// The corpus key of a dropped answer's line (`home.multisig.airkeys.*`).
#[must_use]
pub fn dropped_key(why: Drop) -> &'static str {
    match why {
        Drop::NotAnAnswer => "airkeys.notAnswer",
        Drop::OtherRequest => "airkeys.otherRequest",
        Drop::NoMatch => "airkeys.noMatch",
    }
}

// ---------------------------------------------------------------------------
// "Scan AirKeys"
// ---------------------------------------------------------------------------

/// What a filmed file was to "Scan AirKeys".
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Scanned {
    /// Not an `accounts` code, or one with no EVM account: one line, and
    /// filming goes on.
    Dropped,
    /// One EVM account: it fills the entry.
    One(Account),
    /// Several: the person picks one on a screen of its own.
    Several,
}

/// "Scan AirKeys": the filming screen, then (for several accounts) the pick.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Scan {
    /// The accounts to pick from, once a code with several was read.
    pub found: Option<Vec<Account>>,
    /// Why the last file was not read.
    pub dropped: Option<AccountsError>,
}

impl Scan {
    /// One filmed file. Every EVM account it names is kept (B41).
    pub fn read(&mut self, bytes: &[u8], keep: impl FnOnce(&[Account])) -> Scanned {
        match airkeys::read_accounts(bytes) {
            Err(why) => {
                self.dropped = Some(why);
                Scanned::Dropped
            }
            Ok(accounts) => {
                keep(&accounts);
                self.dropped = None;
                if let [one] = accounts.as_slice() {
                    Scanned::One(one.clone())
                } else {
                    self.found = Some(accounts);
                    Scanned::Several
                }
            }
        }
    }
}

/// The corpus key of a code "Scan AirKeys" did not read.
#[must_use]
pub fn scan_dropped_key(why: AccountsError) -> &'static str {
    match why {
        AccountsError::NotAccounts => "airkeys.notAccounts",
        AccountsError::NoEvm => "airkeys.noEvm",
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]
mod tests {
    use super::*;
    use vela_core::multisig::SafeTx;

    /// An owner's key: (key, address as EIP-55).
    fn owner(seed: u8) -> (k256::ecdsa::SigningKey, String) {
        let key = k256::ecdsa::SigningKey::from_slice(&[seed; 32]).unwrap();
        let point = key.verifying_key().to_sec1_point(false);
        let hash = vela_core::primitives::keccak256(&point.as_bytes()[1..]);
        let lower = vela_core::primitives::to_hex(&hash[12..], true);
        (
            key,
            vela_core::primitives::checksum_address(&lower).unwrap(),
        )
    }

    fn sign(key: &k256::ecdsa::SigningKey, digest: &str) -> String {
        let bytes = vela_core::primitives::from_hex(digest).unwrap();
        let (sig, id) = key.sign_prehash_recoverable(&bytes);
        let mut out = sig.to_bytes().to_vec();
        out.push(27 + id.to_byte());
        vela_core::primitives::to_hex(&out, true)
    }

    const SAFE: &str = "0x14fB1fB21751E29F7Ec48dC450017552E3D1eA5c";

    fn request(owners: Vec<String>) -> SessionRequest {
        SessionRequest {
            chain_id: 100,
            safe: SAFE.to_owned(),
            tx: SafeTx {
                to: "0x000000000000000000000000000000000000bEEF".to_owned(),
                value: "250000000000000000".to_owned(),
                data: "0x".to_owned(),
                operation: 0,
                safe_tx_gas: "0".to_owned(),
                base_gas: "0".to_owned(),
                gas_price: "0".to_owned(),
                gas_token: "0x0000000000000000000000000000000000000000".to_owned(),
                refund_receiver: "0x0000000000000000000000000000000000000000".to_owned(),
                nonce: "3".to_owned(),
            },
            safe_tx_hash: "0xab".to_owned(),
            owners,
            send: None,
            genesis: None,
        }
    }

    fn answer(pending: &Pending, signature: &str, id: &str) -> Vec<u8> {
        serde_json::json!({
            "airkeys": 1,
            "type": "evm-signed",
            "id": id,
            "address": pending.from.address,
            "digest": pending.safe_tx_hash,
            "signature": signature,
        })
        .to_string()
        .into_bytes()
    }

    #[test]
    fn the_press_claims_only_its_own_proposal_and_member() {
        let (_, address) = owner(7);
        let account = Account {
            index: 0,
            address: address.clone(),
        };
        let expected = Expected {
            chain_id: 100,
            safe_tx_hash: "0xAB".to_owned(),
            owner: address.to_lowercase(),
        };
        let kept = |a: &str| a.eq_ignore_ascii_case(&address).then(|| account.clone());
        let mine = request(vec![address.to_lowercase()]);
        assert!(matches!(claim(&expected, &mine, kept), Claim::Ask(a) if a.account == account));
        // another proposal, another chain, a send: not ours
        let mut other = mine.clone();
        other.safe_tx_hash = "0xcd".to_owned();
        assert_eq!(claim(&expected, &other, kept), Claim::NotOurs);
        let mut chain = mine.clone();
        chain.chain_id = 1;
        assert_eq!(claim(&expected, &chain, kept), Claim::NotOurs);
        // ours, but the member is not one the request may ask: nothing asked
        let not_named = request(vec![
            "0x1111111111111111111111111111111111111111".to_owned(),
        ]);
        assert_eq!(claim(&expected, &not_named, kept), Claim::Cancelled);
        // ours, but this device does not keep the member
        assert_eq!(claim(&expected, &mine, |_| None), Claim::Cancelled);
    }

    /// The whole ask: the request carries the digits of the safeTxHash; a
    /// code that is no answer, another request's answer, another key's and a
    /// high `s` are dropped with their lines; the owner's is the `ecdsa`
    /// approval.
    #[test]
    fn an_ask_takes_only_the_owners_answer_to_it() {
        let (key, address) = owner(7);
        let (other_key, _) = owner(9);
        let mut req = request(vec![address.to_lowercase()]);
        req.safe_tx_hash = vela_core::multisig::safe_tx_hash(100, SAFE, &req.tx).unwrap();
        let ask = Ask {
            request: req.clone(),
            account: Account {
                index: 0,
                address: address.clone(),
            },
        };
        let mut approve = Approve::new(ask, Speed::Fast, &[1; 16], 5, 1_000.0);
        assert_eq!(approve.step, Step::Code);
        let pending = approve.pending.clone().unwrap();
        assert_eq!(pending.digits, req.safe_tx_hash[2..10]);
        assert_eq!(pending.id, "01".repeat(16));
        assert!(approve.code.is_some());

        approve.film();
        assert_eq!(approve.step, Step::Film);
        assert_eq!(
            approve.judge(b"{\"airkeys\":1,\"type\":\"accounts\"}"),
            None
        );
        assert_eq!(approve.dropped, Some(Drop::NotAnAnswer));
        let good = sign(&key, &pending.safe_tx_hash);
        assert_eq!(
            approve.judge(&answer(&pending, &good, &"f".repeat(32))),
            None
        );
        assert_eq!(approve.dropped, Some(Drop::OtherRequest));
        let theirs = sign(&other_key, &pending.safe_tx_hash);
        assert_eq!(approve.judge(&answer(&pending, &theirs, &pending.id)), None);
        assert_eq!(approve.dropped, Some(Drop::NoMatch));
        // the same signature in its high-s form
        let raw = vela_core::primitives::from_hex(&good).unwrap();
        let mut high = raw[..32].to_vec();
        high.extend_from_slice(&order_minus(&raw[32..64]));
        high.push(if raw[64] == 27 { 28 } else { 27 });
        let high = vela_core::primitives::to_hex(&high, true);
        assert_eq!(approve.judge(&answer(&pending, &high, &pending.id)), None);
        assert_eq!(approve.dropped, Some(Drop::NoMatch));
        // the owner's own
        let approval = approve
            .judge(&answer(&pending, &good, &pending.id))
            .unwrap();
        assert!(approval.owner.eq_ignore_ascii_case(&address));
        assert_eq!(approval.signature, good);
    }

    /// secp256k1's order minus `s` (32 bytes, big-endian).
    fn order_minus(s: &[u8]) -> [u8; 32] {
        let n = vela_core::primitives::from_hex(
            "0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141",
        )
        .unwrap();
        let mut out = [0u8; 32];
        let mut borrow = 0i16;
        for i in (0..32).rev() {
            let d = i16::from(n[i]) - i16::from(s[i]) - borrow;
            borrow = i16::from(d < 0);
            out[i] = u8::try_from(d.rem_euclid(256)).unwrap();
        }
        out
    }

    #[test]
    fn one_wait_then_start_again_with_a_new_id() {
        let (_, address) = owner(7);
        let mut req = request(vec![address.to_lowercase()]);
        req.safe_tx_hash = vela_core::multisig::safe_tx_hash(100, SAFE, &req.tx).unwrap();
        let ask = Ask {
            request: req,
            account: Account { index: 3, address },
        };
        let mut approve = Approve::new(ask, Speed::Slow, &[1; 16], 5, 0.0);
        approve.film();
        assert!(!approve.tick(299_999.0));
        assert!(approve.tick(300_000.0), "five minutes from the code");
        assert_eq!(approve.step, Step::TimedOut);
        assert!(approve.pending.is_none() && approve.code.is_none());
        assert_eq!(
            approve.judge(b"{}"),
            None,
            "nothing is taken after the wait"
        );
        approve.begin(&[2; 16], 6, 400_000.0);
        assert_eq!(approve.step, Step::Code);
        assert_eq!(approve.pending.as_ref().unwrap().id, "02".repeat(16));
        assert!(!approve.tick(699_999.0));
    }

    #[test]
    fn a_request_that_cannot_be_made_is_said_never_shown() {
        let (_, address) = owner(7);
        let mut req = request(vec![address.to_lowercase()]);
        req.safe = "not a safe".to_owned();
        let ask = Ask {
            request: req.clone(),
            account: Account {
                index: 0,
                address: address.clone(),
            },
        };
        let approve = Approve::new(ask, Speed::Fast, &[1; 16], 5, 0.0);
        assert_eq!(approve.step, Step::Cannot);
        assert!(approve.code.is_none());
        // over AirKeys' 1 MiB: too large, not cut
        let mut big = request(vec![address.to_lowercase()]);
        big.tx.data = format!("0x{}", "ab".repeat(600 * 1024));
        let ask = Ask {
            request: big,
            account: Account { index: 0, address },
        };
        let approve = Approve::new(ask, Speed::Fast, &[1; 16], 5, 0.0);
        assert_eq!(approve.step, Step::TooLarge);
        assert!(approve.code.is_none());
    }

    #[test]
    fn scan_airkeys_takes_one_account_offers_several_and_drops_the_rest() {
        let (_, a) = owner(7);
        let (_, b) = owner(9);
        let one = format!(
            r#"{{"airkeys":1,"type":"accounts","accounts":[{{"network":"evm","index":0,"address":"{a}"}}]}}"#
        );
        let two = format!(
            r#"{{"airkeys":1,"type":"accounts","accounts":[{{"network":"evm","index":0,"address":"{a}"}},{{"network":"evm","index":1,"address":"{b}"}}]}}"#
        );
        let mut kept = Vec::new();
        let mut scan = Scan::default();
        assert_eq!(
            scan.read(b"{\"airkeys\":1}", |_| panic!("kept")),
            Scanned::Dropped
        );
        assert_eq!(scan.dropped, Some(AccountsError::NotAccounts));
        assert_eq!(
            scan.read(one.as_bytes(), |l| kept.extend_from_slice(l)),
            Scanned::One(Account {
                index: 0,
                address: a.clone()
            })
        );
        assert_eq!(scan.dropped, None);
        assert_eq!(
            scan.read(two.as_bytes(), |l| kept.extend_from_slice(l)),
            Scanned::Several
        );
        assert_eq!(scan.found.as_ref().map(Vec::len), Some(2));
        assert_eq!(kept.len(), 3, "every EVM account read is kept");
    }

    #[test]
    fn speeds_have_the_webs_names() {
        for speed in SPEEDS {
            assert_eq!(speed_of(speed_name(speed)), Some(speed));
        }
        assert_eq!(speed_of("warp"), None);
    }
}
