// DEV ONLY — the AirKeys key derivation and P-256 signing, checked against independent sources:
//   SLIP-0010 test vectors for nist256p1 (github.com/satoshilabs/slips, slip-0010.md),
//   BIP-39 test vectors (github.com/trezor/python-mnemonic, vectors.json, passphrase "TREZOR"),
//   RFC 6979 §A.2.5 (P-256, SHA-256), and WebCrypto's own ECDSA verify.

import { describe, expect, test } from "bun:test";
import { bytesToHex, hexToBytes, utf8Encode } from "../src/core/index.ts";
import { bip39Seed, foldTyped, formatPath, isNickname, parsePath, passkeyFromCredentialId, passkeyFromNickname, passkeyKey, slip10Derive } from "./airkeys-keys.ts";
import { compressed, derSignature, derToRaw, lowS, multiply, N, onCurve, sign, signRaw, spki, toBytes, verify } from "./p256.ts";

const h = (text: string) => hexToBytes(`0x${text}`);
const x = (bytes: Uint8Array) => bytesToHex(bytes).slice(2);

// [path, chain code, private, public] — SLIP-0010, "Test vector 1 for nist256p1" … "Test seed retry for nist256p1".
const SLIP10: { seed: string; chains: [string, string, string, string][] }[] = [
  {
    seed: "000102030405060708090a0b0c0d0e0f",
    chains: [
      ["m", "beeb672fe4621673f722f38529c07392fecaa61015c80c34f29ce8b41b3cb6ea", "612091aaa12e22dd2abef664f8a01a82cae99ad7441b7ef8110424915c268bc2", "0266874dc6ade47b3ecd096745ca09bcd29638dd52c2c12117b11ed3e458cfa9e8"],
      ["m/0'", "3460cea53e6a6bb5fb391eeef3237ffd8724bf0a40e94943c98b83825342ee11", "6939694369114c67917a182c59ddb8cafc3004e63ca5d3b84403ba8613debc0c", "0384610f5ecffe8fda089363a41f56a5c7ffc1d81b59a612d0d649b2d22355590c"],
      ["m/0'/1", "4187afff1aafa8445010097fb99d23aee9f599450c7bd140b6826ac22ba21d0c", "284e9d38d07d21e4e281b645089a94f4cf5a5a81369acf151a1c3a57f18b2129", "03526c63f8d0b4bbbf9c80df553fe66742df4676b241dabefdef67733e070f6844"],
      ["m/0'/1/2'", "98c7514f562e64e74170cc3cf304ee1ce54d6b6da4f880f313e8204c2a185318", "694596e8a54f252c960eb771a3c41e7e32496d03b954aeb90f61635b8e092aa7", "0359cf160040778a4b14c5f4d7b76e327ccc8c4a6086dd9451b7482b5a4972dda0"],
      ["m/0'/1/2'/2", "ba96f776a5c3907d7fd48bde5620ee374d4acfd540378476019eab70790c63a0", "5996c37fd3dd2679039b23ed6f70b506c6b56b3cb5e424681fb0fa64caf82aaa", "029f871f4cb9e1c97f9f4de9ccd0d4a2f2a171110c61178f84430062230833ff20"],
      ["m/0'/1/2'/2/1000000000", "b9b7b82d326bb9cb5b5b121066feea4eb93d5241103c9e7a18aad40f1dde8059", "21c4f269ef0a5fd1badf47eeacebeeaa3de22eb8e5b0adcd0f27dd99d34d0119", "02216cd26d31147f72427a453c443ed2cde8a1e53c9cc44e5ddf739725413fe3f4"],
    ],
  },
  {
    seed: "fffcf9f6f3f0edeae7e4e1dedbd8d5d2cfccc9c6c3c0bdbab7b4b1aeaba8a5a29f9c999693908d8a8784817e7b7875726f6c696663605d5a5754514e4b484542",
    chains: [
      ["m", "96cd4465a9644e31528eda3592aa35eb39a9527769ce1855beafc1b81055e75d", "eaa31c2e46ca2962227cf21d73a7ef0ce8b31c756897521eb6c7b39796633357", "02c9e16154474b3ed5b38218bb0463e008f89ee03e62d22fdcc8014beab25b48fa"],
      ["m/0", "84e9c258bb8557a40e0d041115b376dd55eda99c0042ce29e81ebe4efed9b86a", "d7d065f63a62624888500cdb4f88b6d59c2927fee9e6d0cdff9cad555884df6e", "039b6df4bece7b6c81e2adfeea4bcf5c8c8a6e40ea7ffa3cf6e8494c61a1fc82cc"],
      ["m/0/2147483647'", "f235b2bc5c04606ca9c30027a84f353acf4e4683edbd11f635d0dcc1cd106ea6", "96d2ec9316746a75e7793684ed01e3d51194d81a42a3276858a5b7376d4b94b9", "02f89c5deb1cae4fedc9905f98ae6cbf6cbab120d8cb85d5bd9a91a72f4c068c76"],
      ["m/0/2147483647'/1", "7c0b833106235e452eba79d2bdd58d4086e663bc8cc55e9773d2b5eeda313f3b", "974f9096ea6873a915910e82b29d7c338542ccde39d2064d1cc228f371542bbc", "03abe0ad54c97c1d654c1852dfdc32d6d3e487e75fa16f0fd6304b9ceae4220c64"],
      ["m/0/2147483647'/1/2147483646'", "5794e616eadaf33413aa309318a26ee0fd5163b70466de7a4512fd4b1a5c9e6a", "da29649bbfaff095cd43819eda9a7be74236539a29094cd8336b07ed8d4eff63", "03cb8cb067d248691808cd6b5a5a06b48e34ebac4d965cba33e6dc46fe13d9b933"],
      ["m/0/2147483647'/1/2147483646'/2", "3bfb29ee8ac4484f09db09c2079b520ea5616df7820f071a20320366fbe226a7", "bb0a77ba01cc31d77205d51d08bd313b979a71ef4de9b062f8958297e746bd67", "020ee02e18967237cf62672983b253ee62fa4dd431f8243bfeccdf39dbe181387f"],
    ],
  },
  {
    // "Test derivation retry for nist256p1": IL ≥ n at m/28578'.
    seed: "000102030405060708090a0b0c0d0e0f",
    chains: [
      ["m/28578'", "e94c8ebe30c2250a14713212f6449b20f3329105ea15b652ca5bdfc68f6c65c2", "06f0db126f023755d0b8d86d4591718a5210dd8d024e3e14b6159d63f53aa669", "02519b5554a4872e8c9c1c847115363051ec43e93400e030ba3c36b52a3e70a5b7"],
      ["m/28578'/33941", "9e87fe95031f14736774cd82f25fd885065cb7c358c1edf813c72af535e83071", "092154eed4af83e078ff9b84322015aefe5769e31270f62c3f66c33888335f3a", "0235bfee614c0d5b2cae260000bb1d0d84b270099ad790022c1ae0b2e782efe120"],
    ],
  },
  {
    // "Test seed retry for nist256p1": the first IL of the master key is ≥ n.
    seed: "a7305bc8df8d0951f0cb224c0e95d7707cbdf2c6ce7e8d481fec69c7ff5e9446",
    chains: [["m", "7762f9729fed06121fd13f326884c82f59aa95c57ac492ce8c9654e60efd130c", "3b8c18469a4634517d6d0b65448f8e6c62091b45540a1743c5846be55d47d88f", "0383619fadcde31063d8c5cb00dbfe1713f3e6fa169d8541a798752a1c1ca0cb20"]],
  },
];

