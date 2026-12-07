use super::*;
use p256::ecdsa::{signature::hazmat::PrehashSigner, Signature, SigningKey};

const SITE: &str = "https://elume.dev";
const INSTALLATION: &str = "AAECAwQFBgcICQoLDA0ODw";
const NOW: u64 = 1_795_000_000_000; // 2026-11-18T…
const NONCE: &str = "3f9c0a1b2c3d4e5f60718293a4b5c6d7";

fn key() -> SigningKey {
    SigningKey::from_slice(&[7u8; 32]).unwrap()
}

/// The fixed key's `04‖x‖y`, and the Safe it makes.
fn safe() -> (String, String) {
    let point = key().verifying_key().to_sec1_point(false);
    let public = to_hex(point.as_bytes(), false);
    let address =
        crate::safe::compute_safe_address(&point.as_bytes()[1..33], &point.as_bytes()[33..65])
            .unwrap()
            .address;
    (public, address)
}

fn keys() -> Vec<WalletKey> {
    vec![WalletKey {
        credential_id: "a1b2c3".into(),
        public_key_hex: safe().0,
    }]
}

fn nonce_body(site: &str, domain: &str, chain: u64) -> String {
    json!({
        "nonce": NONCE,
        "issuedAt": "2026-11-18T11:06:40.000Z",
        "expiresAt": "2026-11-18T11:16:40.000Z",
        "domain": domain,
        "uri": site,
        "chainId": chain,
        "version": "1"
    })
    .to_string()
}

fn pending() -> Pending {
    sign_request(
        SITE,
        &safe().1,
        INSTALLATION,
        "Chrome extension",
        200,
        &nonce_body(SITE, "elume.dev", 5_042_002),
        NOW,
    )
    .unwrap()
}

/// A passkey's answer over `digest`, as SignThis's page makes one.
fn assertion_over(digest: &[u8]) -> Assertion {
    let mut auth = sha256(b"getvela.app");
    auth.extend_from_slice(&[0x05, 0, 0, 0, 1]);
    let client = format!(
        r#"{{"type":"webauthn.get","challenge":"{}","origin":"https://signthis.getvela.app","crossOrigin":false}}"#,
        URL_SAFE_NO_PAD.encode(digest)
    );
    let hash = crate::webauthn::webauthn_signing_hash(&auth, client.as_bytes());
    let signature: Signature = key().sign_prehash(&hash).unwrap();
    let signature = signature.normalize_s();
    Assertion {
        credential_id: "a1b2c3".into(),
        signature_hex: to_hex(signature.to_der().as_bytes(), false),
        authenticator_data_hex: to_hex(&auth, false),
        client_data_json_hex: to_hex(client.as_bytes(), false),
    }
}

#[test]
fn the_message_is_elumes_text_line_by_line() {
    let p = pending();
    let address = checksum_address(&safe().1).unwrap();
    assert_eq!(
        p.message,
        format!(
            "elume.dev wants you to sign in with your Ethereum account:\n{address}\n\nLet this Vela Wallet use your Elume account.\n\nURI: https://elume.dev\nVersion: 1\nChain ID: 5042002\nNonce: {NONCE}\nIssued At: 2026-11-18T11:06:40.000Z\nExpiration Time: 2026-11-18T11:16:40.000Z\nResources:\n- urn:elume:installation:{INSTALLATION}\n- urn:elume:label:Chrome%20extension"
        )
    );
    assert!(!p.message.ends_with('\n'));
    assert_eq!(p.account, address);
    assert_eq!(p.chain_id, 5_042_002);
    assert_eq!(p.method, "personal_sign");
    assert_eq!(p.params[0], to_hex(p.message.as_bytes(), true));
    assert_eq!(p.params[1], address);
    assert_eq!(p.expires_at_ms, iso_ms("2026-11-18T11:16:40.000Z").unwrap());
}

#[test]
fn the_digest_is_the_core_s_own_for_that_message_on_that_chain() {
    // The digest the SignThis request must be over is exactly what the core
    // computes for a personal_sign of that text, on the nonce's chain.
    let p = pending();
    let input = crate::trusted_signer::RequestInput {
        method: "personal_sign",
        params: p.params.clone(),
        origin: "",
        chain_id: p.chain_id,
        chain_name: None,
        native_symbol: None,
        account: &p.account,
        account_name: Some("Savings"),
        credential_ids_hex: &["a1b2c3".to_owned()],
        key_route: None,
        user_op: None,
        calls: &[],
        origin_seen_by_browser: false,
    };
    let digest = from_hex(&p.digest_hex).unwrap();
    let request = crate::signthis::request(&input, &[9u8; 16])
        .and_then(|request| crate::signthis::over_digest(request, &digest))
        .unwrap();
    assert_eq!(request.kind, crate::signthis::Kind::PersonalSign);
    // Asked by the wallet itself: no site claim; the text is what is signed.
    assert!(!request.bytes.contains("\"site\""));
    assert!(request
        .bytes
        .contains(&to_hex(p.message.as_bytes(), true)[2..]));
    assert!(request.bytes.contains("\"chainId\":5042002") || request.bytes.contains("5042002"));
    // A chain that is not the nonce's makes another digest.
    let other = crate::trusted_signer::RequestInput {
        chain_id: 100,
        ..input
    };
    assert!(crate::signthis::request(&other, &[9u8; 16])
        .and_then(|request| crate::signthis::over_digest(request, &digest))
        .is_err());
}

