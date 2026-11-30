//! Spec 110, "Native messaging on the desktop" (S5 b): the running app's end
//! of the native messaging channel. The browser starts this app's executable
//! in host mode ([`crate::native_host`]) when SignThis's extension page,
//! opened with `#ch=native&a=vela`, connects to `dev.signthis.vela`; the host
//! connects here, to a Unix socket this app owns, and relays whole messages
//! between the page and this app.
//!
//! What is here: the socket and who may use it, the one wait a request may
//! hold, and the connections. What is not: every rule on what is said —
//! `ready` judged, the request message, its size, `bye` — is the core's
//! (`vela_core::signthis::native`), and every answer is judged by the core's
//! answer rules. A connection is transport, never authority.
//!
//! ## Who can reach the socket
//!
//! - **Not another account**: the socket lives in a folder that must be this
//!   user's and closed to everyone else (`0700`) — `$XDG_RUNTIME_DIR` on
//!   Linux (the Flatpak's shared corner of it in a Flatpak), the per-user
//!   temporary folder macOS names (`confstr(_CS_DARWIN_USER_TEMP_DIR)`) — and
//!   both ends check the other's uid.
//! - **One owner**: whoever holds an exclusive `flock` on the lock file beside
//!   the socket owns it, for its whole life, as `scheme_relay` does on Linux.
//!
//! Any program of this user's can still connect and say `ready`. It then
//! gets the request a wait is holding (which it could read in this app's
//! files anyway) and can answer it — with nothing the core accepts unless the
//! person's passkey signed it on a pinned SignThis.
//!
//! `VELA_SIGNTHIS_SOCKET_DIR` (developer builds): the folder instead, so a
//! live proof's host and app meet in a scratch folder.
//!
//! Windows and the Mac App Store build have no native messaging (spec 110):
//! [`available`] is false there and nothing listens.

#[cfg(unix)]
use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use vela_core::signthis::native::{self, PageMessage};

/// The socket's name in its folder.
pub const SOCKET: &str = "app.getvela.wallet.signthis-host.sock";
/// The lock that says who owns it.
#[cfg(unix)]
const LOCK: &str = "app.getvela.wallet.signthis-host.lock";

/// How long a connection the app is not waiting for may take to say `ready`
/// before it is closed. The page says it as soon as it connects.
#[cfg(unix)]
const READY_WITHIN: Duration = Duration::from_secs(10);

/// Spec 110: without a `ready` this long after the address was handed to the
/// browser, the card says the extension did not connect and offers the ways
/// out — the wait goes on under them.
pub const QUIET_AFTER: Duration = Duration::from_secs(20);

/// Is this build sandboxed (the Mac App Store's)? Then it may not write the
/// browser's folder, and the browser cannot start it.
fn sandboxed() -> bool {
    std::env::var_os("APP_SANDBOX_CONTAINER_ID").is_some()
}

/// Does this platform and build have native messaging at all?
#[must_use]
pub const fn built() -> bool {
    cfg!(unix)
}

// ---------------------------------------------------------------------------
// The wait
// ---------------------------------------------------------------------------

/// A connection that said `ready`, handed to the wait that holds the
/// request.
pub struct Connection {
    /// What the page said first.
    pub version: String,
    pub rp_id: String,
    #[cfg(unix)]
    writer: std::os::unix::net::UnixStream,
    /// The page's later messages, read on a thread of their own; closed when
    /// the connection is.
    messages: std::sync::mpsc::Receiver<PageMessage>,
}

/// Why a connection said nothing more.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Silence {
    /// Nothing within the time asked; the connection is still there.
    Quiet,
    /// The page or the host went away.
    Closed,
}

impl Connection {
    /// Send one message (the core's bytes), framed.
    ///
    /// # Errors
    /// The connection is gone.
    pub fn send(&mut self, message: &[u8]) -> std::io::Result<()> {
        #[cfg(unix)]
        {
            use std::io::Write as _;
            self.writer.write_all(&native::frame(message))?;
            self.writer.flush()
        }
        #[cfg(not(unix))]
        {
            let _ = message;
            Err(std::io::Error::other("no native messaging here"))
        }
    }

