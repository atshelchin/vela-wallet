// Interop: sub3's client as the DApp side (inviter), PeerConnect's reference JavaScript client as the wallet.
//
//   node tests/interop.e2e.mjs ws://127.0.0.1:8788/relay /path/to/peerconnect/js/index.js
import * as sub3 from "../../website/src/lib/pair/index.js";

const relay = process.argv[2];
const ref = await import(process.argv[3]);
const dec = new TextDecoder();
const until = (c, s) => new Promise((r) => { if (c.state === s) return r(); const f = () => c.state === s && (c.removeEventListener("state", f), r()); c.addEventListener("state", f); });
const msg = (c) => new Promise((r) => c.addEventListener("message", (e) => r(dec.decode(e.data)), { once: true }));
const race = (p, what) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error("timeout: " + what)), 15000))]);

const room = sub3.Room.create(relay);
const a = sub3.connect(room);
const b = ref.connect(ref.Room.join(room.invite));
await race(new Promise((r) => a.addEventListener("paired", r, { once: true })), "paired");
await race(Promise.all([until(a, "connected"), until(b, "connected")]), "connected at pair id");
let m = msg(a); b.send("from reference wallet"); console.log("ok   ref → sub3:", await race(m, "ref→sub3"));
m = msg(b); a.send("from sub3 dapp"); console.log("ok   sub3 → ref:", await race(m, "sub3→ref"));
a.close();
await race(Promise.all([until(a, "closed"), until(b, "closed")]), "closed");
console.log("ok   closed:", b.reason);
process.exit(0);