#[test]
fn the_label_is_percent_encoded_as_encode_uri_component() {
    assert_eq!(encode_uri_component("iPhone"), "iPhone");
    assert_eq!(encode_uri_component("Mac (work)"), "Mac%20(work)");
    assert_eq!(
        encode_uri_component("a/b?c#d&e=f+g"),
        "a%2Fb%3Fc%23d%26e%3Df%2Bg"
    );
    assert_eq!(encode_uri_component("-_.!~*'()"), "-_.!~*'()");
    assert_eq!(encode_uri_component("你好"), "%E4%BD%A0%E5%A5%BD");
    assert_eq!(encode_uri_component("é"), "%C3%A9");
}

#[test]
fn labels_and_installations_follow_elumes_rules() {
    assert!(label_ok("iPhone"));
    assert!(label_ok("Chrome extension"));
    assert!(!label_ok(""));
    assert!(!label_ok(" Mac"));
    assert!(!label_ok("Mac "));
    assert!(!label_ok("a\u{200B}b"));
    assert!(!label_ok("a\u{202E}b"));
    assert!(!label_ok("a\tb"));
    assert!(!label_ok(&"x".repeat(65)));
    assert!(label_ok(&"x".repeat(64)));
    assert_eq!(installation_id(&[0u8; 32]).len(), 22);
    assert!(installation_ok(&installation_id(&[0xffu8; 16])));
    assert!(!installation_ok("short"));
    assert!(!installation_ok("AAECAwQFBgcICQoLDA0OD+"));
    for bad in ["x", " Mac", "a\u{2066}b"] {
        assert!(
            matches!(
                sign_request(
                    SITE,
                    &safe().1,
                    INSTALLATION,
                    bad,
                    200,
                    &nonce_body(SITE, "elume.dev", 5_042_002),
                    NOW
                ),
                Err(LinkError::Malformed(_))
            ) || bad == "x"
        );
    }
}

#[test]
fn the_site_is_https_or_a_loopback_test_site() {
    assert_eq!(
        site("https://elume.dev/").unwrap(),
        ("https://elume.dev".into(), "elume.dev".into())
    );
    assert_eq!(
        site("http://localhost:5199").unwrap(),
        ("http://localhost:5199".into(), "localhost:5199".into())
    );
    assert!(site("http://elume.dev").is_err());
    assert!(site("https://elume.dev/inspect").is_err());
    assert!(site("https://user@elume.dev").is_err());
    assert!(site("https://elume.dev?x").is_err());
    assert!(site("https://Elume.dev").is_err());
    assert!(site("elume.dev").is_err());
    assert!(site("http://192.168.1.2:80").is_err());
    assert_eq!(
        begin("https://elume.dev").unwrap(),
        HttpRequest {
            method: "POST".into(),
            url: "https://elume.dev/api/v1/clients/nonce".into(),
            bearer: None,
            body: Some("{}".into()),
        }
    );
}