describe("SLIP-10 nist256p1 (SLIP-0010 test vectors)", () => {
  for (const [i, vector] of SLIP10.entries()) {
    test(`vector set ${i + 1}, seed ${vector.seed.slice(0, 8)}…`, async () => {
      for (const [path, chain, priv, pub] of vector.chains) {
        const node = await slip10Derive(h(vector.seed), parsePath(path));
        expect(`${path} ${x(node.chainCode)} ${x(toBytes(node.key))} ${x(compressed(multiply(node.key)))}`).toBe(`${path} ${chain} ${priv} ${pub}`);
      }
    });
  }

  test("paths", () => {
    expect(parsePath("m/65738275'/8075'/7'/0")).toEqual([65738275 + 2 ** 31, 8075 + 2 ** 31, 7 + 2 ** 31, 0]);
    expect(formatPath(parsePath("m/0'/1/2H"))).toBe("m/0'/1/2'");
    expect(() => parsePath("m/2147483648")).toThrow();
  });
});

describe("BIP-39 seed (Trezor test vectors, passphrase TREZOR)", () => {
  const vectors: [string, string][] = [
    ["abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about", "c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04"],
    ["legal winner thank year wave sausage worth useful legal winner thank yellow", "2e8905819b8723fe2c1d161860e5ee1830318dbf49a83bd451cfb8440c28bd6fa457fe1296106559a3c80937a1c1069be3a3a5bd381ee6260e8d9739fce1f607"],
    [
      "void come effort suffer camp survey warrior heavy shoot primary clutch crush open amazing screen patrol group space point ten exist slush involve unfold",
      "01f5bced59dec48e362f2c45b5de68b9fd6c92c6634f44d6d40aab69056506f0e35524a518034ddc1192e1dacd32c1ed3eaa3c3b131c88ed8e7e54c49a5d0998",
    ],
  ];
  test("seeds", async () => {
    for (const [phrase, seed] of vectors) {
      expect(x(await bip39Seed(phrase, "TREZOR"))).toBe(seed);
      // Extra spaces and line breaks do not change the seed.
      expect(x(await bip39Seed(`  ${phrase.replaceAll(" ", "  \n")} `, "TREZOR"))).toBe(seed);
    }
  });
});