    /// The page's next message within `within`.
    ///
    /// # Errors
    /// [`Silence`].
    pub fn next(&self, within: Duration) -> Result<PageMessage, Silence> {
        self.messages
            .recv_timeout(within)
            .map_err(|error| match error {
                std::sync::mpsc::RecvTimeoutError::Timeout => Silence::Quiet,
                std::sync::mpsc::RecvTimeoutError::Disconnected => Silence::Closed,
            })
    }

    /// `bye`, and the connection closed.
    pub fn bye(mut self) {
        let _ = self.send(native::BYE.as_bytes());
        #[cfg(unix)]
        let _ = self.writer.shutdown(std::net::Shutdown::Both);
    }
}

struct Slot {
    /// The request this wait holds — for the log only.
    id: String,
    /// Where a connection that said `ready` goes.
    to: std::sync::mpsc::Sender<Connection>,
}

/// The one native wait (spec 110: "One native wait at a time").
static WAIT: Mutex<Option<Slot>> = Mutex::new(None);

/// When the native page's address was last handed to the browser.
static HANDED: Mutex<Option<Instant>> = Mutex::new(None);

/// A request's native wait, from [`Wait::begin`] until it is dropped:
/// connections that say `ready` meanwhile come to it; any other gets `bye`.
pub struct Wait {
    from: std::sync::mpsc::Receiver<Connection>,
}

impl Wait {
    /// Hold the wait for request `id`. `None` when another request holds it.
    #[must_use]
    pub fn begin(id: &str) -> Option<Self> {
        let mut slot = WAIT.lock().unwrap_or_else(PoisonError::into_inner);
        if slot.is_some() {
            return None;
        }
        let (to, from) = std::sync::mpsc::channel();
        *slot = Some(Slot {
            id: id.to_owned(),
            to,
        });
        *HANDED.lock().unwrap_or_else(PoisonError::into_inner) = None;
        Some(Self { from })
    }

    /// The next connection that said `ready`, within `within`.
    #[must_use]
    pub fn connection(&self, within: Duration) -> Option<Connection> {
        self.from.recv_timeout(within).ok()
    }

    /// Has the page's address been in the browser's hands for longer than
    /// [`QUIET_AFTER`] — `since` the last connection, if later?
    #[must_use]
    pub fn quiet(&self, since: Option<Instant>) -> bool {
        let handed = *HANDED.lock().unwrap_or_else(PoisonError::into_inner);
        handed
            .into_iter()
            .chain(since)
            .max()
            .is_some_and(|from| from.elapsed() >= QUIET_AFTER)
    }
}

impl Drop for Wait {
    fn drop(&mut self) {
        let ended = WAIT.lock().unwrap_or_else(PoisonError::into_inner).take();
        if let Some(slot) = ended {
            crate::diag::vlog!("signthis", "native wait for {} over", slot.id);
        }
    }
}

/// The opener handed the native page's address to the browser just now: the
/// clock of "did not connect" starts.
pub fn mark_handed() {
    *HANDED.lock().unwrap_or_else(PoisonError::into_inner) = Some(Instant::now());
}

/// A connection that said `ready`: to the wait, if one is open; else `bye`.
#[cfg(unix)]
fn arrive(connection: Connection) {
    let slot = WAIT.lock().unwrap_or_else(PoisonError::into_inner);
    match slot.as_ref() {
        Some(slot) => {
            crate::diag::vlog!(
                "signthis",
                "native connection for {}: ready {} {}",
                slot.id,
                connection.version,
                connection.rp_id
            );
            if let Err(returned) = slot.to.send(connection) {
                returned.0.bye();
            }
        }
        None => {
            drop(slot);
            crate::diag::vlog!("signthis", "a native connection nobody waits for: bye");
            connection.bye();
        }
    }
}