#[test]
fn the_nonce_answer_is_read_strictly() {
    let go = |site_: &str, body: &str, now: u64| {
        sign_request(site_, &safe().1, INSTALLATION, "Web", 200, body, now)
    };
    let good = nonce_body(SITE, "elume.dev", 5_042_002);
    assert!(go(SITE, &good, NOW).is_ok());
    // Arc, the main network (O3), too.
    assert!(go(SITE, &nonce_body(SITE, "elume.dev", 5_042), NOW).is_ok());
    // Another chain: refused before anything is signed.
    assert_eq!(
        go(SITE, &nonce_body(SITE, "elume.dev", 1), NOW),
        Err(LinkError::NotOurs("chain 1".into()))
    );
    // Another domain or URI than the Elume asked.
    assert_eq!(
        go(SITE, &nonce_body(SITE, "evil.example", 5_042_002), NOW),
        Err(LinkError::NotOurs("domain".into()))
    );
    assert_eq!(
        go(
            SITE,
            &nonce_body("https://evil.example", "elume.dev", 5_042_002),
            NOW
        ),
        Err(LinkError::NotOurs("uri".into()))
    );
    // A nonce run out already.
    assert_eq!(go(SITE, &good, NOW + 11 * 60_000), Err(LinkError::Expired));
    // Not the shapes Elume writes.
    assert!(matches!(
        go(SITE, &good.replace(NONCE, "ABC"), NOW),
        Err(LinkError::Malformed(_))
    ));
    assert!(matches!(
        go(
            SITE,
            &good.replace("\"version\":\"1\"", "\"version\":\"2\""),
            NOW
        ),
        Err(LinkError::Malformed(_))
    ));
    assert!(matches!(
        go(
            SITE,
            &good.replace("2026-11-18T11:06:40.000Z", "yesterday"),
            NOW
        ),
        Err(LinkError::Malformed(_))
    ));
    assert!(matches!(go(SITE, "[]", NOW), Err(LinkError::Malformed(_))));
    // Elume's refusals.
    let refused = |status: u16, body: &str| {
        sign_request(SITE, &safe().1, INSTALLATION, "Web", status, body, NOW)
    };
    assert_eq!(
        refused(503, r#"{"code":"not_configured","error":"x"}"#),
        Err(LinkError::NotConfigured)
    );
    assert_eq!(
        refused(429, r#"{"code":"rate_limited"}"#),
        Err(LinkError::Unavailable)
    );
    assert_eq!(refused(502, "<html>"), Err(LinkError::Unavailable));
    assert_eq!(
        refused(400, r#"{"code":"invalid_request","field":"body"}"#),
        Err(LinkError::Refused("invalid_request: body".into()))
    );
    // A local Elume: its own domain and URI.
    assert!(go(
        "http://localhost:5199",
        &nonce_body("http://localhost:5199", "localhost:5199", 5_042_002),
        NOW
    )
    .is_ok());
}

#[test]
fn the_exchange_carries_the_account_s_signature_over_this_sign_in() {
    let p = pending();
    let digest = from_hex(&p.digest_hex).unwrap();
    let request = exchange(&p, &assertion_over(&digest), &keys(), None, NOW).unwrap();
    assert_eq!(request.method, "POST");
    assert_eq!(request.url, "https://elume.dev/api/v1/clients");
    assert_eq!(request.bearer, None);
    let body: Value = serde_json::from_str(request.body.as_deref().unwrap()).unwrap();
    assert_eq!(
        body.as_object().unwrap().keys().collect::<Vec<_>>(),
        ["installation", "label", "message", "signature"]
    );
    assert_eq!(body["message"], p.message);
    assert_eq!(body["installation"], INSTALLATION);
    assert_eq!(body["label"], "Chrome extension");
    // Unread code: ERC-6492's envelope, which ends with its magic.
    let signature = body["signature"].as_str().unwrap();
    assert!(signature.ends_with(&"6492".repeat(16)));
    // Code read and present: the plain ERC-1271 signature.
    let deployed = exchange(&p, &assertion_over(&digest), &keys(), Some("0x6080"), NOW).unwrap();
    let plain: Value = serde_json::from_str(deployed.body.as_deref().unwrap()).unwrap();
    assert!(!plain["signature"].as_str().unwrap().ends_with("6492"));
    assert!(signature.contains(&plain["signature"].as_str().unwrap()[2..]));
    // No code there: wrapped.
    let empty = exchange(&p, &assertion_over(&digest), &keys(), Some("0x"), NOW).unwrap();
    assert!(empty.body.unwrap().contains(&"6492".repeat(16)));
}

#[test]
fn nothing_else_is_sent_as_this_sign_in() {
    let p = pending();
    let digest = from_hex(&p.digest_hex).unwrap();
    // A signature over something else.
    assert!(matches!(
        exchange(&p, &assertion_over(&[1u8; 32]), &keys(), None, NOW),
        Err(LinkError::Malformed(_))
    ));
    // After the nonce's end.
    assert_eq!(
        exchange(&p, &assertion_over(&digest), &keys(), None, p.expires_at_ms),
        Err(LinkError::Expired)
    );
    // Keys that do not make the account.
    let other = vec![WalletKey {
        credential_id: "a1b2c3".into(),
        public_key_hex: to_hex(
            SigningKey::from_slice(&[8u8; 32])
                .unwrap()
                .verifying_key()
                .to_sec1_point(false)
                .as_bytes(),
            false,
        ),
    }];
    assert!(exchange(&p, &assertion_over(&digest), &other, None, NOW).is_err());
}

const OK: &str = r#"{"client_token":"elume_ct_AbC-_9","client_id":"cl_0123456789abcdef0123456789abcdef","address":"ADDR","expires_at":"2027-02-16T11:06:40.000Z"}"#;

#[test]
fn the_answer_is_the_credential_or_why_not() {
    let p = pending();
    let ok = OK.replace("ADDR", &p.account.to_ascii_lowercase());
    let credential = accept(&p, 200, &ok, NOW).unwrap();
    assert_eq!(
        credential,
        Credential {
            site: SITE.into(),
            address: p.account.to_ascii_lowercase(),
            client_id: "cl_0123456789abcdef0123456789abcdef".into(),
            client_token: "elume_ct_AbC-_9".into(),
            installation: INSTALLATION.into(),
            expires_at_ms: iso_ms("2027-02-16T11:06:40.000Z").unwrap(),
        }
    );
    // Another account's credential is not this sign-in's.
    let other = OK.replace("ADDR", "0x0000000000000000000000000000000000000001");
    assert_eq!(
        accept(&p, 200, &other, NOW),
        Err(LinkError::NotOurs("address".into()))
    );
    assert!(matches!(
        accept(&p, 200, &ok.replace("elume_ct_", "jwt_"), NOW),
        Err(LinkError::Malformed(_))
    ));
    assert!(matches!(
        accept(&p, 200, &ok.replace("cl_0123", "cl_01/3"), NOW),
        Err(LinkError::Malformed(_))
    ));
    // Elume's refusals, as its table lists them.
    for (status, body, want) in [
        (
            401,
            r#"{"code":"sign_in","reason":"nonce_used"}"#,
            LinkError::SignIn("nonce_used".into()),
        ),
        (
            401,
            r#"{"code":"sign_in","reason":"signature","chainId":5042002}"#,
            LinkError::SignIn("signature".into()),
        ),
        (
            400,
            r#"{"code":"invalid_request","field":"message","rule":"statement"}"#,
            LinkError::Refused("invalid_request: statement".into()),
        ),
        (
            409,
            r#"{"code":"conflict"}"#,
            LinkError::Refused("conflict".into()),
        ),
        (503, r#"{"code":"upstream"}"#, LinkError::Unavailable),
        (
            503,
            r#"{"code":"not_configured"}"#,
            LinkError::NotConfigured,
        ),
    ] {
        assert_eq!(accept(&p, status, body, NOW), Err(want));
    }
}

fn credential() -> Credential {
    let p = pending();
    accept(
        &p,
        200,
        &OK.replace("ADDR", &p.account.to_ascii_lowercase()),
        NOW,
    )
    .unwrap()
}

#[test]
fn a_credential_lives_ninety_days_from_its_last_use() {
    let c = credential();
    assert!(is_live(&c, NOW));
    assert!(!is_live(&c, c.expires_at_ms));
    let later = c.expires_at_ms - 1;
    let moved = touched(&c, later);
    assert_eq!(moved.expires_at_ms, later + LIFE_MS);
    // A use never shortens it.
    assert_eq!(touched(&moved, NOW).expires_at_ms, moved.expires_at_ms);
}

#[test]
fn disconnect_asks_elume_to_remove_this_client_with_its_own_token() {
    let c = credential();
    assert_eq!(
        disconnect(&c),
        HttpRequest {
            method: "DELETE".into(),
            url: "https://elume.dev/api/v1/clients/cl_0123456789abcdef0123456789abcdef".into(),
            bearer: Some("elume_ct_AbC-_9".into()),
            body: None,
        }
    );
    assert_eq!(
        disconnected(200, r#"{"client_id":"cl_x","removed":true}"#),
        Ok(())
    );
    // Already gone is gone.
    assert_eq!(
        disconnected(401, r#"{"code":"sign_in","reason":"client_unknown"}"#),
        Ok(())
    );
    assert_eq!(disconnected(503, "{}"), Err(LinkError::Unavailable));
    assert!(disconnected(200, "{}").is_err());
}

#[test]
fn the_account_is_its_plan_and_points() {
    let c = credential();
    let r = account_request(&c);
    assert_eq!(
        (r.method.as_str(), r.url.as_str()),
        ("GET", "https://elume.dev/api/v1/account")
    );
    assert_eq!(r.bearer.as_deref(), Some("elume_ct_AbC-_9"));
    let body = r#"{"address":"0x…","membership":{"active":true,"tier":"pro","level":1,"end":1797757045},"points":{"left":398,"plan":{"left":299,"used":1,"quota":300,"ends":1797757045},"pack":99,"frozen":0},"purchase":{},"billing":"sandbox","pending":false}"#;
    assert_eq!(
        account(200, body).unwrap(),
        AccountView {
            plan: Some("pro".into()),
            plan_ends_ms: Some(1_797_757_045_000),
            points_left: Some(398),
            billing: "sandbox".into(),
        }
    );
    let none = r#"{"address":"0x…","membership":null,"points":{"left":0,"plan":null,"pack":5,"frozen":5},"billing":"sandbox"}"#;
    assert_eq!(account(200, none).unwrap().plan, None);
    assert_eq!(
        account(401, r#"{"code":"sign_in","reason":"client_expired"}"#),
        Err(LinkError::SignIn("client_expired".into()))
    );
    assert_eq!(
        account_url("https://elume.dev/"),
        "https://elume.dev/account"
    );
}

#[test]
fn the_store_holds_one_credential_per_elume_and_account() {
    let c = credential();
    let store = kept("", &c);
    assert_eq!(stored(&store, SITE, &c.address), Some(c.clone()));
    assert_eq!(
        stored(
            &store,
            SITE,
            &c.address.to_ascii_uppercase().replace("0X", "0x")
        ),
        Some(c.clone())
    );
    assert_eq!(stored(&store, "http://localhost:5199", &c.address), None);
    let again = Credential {
        client_token: "elume_ct_new".into(),
        ..c.clone()
    };
    let store = kept(&store, &again);
    assert_eq!(read_store(&store).clients.len(), 1);
    assert_eq!(
        stored(&store, SITE, &c.address).unwrap().client_token,
        "elume_ct_new"
    );
    let store = forgotten(&store, SITE, &c.address);
    assert_eq!(stored(&store, SITE, &c.address), None);
    // A record that does not read is an empty one.
    assert_eq!(stored("{not json", SITE, &c.address), None);
}

/// A SignThis request as the core builds one, with claims, credentials and
/// route hints.
fn signthis_request() -> crate::signthis::SignThisRequest {
    let p = pending();
    let route = crate::signing_venue::KeyRoute::new("a1b2c3", "platform", "internal,hybrid");
    let input = crate::trusted_signer::RequestInput {
        method: "personal_sign",
        params: json!(["0x68656c6c6f", p.account]),
        origin: "https://app.example",
        chain_id: 100,
        chain_name: None,
        native_symbol: None,
        account: &p.account,
        account_name: Some("Savings"),
        credential_ids_hex: &["a1b2c3".to_owned()],
        key_route: Some(&route),
        user_op: None,
        calls: &[],
        origin_seen_by_browser: false,
    };
    crate::signthis::request(&input, &[0xabu8; 16]).unwrap()
}

#[test]
fn elume_is_sent_the_request_without_what_it_does_not_need() {
    let request = signthis_request();
    assert!(request.bytes.contains("\"claims\""));
    assert!(request.bytes.contains("\"credentials\""));
    assert!(request.bytes.contains("\"route\""));
    let (sent, id, expect) = for_elume(&request.bytes).unwrap();
    assert!(!sent.contains("claims"));
    assert!(!sent.contains("Savings"));
    assert!(!sent.contains("app.example"));
    assert!(!sent.contains("credentials"));
    assert!(!sent.contains("a1b2c3"));
    assert!(!sent.contains("route"));
    assert_eq!(id, request.id);
    assert_eq!(expect, to_hex(&request.expect, true));
    // The recipe and expect are the request's, untouched.
    let original: Value = serde_json::from_str(&request.bytes).unwrap();
    let ours: Value = serde_json::from_str(&sent).unwrap();
    assert_eq!(original["params"]["challenge"], ours["params"]["challenge"]);
    assert_eq!(original["params"]["expect"], ours["params"]["expect"]);
    assert_eq!(original["rpId"], ours["rpId"]);
    // A passkey's creation: nothing to explain.
    assert_eq!(
        for_elume(
            &request
                .bytes
                .replace("\"method\":\"get\"", "\"method\":\"create\"")
        ),
        Err(ExplainRefusal::NotExplained)
    );
    assert!(for_elume("not json").is_err());
}

#[test]
fn the_explanation_is_asked_only_with_a_live_credential() {
    let request = signthis_request();
    assert_eq!(
        explain_request(None, &request.bytes, "en", NOW),
        Err(ExplainRefusal::SignIn)
    );
    let c = credential();
    assert_eq!(
        explain_request(Some(&c), &request.bytes, "en", c.expires_at_ms),
        Err(ExplainRefusal::SignIn)
    );
    let e = explain_request(Some(&c), &request.bytes, "zh_CN", NOW).unwrap();
    assert_eq!(e.request.method, "POST");
    assert_eq!(e.request.url, "https://elume.dev/api/v1/inspect");
    assert_eq!(e.request.bearer.as_deref(), Some("elume_ct_AbC-_9"));
    let body: Value = serde_json::from_str(e.request.body.as_deref().unwrap()).unwrap();
    assert_eq!(
        body.as_object().unwrap().keys().collect::<Vec<_>>(),
        ["explain", "fields", "locale", "signthis"]
    );
    assert_eq!(body["fields"], "gist");
    assert_eq!(body["explain"], true);
    assert_eq!(body["locale"], "zh");
    assert_eq!(body["signthis"], e.sent);
    assert_eq!(e.request_hash, to_hex(&sha256(e.sent.as_bytes()), true));
}

#[test]
fn the_locale_is_one_elume_writes_in() {
    assert_eq!(explain_locale("zh"), "zh");
    assert_eq!(explain_locale("zh-Hans"), "zh");
    assert_eq!(explain_locale("zh_tw"), "en");
    assert_eq!(explain_locale("zh-HK"), "en");
    assert_eq!(explain_locale("ja"), "en");
    assert_eq!(explain_locale("en"), "en");
}

fn explaining() -> Explaining {
    explain_request(Some(&credential()), &signthis_request().bytes, "en", NOW).unwrap()
}

fn answer_of(e: &Explaining, explanation: &Value, watch: &Value) -> String {
    json!({
        "overview": {},
        "layers": {},
        "brief": { "lead": null, "also": [], "watch": watch, "unknown": [] },
        "gist": {},
        "accounts": [],
        "explanation": explanation,
        "meta": { "complete": true, "charged": { "kind": "plan", "points": 1, "left": 299, "frozen": 0 } },
        "signthis": {
            "requestHash": e.request_hash,
            "id": e.id,
            "method": "get",
            "rpId": "getvela.app",
            "challenge": e.expect,
            "fingerprint": &e.expect[2..10],
            "fingerprintOf": "challenge",
            "expect": e.expect,
            "matches": true,
            "shape": "message",
            "chain": "100",
            "account": "0x…",
            "multisig": null,
            "request": "{}"
        }
    })
    .to_string()
}

fn words() -> Value {
    json!({
        "locale": "en",
        "lines": [
            { "text": "This signs in to app.example.", "cites": ["E1"], "basis": "Verified" },
            { "text": "The run shows nothing moves.", "cites": ["E2"], "basis": "Simulated" },
            { "text": "It reads like a login.", "cites": ["E3"], "basis": "Inference" },
            { "text": "A fourth line.", "cites": ["E4"], "basis": "Claim" }
        ],
        "plain": { "text": "You sign a message for app.example.", "facts": ["P1"], "relations": [], "gloss": null, "basis": "Inference" },
        "more": { "risks": 0, "unknowns": 1 },
        "verified": true,
        "degraded": false,
        "turns": 1,
        "model": "x"
    })
}

#[test]
fn elume_s_words_are_shown_with_their_grades_when_bound_to_the_challenge() {
    let e = explaining();
    let shown = explain_accept(&e, 200, &answer_of(&e, &words(), &json!([])));
    let Explained::Shown {
        plain,
        lines,
        warnings,
        handoff,
    } = shown
    else {
        panic!("not shown: {shown:?}");
    };
    assert_eq!(
        plain,
        Some(ExplainedLine {
            text: "You sign a message for app.example.".into(),
            grade: Grade::Inference,
            source: Provenance::Explained,
        })
    );
    assert_eq!(
        lines.iter().map(|l| l.grade).collect::<Vec<_>>(),
        [Grade::Fact, Grade::Simulation, Grade::Inference],
        "at most three lines, each with its own grade"
    );
    assert_eq!(warnings, 0);
    assert_eq!(handoff, handoff_url(SITE, &e.sent));
    assert!(handoff.starts_with("https://elume.dev/inspect#r="));
}

#[test]
fn a_fingerprint_that_does_not_match_shows_nothing() {
    let e = explaining();
    let good = answer_of(&e, &words(), &json!([]));
    let other = "0x".to_owned() + &"1".repeat(64);
    for (from, to) in [
        (
            format!("\"challenge\":\"{}\"", e.expect),
            format!("\"challenge\":\"{other}\""),
        ),
        (
            format!("\"expect\":\"{}\"", e.expect),
            format!("\"expect\":\"{other}\""),
        ),
        (
            "\"fingerprintOf\":\"challenge\"".to_owned(),
            "\"fingerprintOf\":\"sha256\"".to_owned(),
        ),
        (
            format!("\"fingerprint\":\"{}\"", &e.expect[2..10]),
            "\"fingerprint\":\"00000000\"".to_owned(),
        ),
        (
            format!("\"requestHash\":\"{}\"", e.request_hash),
            format!("\"requestHash\":\"{other}\""),
        ),
        (
            format!("\"id\":\"{}\"", e.id),
            format!("\"id\":\"{}\"", "0x".to_owned() + &"0".repeat(32)),
        ),
        (
            "\"matches\":true".to_owned(),
            "\"matches\":false".to_owned(),
        ),
        ("\"signthis\":{".to_owned(), "\"handed\":{".to_owned()),
    ] {
        assert!(good.contains(&from), "{from}");
        assert_eq!(
            explain_accept(&e, 200, &good.replace(&from, &to)),
            Explained::Mismatch,
            "{from} → {to}"
        );
    }
    // The case of the hex is not a difference.
    assert!(matches!(
        explain_accept(
            &e,
            200,
            &good.replace(
                &format!("\"challenge\":\"{}\"", e.expect),
                &format!("\"challenge\":\"0x{}\"", e.expect[2..].to_ascii_uppercase())
            )
        ),
        Explained::Shown { .. }
    ));
}

#[test]
fn a_line_the_wallet_cannot_draw_as_elume_s_is_not_drawn() {
    let e = explaining();
    let explanation = json!({
        "lines": [
            { "text": "", "basis": "Verified" },
            { "text": "x".repeat(MAX_LINE_CHARS + 1), "basis": "Verified" },
            { "text": "Hidden \u{202E}text", "basis": "Verified" },
            { "text": "A grade no one knows.", "basis": "Certain" },
            { "text": "Contradicted by the card.", "basis": "Inference", "conflict": { "card": "…" } },
            { "text": "Kept.", "basis": "Rpc" }
        ],
        "plain": null
    });
    let Explained::Shown { plain, lines, .. } =
        explain_accept(&e, 200, &answer_of(&e, &explanation, &json!([])))
    else {
        panic!("not shown");
    };
    assert_eq!(plain, None);
    assert_eq!(lines.len(), 1);
    assert_eq!(lines[0].text, "Kept.");
    assert_eq!(lines[0].grade, Grade::Fact);
}

#[test]
fn elume_s_watch_list_adds_a_warning() {
    let e = explaining();
    let watch = json!([{ "id": { "kind": "CanTakeAllUntilRevoked" }, "generic": false }, { "id": { "kind": "Unknown" }, "generic": true }]);
    let Explained::Shown { warnings, .. } =
        explain_accept(&e, 200, &answer_of(&e, &Value::Null, &watch))
    else {
        panic!("not shown");
    };
    assert_eq!(warnings, 1, "a generic caveat is not a warning");
}

#[test]
fn no_words_is_only_the_link_out() {
    let e = explaining();
    assert_eq!(
        explain_accept(&e, 200, &answer_of(&e, &Value::Null, &json!([]))),
        Explained::Nothing {
            handoff: handoff_url(SITE, &e.sent)
        }
    );
    let empty = json!({ "lines": [], "more": { "risks": 0, "unknowns": 0 } });
    assert!(matches!(
        explain_accept(
            &e,
            200,
            &answer_of(&e, &empty, &json!([{ "generic": true }]))
        ),
        Explained::Nothing { .. }
    ));
}

#[test]
fn only_sign_in_and_payment_are_offers() {
    let e = explaining();
    assert_eq!(
        explain_accept(&e, 401, r#"{"code":"sign_in","reason":"client_unknown"}"#),
        Explained::SignIn {
            reason: "client_unknown".into(),
            handoff: handoff_url(SITE, &e.sent)
        }
    );
    assert_eq!(
        explain_accept(&e, 402, r#"{"code":"payment_required","reason":"no_plan"}"#),
        Explained::Payment {
            reason: "no_plan".into(),
            handoff: handoff_url(SITE, &e.sent)
        }
    );
    for (status, body) in [
        (429, r#"{"code":"rate_limited"}"#),
        (503, r#"{"code":"busy"}"#),
        (503, r#"{"code":"upstream"}"#),
        (503, r#"{"code":"not_configured"}"#),
        (
            400,
            r#"{"code":"invalid_request","signthis":{"reason":"mismatch"}}"#,
        ),
        (500, "<html>"),
        (200, "not json"),
    ] {
        let got = explain_accept(&e, status, body);
        assert!(
            matches!(got, Explained::Quiet | Explained::Mismatch),
            "{status} {body}: {got:?}"
        );
        assert!(!matches!(got, Explained::Shown { .. }));
    }
}

#[test]
fn iso_times_are_read_as_elume_writes_them() {
    assert_eq!(iso_ms("1970-01-01T00:00:00.000Z"), Some(0));
    assert_eq!(iso_ms("1970-01-01T00:00:01Z"), Some(1000));
    assert_eq!(iso_ms("2026-11-30T12:00:00.000Z"), Some(1_796_040_000_000));
    assert_eq!(iso_ms("2024-02-29T00:00:00.5Z"), Some(1_709_164_800_500));
    assert_eq!(iso_ms("2023-02-29T00:00:00.000Z"), None);
    assert_eq!(iso_ms("2026-11-30T12:00:00.000+01:00"), None);
    assert_eq!(iso_ms("2026-11-30 12:00:00Z"), None);
    assert_eq!(iso_ms("2026-13-01T00:00:00Z"), None);
}

#[test]
fn the_json_face_round_trips() {
    let begun: Value = serde_json::from_str(&json::begin(SITE)).unwrap();
    assert_eq!(begun["ok"]["url"], "https://elume.dev/api/v1/clients/nonce");
    let pending_json = json::sign_request(
        SITE,
        &safe().1,
        INSTALLATION,
        "Web",
        200,
        &nonce_body(SITE, "elume.dev", 5_042_002),
        NOW,
    );
    let pending: Value = serde_json::from_str(&pending_json).unwrap();
    let p = pending["ok"].to_string();
    let digest = from_hex(pending["ok"]["digest_hex"].as_str().unwrap()).unwrap();
    let assertion = serde_json::to_string(&assertion_over(&digest)).unwrap();
    assert!(assertion.contains("clientDataJSONHex"));
    let keys = format!(
        r#"[{{"credentialId":"a1b2c3","publicKeyHex":"{}"}}]"#,
        safe().0
    );
    let ex: Value =
        serde_json::from_str(&json::exchange(&p, &assertion, &keys, None, NOW)).unwrap();
    assert_eq!(ex["ok"]["url"], "https://elume.dev/api/v1/clients");
    let address = pending["ok"]["account"]
        .as_str()
        .unwrap()
        .to_ascii_lowercase();
    let accepted: Value =
        serde_json::from_str(&json::accept(&p, 200, &OK.replace("ADDR", &address), NOW)).unwrap();
    let c = accepted["ok"].to_string();
    assert!(json::is_live(&c, NOW));
    let store = json::kept("", &c);
    assert_eq!(
        serde_json::from_str::<Value>(&json::stored(&store, SITE, &address)).unwrap(),
        accepted["ok"]
    );
    assert_eq!(
        json::stored(&json::forgotten(&store, SITE, &address), SITE, &address),
        "null"
    );
    let explain: Value = serde_json::from_str(&json::explain_request(
        "null",
        &signthis_request().bytes,
        "en",
        NOW,
    ))
    .unwrap();
    assert_eq!(explain["error"]["kind"], "sign_in");
    let explain: Value = serde_json::from_str(&json::explain_request(
        &c,
        &signthis_request().bytes,
        "en",
        NOW,
    ))
    .unwrap();
    let e = explain["ok"].to_string();
    let quiet: Value = serde_json::from_str(&json::explain_accept(&e, 503, "{}")).unwrap();
    assert_eq!(quiet["ok"]["kind"], "quiet");
    let offer: Value = serde_json::from_str(&json::explain_accept(
        &e,
        402,
        r#"{"code":"payment_required","reason":"no_points"}"#,
    ))
    .unwrap();
    assert_eq!(offer["ok"]["kind"], "payment");
    assert_eq!(offer["ok"]["reason"], "no_points");
    let gone: Value =
        serde_json::from_str(&json::disconnected(401, r#"{"code":"sign_in"}"#)).unwrap();
    assert_eq!(gone["ok"], true);
    let refused: Value = serde_json::from_str(&json::accept(
        &p,
        401,
        r#"{"code":"sign_in","reason":"signature"}"#,
        NOW,
    ))
    .unwrap();
    assert_eq!(
        refused["error"],
        json!({ "kind": "sign_in", "detail": "signature" })
    );
}

#[test]
fn read_it_on_elume_links_the_request_as_elume_is_sent_it() {
    let request = signthis_request();
    let link = handoff_for(SITE, &request.bytes);
    let (sent, _, _) = for_elume(&request.bytes).unwrap();
    assert_eq!(link, handoff_url(SITE, &sent));
    let r = link.split_once("#r=").unwrap().1;
    assert_eq!(URL_SAFE_NO_PAD.decode(r).unwrap(), sent.as_bytes());
    assert_eq!(
        handoff_for("https://elume.dev/", "x"),
        "https://elume.dev/inspect#r=eA"
    );
}

/// Spec 111 B18: the Elume on Service endpoints — the person's own, https
/// only; a loopback stand-in only in a development build.
#[test]
fn the_elume_setting_is_https_and_a_loopback_only_in_development() {
    assert_eq!(
        site_setting(" HTTPS://Elume.Example.com/ ", false).as_deref(),
        Ok("https://elume.example.com")
    );
    assert!(site_setting("http://localhost:8787", false).is_err());
    assert_eq!(
        site_setting("http://localhost:8787", true).as_deref(),
        Ok("http://localhost:8787")
    );
    assert!(site_setting("http://elume.example.com", true).is_err());
    assert!(site_setting("elume.example.com", false).is_err());
    assert!(site_setting("https://elume.example.com/x", false).is_err());
    assert_eq!(site_of(None, false), DEFAULT_SITE);
    assert_eq!(site_of(Some("junk"), false), DEFAULT_SITE);
    assert_eq!(site_of(Some("http://localhost:1"), false), DEFAULT_SITE);
    assert_eq!(
        site_of(Some("https://elume.example.com"), false),
        "https://elume.example.com"
    );
}
