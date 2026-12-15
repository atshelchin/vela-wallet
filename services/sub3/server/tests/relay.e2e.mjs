// End-to-end test of the relay with sub3's own browser client (website/src/lib/pair):
// pairing, the move to the pair ID, messages both ways, reconnection with resend, a large message, closing.
//
//   wrangler dev --port 8788 --local   then   node tests/relay.e2e.mjs ws://127.0.0.1:8788/relay
import { connect, Room } from "../../website/src/lib/pair/index.js";

const relay = process.argv[2] ?? "ws://127.0.0.1:8788/relay";
const dec = new TextDecoder();
const timeout = (ms, what) => new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout: ${what}`)), ms));
const nextMessage = (conn) => new Promise((resolve) => conn.addEventListener("message", (e) => resolve(dec.decode(e.data)), { once: true }));
const until = (conn, state) =>
  new Promise((resolve) => {
    if (conn.state === state) return resolve();
    const on = () => conn.state === state && (conn.removeEventListener("state", on), resolve());
    conn.addEventListener("state", on);
  });
const step = async (name, promise) => {
  const t0 = Date.now();
  await Promise.race([promise, timeout(20_000, name)]);
  console.log(`ok   ${name} (${Date.now() - t0} ms)`);
};

const inviterRoom = Room.create(relay);
const invite = inviterRoom.invite;
const a = connect(inviterRoom);
const joinerRoom = Room.join(invite);
const joinerRecord = joinerRoom.toString();
let b = connect(joinerRoom);

await step("both connected", Promise.all([until(a, "connected"), until(b, "connected")]));
await step("inviter paired (moved to pair ID)", new Promise((r) => (a.room.paired ? r() : a.addEventListener("paired", r, { once: true }))));
await step("connected again at the pair ID", Promise.all([until(a, "connected"), until(b, "connected")]));

let got = nextMessage(a);
b.send("hello from the wallet");
await step("joiner → inviter", got.then((m) => { if (m !== "hello from the wallet") throw new Error(m); }));
got = nextMessage(b);
const acked = new Promise((r) => a.addEventListener("delivered", r, { once: true }));
a.send("hello from the dapp");
await step("inviter → joiner", got.then((m) => { if (m !== "hello from the dapp") throw new Error(m); }));
await step("joiner acknowledged", acked);

// The joiner goes away (a phone that sleeps); the inviter sends meanwhile; the joiner comes back from its record.
b.leave();
await step("joiner left", until(a, "waiting"));
a.send("queued while you were away");
const saved = b.room.toString();
b = connect(Room.parse(saved));
got = nextMessage(b);
await step("queued message delivered after reconnect", got.then((m) => { if (m !== "queued while you were away") throw new Error(m); }));

// A large message (chunked over many frames).
const big = "x".repeat(300_000);
got = nextMessage(a);
b.send(big);
await step("300 KB message", got.then((m) => { if (m.length !== big.length) throw new Error(`length ${m.length}`); }));

a.close();
await step("room closed by inviter, seen by joiner", Promise.all([until(a, "closed"), until(b, "closed")]));
console.log("joiner reason:", b.reason);
void joinerRecord;
process.exit(0);