// ---------------------------------------------------------------------------
// The socket
// ---------------------------------------------------------------------------

/// Is the listener up (this process owns the socket)?
static LISTENING: Mutex<bool> = Mutex::new(false);

/// Can the extension be reached by native messaging from this app now, in
/// `browser`? The platform has it, this is not the sandboxed build, this
/// process owns the socket, and the host's manifest for `browser` names this
/// executable (spec 110, "When").
#[must_use]
pub fn available(browser: &crate::executor::browsers::Browser) -> bool {
    built()
        && !sandboxed()
        && *LISTENING.lock().unwrap_or_else(PoisonError::into_inner)
        && crate::executor::native_manifest::present(browser)
}

/// The folder the socket lives in, when it is this user's and nobody else's.
#[cfg(unix)]
#[must_use]
pub fn socket_dir() -> Option<PathBuf> {
    let dir = if let Some(dir) = crate::dev_env::var_os!("VELA_SIGNTHIS_SOCKET_DIR") {
        PathBuf::from(dir)
    } else {
        platform_dir()?
    };
    private_dir(&dir).then_some(dir)
}

#[cfg(target_os = "macos")]
fn platform_dir() -> Option<PathBuf> {
    let mut buffer = vec![0u8; 1024];
    // SAFETY: `buffer` is live and its length is given; confstr writes at
    // most that many bytes, NUL included, and returns the length it needed.
    let needed = unsafe {
        libc::confstr(
            libc::_CS_DARWIN_USER_TEMP_DIR,
            buffer.as_mut_ptr().cast(),
            buffer.len(),
        )
    };
    if needed == 0 || needed > buffer.len() {
        return None;
    }
    buffer.truncate(needed - 1);
    Some(PathBuf::from(String::from_utf8(buffer).ok()?))
}

#[cfg(all(unix, not(target_os = "macos")))]
fn platform_dir() -> Option<PathBuf> {
    let base = PathBuf::from(std::env::var_os("XDG_RUNTIME_DIR")?);
    Some(match std::env::var_os("FLATPAK_ID") {
        Some(id) => base.join("app").join(id),
        None => base,
    })
}

#[cfg(unix)]
fn own_uid() -> u32 {
    // SAFETY: no arguments, no failure mode.
    unsafe { libc::getuid() }
}

#[cfg(unix)]
pub(crate) fn private_dir(dir: &std::path::Path) -> bool {
    use std::os::unix::fs::MetadataExt as _;
    std::fs::metadata(dir)
        .is_ok_and(|meta| meta.is_dir() && meta.uid() == own_uid() && meta.mode() & 0o077 == 0)
}

/// The uid at the other end of a connected Unix socket.
#[cfg(target_os = "macos")]
pub(crate) fn peer_uid(socket: &std::os::unix::net::UnixStream) -> Option<u32> {
    use std::os::fd::AsRawFd as _;
    let (mut uid, mut gid) = (0, 0);
    // SAFETY: `uid` and `gid` are live for the call; the fd is `socket`'s.
    (unsafe { libc::getpeereid(socket.as_raw_fd(), &mut uid, &mut gid) } == 0).then_some(uid)
}

#[cfg(all(unix, not(target_os = "macos")))]
pub(crate) fn peer_uid(socket: &std::os::unix::net::UnixStream) -> Option<u32> {
    use std::os::fd::AsRawFd as _;
    let mut cred = libc::ucred {
        pid: 0,
        uid: 0,
        gid: 0,
    };
    let mut len = std::mem::size_of::<libc::ucred>() as libc::socklen_t;
    // SAFETY: `cred` and `len` are live for the call and sized for
    // SO_PEERCRED; the fd is `socket`'s.
    let ok = unsafe {
        libc::getsockopt(
            socket.as_raw_fd(),
            libc::SOL_SOCKET,
            libc::SO_PEERCRED,
            (&raw mut cred).cast(),
            &mut len,
        )
    } == 0;
    ok.then_some(cred.uid)
}

