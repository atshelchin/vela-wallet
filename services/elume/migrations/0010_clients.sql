-- Client credentials (docs/api.md "Client credentials"): a wallet or another program signs in
-- with its own Ethereum signature (EIP-4361) and gets a token that reads explanations as that
-- address, and nothing else.
--
-- `scope` is the ledger's (the sub3 site and product, billing.ts `scopeOf`): a credential made
-- on the sandbox is never accepted by a deployment billing on the main network, and the other way
-- round.

-- A nonce is issued by POST /api/v1/clients/nonce and spent by the first exchange that names it,
-- whatever its outcome. Rows past their expiry are deleted when the next nonce is issued.
CREATE TABLE IF NOT EXISTS client_nonces (
	nonce TEXT PRIMARY KEY,
	scope TEXT NOT NULL,
	-- The exact `Issued At` the message must carry (RFC 3339, as issued).
	issued_at TEXT NOT NULL,
	expires_at INTEGER NOT NULL,
	used_at INTEGER
);
CREATE INDEX IF NOT EXISTS client_nonces_expires ON client_nonces (expires_at);

-- One row per (scope, address, installation): signing in again from the same installation
-- replaces the token (the row, its id and its first use stay). The token itself is never kept:
-- only its SHA-256. A row ninety days past its last use is expired and deleted when next seen.
CREATE TABLE IF NOT EXISTS clients (
	id TEXT PRIMARY KEY,
	scope TEXT NOT NULL,
	address TEXT NOT NULL CHECK (address = lower(address) AND length(address) = 42),
	installation TEXT NOT NULL CHECK (length(installation) BETWEEN 22 AND 64),
	label TEXT NOT NULL CHECK (length(label) BETWEEN 1 AND 64),
	app TEXT NOT NULL CHECK (length(app) BETWEEN 1 AND 40),
	token_hash TEXT NOT NULL UNIQUE CHECK (length(token_hash) = 64),
	created_at INTEGER NOT NULL,
	signed_in_at INTEGER NOT NULL,
	last_used_at INTEGER NOT NULL,
	UNIQUE (scope, address, installation)
);
CREATE INDEX IF NOT EXISTS clients_address ON clients (scope, address);