describe("P-256 ECDSA (RFC 6979 §A.2.5, SHA-256)", () => {
  const priv = 0xc9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721n;
  test("public key", () => {
    const pub = multiply(priv);
    expect(pub.x).toBe(0x60fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb6n);
    expect(pub.y).toBe(0x7903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299n);
    expect(onCurve(pub)).toBe(true);
  });

  test('k, r, s for "sample" and "test"', () => {
    const sample = signRaw(priv, utf8Encode("sample"));
    expect(sample.k).toBe(0xa6e3c57dd01abe90086538398355dd4c3b17aa873382b0f24d6129493d8aad60n);
    expect(sample.r).toBe(0xefd48b2aacb6a8fd1140dd9cd45e81d69d2c877b56aaf991c34d0ea84eaf3716n);
    expect(sample.s).toBe(0xf7cb1c942d657c41d436c7a1b6e29f65f3e900dbb9aff4064dc4ab2f843acda8n);
    const t = signRaw(priv, utf8Encode("test"));
    expect(t.k).toBe(0xd16b6ae827f17175e040871a1c7ec3500192c4c92677336ec2537acaee0008e0n);
    expect(t.r).toBe(0xf1abb023518351cd71d881567b1ea663ed3efcf6c5132b354f28d3b0b7d38367n);
    expect(t.s).toBe(0x019f4113742a2b14bd25926b49c649155f267e60d3814b4c0cc84250e46f0083n);
  });

  test("low-S and DER; WebCrypto verifies the signature", async () => {
    const message = utf8Encode("sample");
    const der = sign(priv, message);
    const raw = derToRaw(der);
    const s = BigInt(bytesToHex(raw.slice(32)));
    expect(s).toBe(N - 0xf7cb1c942d657c41d436c7a1b6e29f65f3e900dbb9aff4064dc4ab2f843acda8n);
    expect(s <= N / 2n).toBe(true);
    expect(lowS(5n)).toBe(5n);
    const pub = multiply(priv);
    expect(verify(pub, message, BigInt(bytesToHex(raw.slice(0, 32))), s)).toBe(true);
    const key = await crypto.subtle.importKey("spki", spki(pub) as Uint8Array<ArrayBuffer>, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, raw as Uint8Array<ArrayBuffer>, message as Uint8Array<ArrayBuffer>)).toBe(true);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, raw as Uint8Array<ArrayBuffer>, utf8Encode("other") as Uint8Array<ArrayBuffer>)).toBe(false);
  });

  test("DER integers: minimal, positive", () => {
    expect(x(derSignature(1n, 0x80n))).toBe("3007020101020200" + "80");
    expect(() => derToRaw(h("3008020200010202000a"))).toThrow();
    expect(x(derToRaw(derSignature(1n, 2n)))).toBe(`${"00".repeat(31)}01${"00".repeat(31)}02`);
  });
});

