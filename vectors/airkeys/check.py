# Independent check of test-vectors.json beside this file: Python stdlib (PBKDF2, HMAC-SHA512, SHA-256,
# unicodedata) and the 'cryptography' package (OpenSSL) for P-256 and deterministic ECDSA (RFC 6979).
#
# test-vectors.json is AirKeys' own (AirKeys PROTOCOL §9), copied unchanged from the AirKeys repository,
# core/wallet/tests/data/signthis-airkeys-vectors.json, sha256
# 6ff3f871561b684c66afdd71749a313095fca33732c4bf6a21298022ad0d1813. AirKeys' copy is the authoritative
# one: to update, copy it again; never edit it here.
#
#   python3 vectors/airkeys/check.py [file]
import hashlib, hmac, json, os, re, sys, unicodedata
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature, encode_dss_signature

N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
v = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "test-vectors.json")))
ok = True
def check(name, a, b):
    global ok
    good = a == b
    ok &= good
    print(("pass " if good else "FAIL ") + name + ("" if good else f": {a} != {b}"))

seed = hashlib.pbkdf2_hmac("sha512", unicodedata.normalize("NFKD", v["recoveryPhrase"]).encode(), b"mnemonic", 2048, 64)
check("BIP-39 seed", seed.hex(), v["seed"])

def slip10_hardened(seed, path):
    I = hmac.new(b"Nist256p1 seed", seed, hashlib.sha512).digest()
    while not (0 < int.from_bytes(I[:32], "big") < N):
        I = hmac.new(b"Nist256p1 seed", I, hashlib.sha512).digest()
    k, c = int.from_bytes(I[:32], "big"), I[32:]
    for i in path:
        assert i >= 0x80000000
        I = hmac.new(c, b"\0" + k.to_bytes(32, "big") + i.to_bytes(4, "big"), hashlib.sha512).digest()
        while True:
            il = int.from_bytes(I[:32], "big"); child = (il + k) % N
            if il < N and child != 0: break
            I = hmac.new(c, b"\1" + I[32:] + i.to_bytes(4, "big"), hashlib.sha512).digest()
        k, c = child, I[32:]
    return k

# The nickname grammar, written independently: whole text, ASCII a-z 0-9 only, 1 to 32 characters.
def is_nickname(t):
    return 1 <= len(t) <= 32 and all(c in "abcdefghijklmnopqrstuvwxyz0123456789" for c in t)
def fold(t):
    return "".join(chr(ord(c) + 32) if "A" <= c <= "Z" else c for c in t)
check("grammar agrees with a regular expression on every listed text",
      all(is_nickname(t) == bool(re.fullmatch(r"[a-z0-9]{1,32}", t)) for t in [p["nickname"] for p in v["passkeys"]] + [n["text"] for n in v["notNicknames"]]), True)
for n in v["notNicknames"]:
    check(f"not a nickname: {n['text']!r} ({n['why']})", is_nickname(n["text"]), False)
    check(f"  code points of {n['text']!r}", " ".join(f"U+{ord(c):04X}" for c in n["text"]), n["codePoints"])
for f in v["inputFieldFolding"]:
    check(f"input field folds {f['typed']!r}", (fold(f["typed"]), is_nickname(fold(f["typed"]))), (f["fieldShows"], f["isNickname"]))
lengths = [len(p["nickname"]) for p in v["passkeys"]]
check("passkeys include a 1-character, a 32-character and a digit nickname", (1 in lengths, 32 in lengths, any(any(c.isdigit() for c in p["nickname"]) for p in v["passkeys"])), (True, True, True))

keys = {}
for p in v["passkeys"]:
    nick = p["nickname"]
    check(f"{nick!r}: is a nickname", is_nickname(nick), True)
    check(f"{nick!r}: ASCII bytes", nick.encode("ascii").hex(), p["nicknameAscii"])
    h = hashlib.sha256(nick.encode()).digest()
    words = [int.from_bytes(h[o:o+4], "big") & 0x7fffffff for o in (0, 4, 8, 12)]
    path = [65738275 | 0x80000000, 8075 | 0x80000000, 7 | 0x80000000] + [w | 0x80000000 for w in words]
    k = slip10_hardened(seed, path)
    pub = ec.derive_private_key(k, ec.SECP256R1()).public_key()
    nums = pub.public_numbers()
    spki = pub.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo).hex()
    label = repr(nick)
    check(f"{label}: h", h.hex(), p["h"])
    check(f"{label}: path", path, p["pathIndexes"])
    check(f"{label}: private key", format(k, "064x"), p["privateKey"])
    check(f"{label}: public x, y", (format(nums.x, "064x"), format(nums.y, "064x")), (p["publicKeyX"], p["publicKeyY"]))
    check(f"{label}: SPKI", spki, p["publicKeySpki"])
    cose = "a5010203262001215820" + format(nums.x, "064x") + "225820" + format(nums.y, "064x")
    check(f"{label}: COSE key", cose, p["publicKeyCose"])
    check(f"{label}: credential id", "0007" + h[:16].hex(), p["credentialId"])
    check(f"{label}: mark", h[:4].hex(), p["mark"])
    keys[p["credentialId"]] = ec.derive_private_key(k, ec.SECP256R1())