/// The host's way in: connect to the running app's socket, checked to be
/// this user's. `None` when no app listens.
#[cfg(unix)]
#[must_use]
pub fn connect() -> Option<std::os::unix::net::UnixStream> {
    let socket = std::os::unix::net::UnixStream::connect(socket_dir()?.join(SOCKET)).ok()?;
    (peer_uid(&socket) == Some(own_uid())).then_some(socket)
}

/// Own the socket for the life of this process, on a thread of its own. A
/// no-op where native messaging is not built, in the sandboxed build, and
/// when another copy of the app owns it.
pub fn listen() {
    #[cfg(unix)]
    {
        if sandboxed() {
            return;
        }
        let Some(dir) = socket_dir() else {
            crate::diag::vlog!("signthis", "native link: no private folder for the socket");
            return;
        };
        if listen_in(&dir) {
            *LISTENING.lock().unwrap_or_else(PoisonError::into_inner) = true;
        } else {
            eprintln!("[vela-wallet] native link: the socket is already owned; not listening");
        }
    }
}

#[cfg(unix)]
fn listen_in(dir: &std::path::Path) -> bool {
    use std::os::fd::AsRawFd as _;
    use std::os::unix::fs::{OpenOptionsExt as _, PermissionsExt as _};
    let Ok(lock) = std::fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .mode(0o600)
        .open(dir.join(LOCK))
    else {
        return false;
    };
    // SAFETY: the fd is `lock`'s.
    if unsafe { libc::flock(lock.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) } != 0 {
        return false;
    }
    // Holding the lock, whatever socket is there is a dead app's.
    let path = dir.join(SOCKET);
    let _ = std::fs::remove_file(&path);
    let listener = match std::os::unix::net::UnixListener::bind(&path) {
        Ok(listener) => listener,
        Err(error) => {
            eprintln!("[vela-wallet] native link: {error}");
            return false;
        }
    };
    let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o600));
    std::thread::Builder::new()
        .name("signthis-native-link".into())
        .spawn(move || {
            let _lock = lock;
            for socket in listener.incoming() {
                let Ok(socket) = socket else { continue };
                if peer_uid(&socket) != Some(own_uid()) {
                    continue;
                }
                let _ = std::thread::Builder::new()
                    .name("signthis-native-conn".into())
                    .spawn(move || serve(socket));
            }
        })
        .is_ok()
}

