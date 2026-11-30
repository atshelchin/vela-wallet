//! Spec 110 B21: this executable as the native messaging host
//! `dev.signthis.vela`. The browser starts it with the caller's origin as
//! its first argument when SignThis's extension page connects; `main` asks
//! [`run_if_called`] before anything else runs, so no window opens, no Dock
//! icon appears and nothing is written.
//!
//! What it does: checks the caller is SignThis's extension, exactly
//! (`vela_core::signthis::native::is_caller`); connects to the running app
//! ([`crate::executor::native_link::connect`]); and relays whole messages —
//! the browser's on standard input to the app, the app's to standard output —
//! each frame read against its limit (4 MiB from the page, Chrome's 1 MiB to
//! it). It decides nothing else: whether the page is accepted and what is
//! sent is the app's, by the core's rules.
//!
//! With no app listening it reads the page's `ready` and answers `bye`
//! (CHANNELS §5: a connection nobody waits for gets `bye`).

/// Run as the host when the first argument says the browser started this
/// executable as one; the exit status, else `None` and `main` goes on.
#[must_use]
pub fn run_if_called() -> Option<i32> {
    let first = std::env::args().nth(1)?;
    if !first.starts_with("chrome-extension://") {
        return None;
    }
    Some(run(&first))
}

#[cfg(not(unix))]
fn run(_caller: &str) -> i32 {
    // Not built here (spec 110): this app writes no manifest on this
    // platform, so nothing should start it this way.
    1
}

#[cfg(unix)]
fn run(caller: &str) -> i32 {
    use std::io::{Read as _, Write as _};
    use vela_core::signthis::native::{self, Frames, PageMessage};

    if !native::is_caller(caller) {
        return 1;
    }
    let mut stdin = std::io::stdin().lock();
    let mut chunk = vec![0u8; 64 * 1024];
    let Some(app) = crate::executor::native_link::connect() else {
        // Nobody to hand the page to: its `ready`, then `bye`.
        let mut frames = Frames::new(native::MAX_PAGE_MESSAGE_BYTES);
        loop {
            match frames.next_message() {
                Ok(Some(message)) => {
                    if matches!(
                        native::read_page_message(&message),
                        PageMessage::Ready { .. }
                    ) {
                        let mut out = std::io::stdout().lock();
                        let _ = out.write_all(&native::frame(native::BYE.as_bytes()));
                        let _ = out.flush();
                    }
                    continue;
                }
                Ok(None) => {}
                Err(_) => return 1,
            }
            match stdin.read(&mut chunk) {
                Ok(0) | Err(_) => return 0,
                Ok(n) => frames.push(&chunk[..n]),
            }
        }
    };
    let Ok(from_app) = app.try_clone() else {
        return 1;
    };
    // The app to the browser, on a thread of its own: Chrome's limit, whole
    // frames only. When the app closes, so does this host.
    let _ = std::thread::Builder::new()
        .name("signthis-host-out".into())
        .spawn(move || {
            let mut from_app = from_app;
            let mut frames = Frames::new(native::MAX_HOST_MESSAGE_BYTES);
            let mut chunk = vec![0u8; 64 * 1024];
            let mut out = std::io::stdout().lock();
            loop {
                loop {
                    match frames.next_message() {
                        Ok(Some(message)) => {
                            if out.write_all(&native::frame(&message)).is_err()
                                || out.flush().is_err()
                            {
                                std::process::exit(0);
                            }
                        }
                        Ok(None) => break,
                        Err(_) => std::process::exit(1),
                    }
                }
                match from_app.read(&mut chunk) {
                    Ok(0) | Err(_) => std::process::exit(0),
                    Ok(n) => frames.push(&chunk[..n]),
                }
            }
        });
    // The browser to the app: the page's frames, at most 4 MiB each.
    let mut to_app = app;
    let mut frames = Frames::new(native::MAX_PAGE_MESSAGE_BYTES);
    loop {
        loop {
            match frames.next_message() {
                Ok(Some(message)) => {
                    if to_app.write_all(&native::frame(&message)).is_err() {
                        return 0;
                    }
                }
                Ok(None) => break,
                Err(_) => {
                    let _ = to_app.shutdown(std::net::Shutdown::Both);
                    return 1;
                }
            }
        }
        match stdin.read(&mut chunk) {
            Ok(0) | Err(_) => {
                // The page closed: the app reads the end of the connection.
                let _ = to_app.shutdown(std::net::Shutdown::Both);
                return 0;
            }
            Ok(n) => frames.push(&chunk[..n]),
        }
    }
}