for name, e in v["exchanges"].items():
    if e.get("suggestedName") is not None:
        typed = e["typedOnPhone"][0]
        f = fold(e["suggestedName"])
        note = {"kind": "unusable"} if not is_nickname(f) else ({"kind": "same"} if f == typed else {"kind": "differs", "nickname": f})
        check(f"{name}: what the phone says about the suggestion {e['suggestedName']!r}", note, e["phoneSaysAboutSuggestion"])
    for t in e["typedOnPhone"]:
        check(f"{name}: typed {t!r} is a nickname", is_nickname(t), True)
    if e["typedOnPhone"]:
        h = hashlib.sha256(e["typedOnPhone"][0].encode()).digest()
        check(f"{name}: credential id from the typed nickname", "0007" + h[:16].hex(), json.loads(e["airkeys-passkey-signed.json"])["credentialId"])
    cd = e["clientDataJSON"].encode()
    check(f"{name}: clientDataHash", hashlib.sha256(cd).hexdigest(), e["clientDataHash"])
    reply = json.loads(e["airkeys-passkey-signed.json"])
    msg = json.loads(e["airkeys-passkey.json"])
    ad = bytes.fromhex(e["authenticatorData"])
    check(f"{name}: rpIdHash", ad[:32].hex(), hashlib.sha256(msg["rpId"].encode()).hexdigest())
    flags = ad[32]
    # AirKeys PROTOCOL §9.3: user present, user verified, backup eligible, backed up; attested data on create.
    check(f"{name}: flags", flags, 0x5D if msg["method"] == "create" else 0x1D)
    check(f"{name}: backed up only if backup eligible", flags & 0x10 == 0 or flags & 0x08 != 0, True)
    check(f"{name}: counter", ad[33:37].hex(), "00000000")
    key = keys[reply["credentialId"]]
    if msg["method"] == "create":
        check(f"{name}: aaguid", ad[37:53].hex(), "64f0777af0b64091890cdfa2058e27b6")
        L = int.from_bytes(ad[53:55], "big")
        check(f"{name}: credential id in authData", ad[55:55+L].hex(), reply["credentialId"])
        nums = key.public_key().public_numbers()
        check(f"{name}: COSE key in authData", ad[55+L:].hex(), "a5010203262001215820" + format(nums.x, "064x") + "225820" + format(nums.y, "064x"))
        check(f"{name}: reply publicKey", reply["publicKey"], key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo).hex())
        att = bytes.fromhex(e["answer"]["result"]["credential"]["attestationObject"][2:])
        sig = bytes.fromhex(reply["signature"])
        expect_att = (bytes.fromhex("a3") + b"\x63fmt" + b"\x66packed" + b"\x67attStmt" + bytes.fromhex("a2") + b"\x63alg" + b"\x26" + b"\x63sig"
                      + bytes([0x58, len(sig)]) + sig + b"\x68authData" + (bytes([0x58, len(ad)]) if len(ad) < 256 else bytes([0x59]) + len(ad).to_bytes(2, "big")) + ad)
        check(f"{name}: attestationObject (hand-built CBOR)", att.hex(), expect_att.hex())
    signed = ad + bytes.fromhex(e["clientDataHash"])
    check(f"{name}: signedData", signed.hex(), e["signedData"])
    der = bytes.fromhex(e["signatureDer"])
    try:
        key.public_key().verify(der, signed, ec.ECDSA(hashes.SHA256())); good = True
    except Exception:
        good = False
    check(f"{name}: OpenSSL verifies the signature", good, True)
    r, s = decode_dss_signature(der)
    check(f"{name}: low S", s <= N // 2, True)
    try:
        det = key.sign(signed, ec.ECDSA(hashes.SHA256(), deterministic_signing=True))
        r2, s2 = decode_dss_signature(det)
        s2 = min(s2, N - s2)
        check(f"{name}: RFC 6979 signature (OpenSSL deterministic_signing, then low-S)", encode_dss_signature(r2, s2).hex(), e["signatureDer"])
    except TypeError as err:
        print("skip deterministic signing:", err)
    a = e["answer"]["result"]
    if msg["method"] == "get":
        check(f"{name}: answer assertion = reply bytes", (a["assertion"]["authenticatorData"][2:], a["assertion"]["signature"][2:], a["assertion"]["credentialId"][2:]), (reply["authenticatorData"], reply["signature"], reply["credentialId"]))
        check(f"{name}: answer clientDataJSON", bytes.fromhex(a["assertion"]["clientDataJSON"][2:]).decode(), e["clientDataJSON"])
    else:
        check(f"{name}: answer clientDataJSON", bytes.fromhex(a["credential"]["clientDataJSON"][2:]).decode(), e["clientDataJSON"])
print("ALL PASS" if ok else "SOME FAILED")
