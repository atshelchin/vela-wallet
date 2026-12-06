//! What arrives from outside the app's own fields (N-D3): a link or an
//! address PASTED onto the window (⌘V with no text field taking it), or a
//! file DROPPED onto it — a picture of a QR code, a saved link
//! (`.webloc`, `.url`, `.txt`).
//!
//! The shell only gets the TEXT out (decoding a picture is `executor::qr`'s,
//! reading a link file is here). What the text IS is the core's to say:
//!
//! - a payment link — `getvela.app/pay?…`, `velawallet://pay?…` — read by the
//!   core's `/pay` grammar (`executor::payment_request::pay_link`), an EIP-681
//!   request (`flows::eip681`, the scanner's tokenizer) or a bare address:
//!   the wallet's scan path decides (`WalletPage::scan_resolved`), so a drop
//!   or a paste opens exactly the Send a scan of the same text would.
//!
//! Nothing here moves value: every path ends at a form the person reviews.

/// What one piece of inbound text is.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Inbound {
    /// For the scan path: a payment link (read or refused by the core), an
    /// EIP-681 request or a bare address.
    Payment(String),
    /// Nothing this wallet acts on.
    Nothing,
}

/// The most text a paste or a dropped link file is read for. A link is a
/// few hundred bytes.
pub const MAX_TEXT: usize = 16 * 1024;

/// Read one piece of text.
#[must_use]
pub fn classify(text: &str) -> Inbound {
    let text = text.trim();
    if text.is_empty() || text.len() > MAX_TEXT {
        return Inbound::Nothing;
    }
    if crate::executor::payment_request::pay_link(text).is_some()
        || crate::flows::eip681::parse(text).is_some()
        || crate::flows::eip681::is_hex_address(text)
    {
        return Inbound::Payment(text.to_owned());
    }
    Inbound::Nothing
}

/// The link a saved link file holds: a macOS `.webloc` (a property list with
/// one `URL` string), a Windows `.url` (an INI with `URL=`), or plain text.
#[must_use]
pub fn text_of_link_file(name: &str, bytes: &[u8]) -> Option<String> {
    if bytes.len() > MAX_TEXT {
        return None;
    }
    let text = String::from_utf8_lossy(bytes);
    let lower = name.to_ascii_lowercase();
    if lower.ends_with(".webloc") {
        let start = text.find("<string>")? + "<string>".len();
        let end = text[start..].find("</string>")? + start;
        return Some(unescape_xml(text[start..end].trim()));
    }
    if lower.ends_with(".url") {
        return text
            .lines()
            .find_map(|line| line.trim().strip_prefix("URL="))
            .map(|url| url.trim().to_owned());
    }
    if lower.ends_with(".txt") {
        return Some(text.trim().to_owned());
    }
    None
}

/// The five XML entities a plist escapes (an `&` in a query string is
/// `&amp;` in a `.webloc`).
fn unescape_xml(text: &str) -> String {
    text.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

/// Whether a dropped file is a picture the QR reader should look at.
#[must_use]
pub fn is_image(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    [
        ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp", ".tif", ".tiff",
    ]
    .iter()
    .any(|ext| lower.ends_with(ext))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAFE: &str = "0x88cCA0EeDbF2C4426110bbFc998F048689266894";

    #[test]
    fn payments_and_addresses_go_to_the_scan_path() {
        let pay = format!("https://getvela.app/pay?to={SAFE}&chain=100");
        assert_eq!(classify(&pay), Inbound::Payment(pay.clone()));
        let scheme = format!("velawallet://pay?to={SAFE}&chain=100");
        assert_eq!(classify(&scheme), Inbound::Payment(scheme.clone()));
        assert_eq!(
            classify(&format!("  {SAFE}\n")),
            Inbound::Payment(SAFE.to_owned())
        );
        let eip681 = format!("ethereum:{SAFE}@100");
        assert_eq!(classify(&eip681), Inbound::Payment(eip681.clone()));
        // A refused payment link still goes there: the scan path says why.
        let refused = "https://getvela.app/pay?to=nope&chain=100";
        assert_eq!(classify(refused), Inbound::Payment(refused.to_owned()));
    }

    #[test]
    fn other_text_is_nothing() {
        for text in [
            "",
            "hello",
            "https://example.org/#ms=1",
            "0x1234",
            "velawallet://settings",
        ] {
            assert_eq!(classify(text), Inbound::Nothing, "{text}");
        }
        assert_eq!(classify(&"a".repeat(MAX_TEXT + 1)), Inbound::Nothing);
    }

    #[test]
    fn link_files_give_up_their_link() {
        let webloc = br#"<?xml version="1.0"?><plist version="1.0"><dict><key>URL</key><string>https://getvela.app/pay?to=0xabc&amp;chain=100</string></dict></plist>"#;
        assert_eq!(
            text_of_link_file("Pay.webloc", webloc).as_deref(),
            Some("https://getvela.app/pay?to=0xabc&chain=100")
        );
        let url = b"[InternetShortcut]\r\nURL=https://getvela.app/pay?to=0xabc\r\n";
        assert_eq!(
            text_of_link_file("x.URL", url).as_deref(),
            Some("https://getvela.app/pay?to=0xabc")
        );
        assert_eq!(
            text_of_link_file("a.txt", b" 0xabc \n").as_deref(),
            Some("0xabc")
        );
        assert_eq!(text_of_link_file("a.pdf", b"0xabc"), None);
        assert!(is_image("Card.PNG") && !is_image("notes.txt"));
    }
}