describe("the AirKeys key (AirKeys PROTOCOL §9.1)", () => {
  test("credential id = n ‖ the first 16 bytes of h; the mark is its start; the path holds the rest", () => {
    const pk = passkeyFromNickname("alice");
    const hHex = x(pk.h);
    expect(x(pk.credentialId)).toBe(`0007${hHex.slice(0, 32)}`);
    expect(pk.mark).toBe(hHex.slice(0, 8));
    const words = [0, 8, 16, 24].map((o) => (parseInt(hHex.slice(o, o + 8), 16) & 0x7fffffff) + 2 ** 31);
    expect(pk.path).toEqual([65738275 + 2 ** 31, 8075 + 2 ** 31, 7 + 2 ** 31, ...words]);
    const again = passkeyFromCredentialId(pk.credentialId)!;
    expect(again.path).toEqual(pk.path);
    expect(again.mark).toBe(pk.mark);
    expect(passkeyFromCredentialId(h(`0008${hHex.slice(0, 32)}`))).toBeNull();
    expect(passkeyFromCredentialId(h("0007aa"))).toBeNull();
  });

  test("nickname: 1–32 of a–z and 0–9; nothing else, nothing normalised", () => {
    for (const ok of ["a", "0", "alice", "alice2", "treasury", "abcdefghijklmnopqrstuvwxyz012345"]) expect(`${ok}: ${isNickname(ok)}`).toBe(`${ok}: true`);
    const bad = ["", "Alice", "ALICE", " alice", "alice ", "ali ce", "ali-ce", "ali_ce", "ali.ce", "alicé", "Ame\u0301lie", "\u0430lice", "a".repeat(33), "ali\u0000ce", "alice\n", "\u212a"];
    for (const text of bad) expect(`${JSON.stringify(text)}: ${isNickname(text)}`).toBe(`${JSON.stringify(text)}: false`);
    expect(() => passkeyFromNickname("Alice")).toThrow(RangeError);
  });

  test("an input field folds A–Z to a–z and nothing else", () => {
    expect(foldTyped("Alice2")).toBe("alice2");
    expect(foldTyped("TREASURY")).toBe("treasury");
    expect(foldTyped("Dev Alice")).toBe("dev alice");
    expect(isNickname(foldTyped("Dev Alice"))).toBe(false);
    expect(foldTyped("ÄLICE")).toBe("Älice");
    expect(foldTyped("\u212a")).toBe("\u212a");
  });

  test("the same phrase and nickname give the same key; another nickname another key", async () => {
    const seed = await bip39Seed("abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about");
    const a = await passkeyKey(seed, passkeyFromNickname("alice"));
    const b = await passkeyKey(seed, passkeyFromCredentialId(passkeyFromNickname("alice").credentialId)!);
    const c = await passkeyKey(seed, passkeyFromNickname("alice2"));
    expect(a.privateKey).toBe(b.privateKey);
    expect(a.privateKey).not.toBe(c.privateKey);
    expect(onCurve(a.publicKey)).toBe(true);
  });
});