/// One connection: its first message must be `ready`; then it goes to the
/// wait, or gets `bye`. Its later messages are read here, for the wait.
#[cfg(unix)]
fn serve(socket: std::os::unix::net::UnixStream) {
    use std::io::Read as _;
    let Ok(writer) = socket.try_clone() else {
        return;
    };
    let mut reader = socket;
    let _ = reader.set_read_timeout(Some(READY_WITHIN));
    let mut frames = native::Frames::new(native::MAX_PAGE_MESSAGE_BYTES);
    let mut chunk = vec![0u8; 64 * 1024];
    let first = loop {
        match frames.next_message() {
            Ok(Some(message)) => break native::read_page_message(&message),
            Ok(None) => {}
            Err(_) => return,
        }
        match reader.read(&mut chunk) {
            Ok(0) | Err(_) => return,
            Ok(n) => frames.push(&chunk[..n]),
        }
    };
    let (tx, rx) = std::sync::mpsc::channel();
    let PageMessage::Ready { version, rp_id } = first else {
        // The page says `ready` before anything: what is not, is not one.
        let _ = std::io::Write::write_all(&mut &writer, &native::frame(native::BYE.as_bytes()));
        return;
    };
    let _ = reader.set_read_timeout(None);
    arrive(Connection {
        version,
        rp_id,
        writer,
        messages: rx,
    });
    // Read on until the connection closes; the wait drops `rx` when done.
    loop {
        loop {
            match frames.next_message() {
                Ok(Some(message)) => {
                    if tx.send(native::read_page_message(&message)).is_err() {
                        return;
                    }
                }
                Ok(None) => break,
                Err(_) => return,
            }
        }
        match reader.read(&mut chunk) {
            Ok(0) | Err(_) => return,
            Ok(n) => frames.push(&chunk[..n]),
        }
    }
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use std::os::unix::fs::PermissionsExt as _;

    /// A folder other people can reach is not one to listen in.
    #[test]
    fn only_a_folder_closed_to_everyone_else_is_used() {
        let dir = std::env::temp_dir().join(format!("vela-native-perm-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir(&dir).unwrap_or_default();
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700)).unwrap_or_default();
        assert!(private_dir(&dir));
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o755)).unwrap_or_default();
        assert!(!private_dir(&dir));
        assert!(!private_dir(&dir.join("missing")));
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// The system's own per-user temporary folder qualifies on macOS.
    #[cfg(target_os = "macos")]
    #[test]
    fn the_macos_folder_is_the_users_own() {
        let dir = platform_dir().unwrap_or_default();
        assert!(dir.is_absolute(), "{}", dir.display());
        assert!(private_dir(&dir), "{}", dir.display());
        // Room for the socket's name in sun_path (104 bytes on macOS).
        assert!(dir.join(SOCKET).as_os_str().len() < 104);
    }

    /// One wait at a time; a connection with nobody waiting gets `bye`; one
    /// that said `ready` reaches the wait with what it said, and its later
    /// messages follow.
    #[test]
    fn a_connection_reaches_the_one_wait_or_gets_bye() {
        use std::io::{Read as _, Write as _};
        // Short: a socket's path has 104 bytes on macOS, and $TMPDIR is long.
        let dir = PathBuf::from(format!("/tmp/vn{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir(&dir).unwrap_or_default();
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700)).unwrap_or_default();
        assert!(listen_in(&dir));
        assert!(!listen_in(&dir), "a held socket is not shared");
        let ready = br#"{"signthis":"ready","v":1,"version":"0xab","rpId":"getvela.app"}"#;
        let path = dir.join(SOCKET);

        // Nobody waits: bye, and the connection closes.
        let mut lone =
            std::os::unix::net::UnixStream::connect(&path).unwrap_or_else(|e| panic!("{e}"));
        lone.write_all(&native::frame(ready)).unwrap_or_default();
        let mut heard = Vec::new();
        let _ = lone.set_read_timeout(Some(Duration::from_secs(5)));
        let _ = lone.read_to_end(&mut heard);
        assert_eq!(heard, native::frame(native::BYE.as_bytes()));

        // A wait: the connection comes to it.
        let wait = Wait::begin("0xtest").unwrap_or_else(|| panic!("no wait"));
        assert!(Wait::begin("0xother").is_none(), "one wait at a time");
        let mut page =
            std::os::unix::net::UnixStream::connect(&path).unwrap_or_else(|e| panic!("{e}"));
        page.write_all(&native::frame(ready)).unwrap_or_default();
        let mut connection = wait
            .connection(Duration::from_secs(5))
            .unwrap_or_else(|| panic!("no connection"));
        assert_eq!(
            (connection.version.as_str(), connection.rp_id.as_str()),
            ("0xab", "getvela.app")
        );
        page.write_all(&native::frame(
            br#"{"signthis":"response","response":"{}"}"#,
        ))
        .unwrap_or_default();
        assert_eq!(
            connection.next(Duration::from_secs(5)),
            Ok(PageMessage::Response {
                answer: "{}".into()
            })
        );
        connection.send(b"{}").unwrap_or_default();
        let mut four = [0u8; 6];
        let _ = page.set_read_timeout(Some(Duration::from_secs(5)));
        page.read_exact(&mut four).unwrap_or_default();
        assert_eq!(four, [2, 0, 0, 0, b'{', b'}']);
        drop(page);
        assert_eq!(
            connection.next(Duration::from_secs(5)),
            Err(Silence::Closed)
        );
        drop(wait);
        assert!(Wait::begin("0xnext").is_some(), "the wait is free again");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
