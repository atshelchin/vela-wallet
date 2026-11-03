#!/bin/sh
# End-to-end test of sign-in: nonce → EIP-4361 message → EIP-191 signature (cast) → session token → verify the
# token against the published JWKS (Node's crypto), and the rejections that matter.
#
#   wrangler dev --port 8788 --local   then   sh tests/auth.e2e.sh http://127.0.0.1:8788
set -eu
API=${1:-http://127.0.0.1:8788}
KEY=0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d
ADDR=$(cast wallet address $KEY)
SITE=https://app.example
CHAIN_ID=${CHAIN_ID:-$(curl -sf "$API/v1/chains" | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).chains[0].chainId.split(":")[1]))')}

N=$(curl -sf -X POST "$API/v1/auth/nonce")
NONCE=$(echo "$N" | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).nonce))')
ISSUED=$(echo "$N" | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).issuedAt))')
DOMAIN=$(echo "$N" | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).domain))')
URI=$(echo "$N" | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).uri))')
MSG=$(printf '%s wants you to sign in with your Ethereum account:\n%s\n\nSign in to %s with sub3.\n\nURI: %s\nVersion: 1\nChain ID: %s\nNonce: %s\nIssued At: %s\nResources:\n- %s' "$DOMAIN" "$ADDR" "$SITE" "$URI" "$CHAIN_ID" "$NONCE" "$ISSUED" "$SITE")
SIG=$(cast wallet sign --private-key $KEY "$MSG")
body() { node -e 'console.log(JSON.stringify({message: process.argv[1], signature: process.argv[2]}))' "$1" "$2"; }

echo "--- valid sign-in"
OUT=$(curl -s -X POST "$API/v1/auth/verify" -d "$(body "$MSG" "$SIG")")
echo "$OUT" | head -c 120; echo
TOKEN=$(echo "$OUT" | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).token))')

echo "--- token verifies against the JWKS"
curl -sf "$API/.well-known/jwks.json" > /tmp/sub3-jwks.json
node --input-type=module -e '
import { readFileSync } from "node:fs";
import { createPublicKey, verify } from "node:crypto";
const [token, addr, site] = process.argv.slice(1);
const jwks = JSON.parse(readFileSync("/tmp/sub3-jwks.json", "utf8"));
const [h, c, s] = token.split(".");
const header = JSON.parse(Buffer.from(h, "base64url"));
const claims = JSON.parse(Buffer.from(c, "base64url"));
const jwk = jwks.keys.find((k) => k.kid === header.kid);
const ok = verify(null, Buffer.from(`${h}.${c}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(s, "base64url"));
if (!ok) throw new Error("signature does not verify");
if (header.alg !== "EdDSA") throw new Error("alg");
if (claims.sub !== addr.toLowerCase() || claims.aud !== site || !/^https?:\/\//.test(claims.iss)) throw new Error(JSON.stringify(claims));
if (claims.exp - claims.iat !== 7 * 24 * 3600) throw new Error("lifetime");
console.log("ok  ", JSON.stringify(claims));
' "$TOKEN" "$ADDR" "$SITE"

expect401() {
  code=$(curl -s -o /tmp/sub3-out.json -w '%{http_code}' -X POST "$API/v1/auth/verify" -d "$2")
  [ "$code" = 401 ] || { echo "FAIL $1: $code $(cat /tmp/sub3-out.json)"; exit 1; }
  echo "ok   $1 → 401 $(cat /tmp/sub3-out.json)"
}
echo "--- rejections"
OTHER=$(cast wallet sign --private-key 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a "$MSG")
expect401 "signed by someone else" "$(body "$MSG" "$OTHER")"
TAMPERED=$(printf '%s' "$MSG" | sed 's#- https://app.example#- https://evil.example#')
expect401 "site changed after signing" "$(body "$TAMPERED" "$SIG")"
WRONG=$(printf '%s' "$MSG" | sed "s/^$DOMAIN wants/evil.example wants/")
expect401 "another domain" "$(body "$WRONG" "$(cast wallet sign --private-key $KEY "$WRONG")")"
FORGED=$(printf '%s' "$MSG" | sed "s/Nonce: $NONCE/Nonce: $(printf '%064d' 0)/")
expect401 "forged nonce" "$(body "$FORGED" "$(cast wallet sign --private-key $KEY "$FORGED")")"
echo "all auth checks passed"
