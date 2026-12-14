//! The waitlist's email rule. Pure and total: the browser runs it to guide the
//! user, the Worker runs the very same code before anything is stored, so the
//! two can never disagree about what an acceptable address is.

use facet::Facet;
use serde::{Deserialize, Serialize};

/// RFC 5321's limit on a forward-path, which is what a mailbox has to fit in.
pub const MAX_EMAIL_LEN: usize = 254;
/// RFC 5321's limit on the local part.
pub const MAX_LOCAL_LEN: usize = 64;

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum EmailError {
    Empty,
    TooLong,
    Malformed,
}

impl EmailError {
    #[must_use]
    pub fn message(self) -> &'static str {
        match self {
            Self::Empty => "Enter your email address.",
            Self::TooLong => "That email address is too long.",
            Self::Malformed => "That doesn't look like an email address.",
        }
    }
}

/// Trims, checks and lowercases an address into the one form it is stored in,
/// so `Ada@Example.com ` and `ada@example.com` are the same signup.
///
/// Deliberately structural, not RFC 5322: one `@`, a non-empty local part, a
/// dotted domain of letters, digits and hyphens. Whether the mailbox exists is
/// a question only sending to it can answer.
///
/// # Errors
/// [`EmailError`] naming the first rule the input breaks.
pub fn normalize_email(raw: &str) -> Result<String, EmailError> {
    let email = raw.trim();
    if email.is_empty() {
        return Err(EmailError::Empty);
    }
    if email.len() > MAX_EMAIL_LEN {
        return Err(EmailError::TooLong);
    }
    let (local, domain) = email.split_once('@').ok_or(EmailError::Malformed)?;
    if local.is_empty()
        || local.len() > MAX_LOCAL_LEN
        || local
            .chars()
            .any(|c| c.is_whitespace() || c.is_control() || c == '@')
        || !is_domain(domain)
    {
        return Err(EmailError::Malformed);
    }
    Ok(email.to_lowercase())
}

fn is_domain(domain: &str) -> bool {
    let labels: Vec<&str> = domain.split('.').collect();
    labels.len() >= 2
        && labels.iter().all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_case_and_whitespace() {
        assert_eq!(
            normalize_email("  Ada@Example.COM "),
            Ok("ada@example.com".into())
        );
    }

    #[test]
    fn rejects_empty() {
        assert_eq!(normalize_email("   "), Err(EmailError::Empty));
    }

    #[test]
    fn rejects_too_long() {
        let long = format!("{}@example.com", "a".repeat(MAX_EMAIL_LEN));
        assert_eq!(normalize_email(&long), Err(EmailError::TooLong));
    }

    #[test]
    fn rejects_malformed() {
        for bad in [
            "ada",
            "@example.com",
            "ada@",
            "ada@example",
            "ada@@example.com",
            "a da@example.com",
            "ada@exa_mple.com",
            "ada@-example.com",
            "ada@example..com",
            "ada@example.com.",
        ] {
            assert_eq!(normalize_email(bad), Err(EmailError::Malformed), "{bad}");
        }
    }

    #[test]
    fn accepts_plus_and_subdomains() {
        assert_eq!(
            normalize_email("ada+news@mail.example.co.uk"),
            Ok("ada+news@mail.example.co.uk".into())
        );
    }
}
