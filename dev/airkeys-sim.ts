// DEV ONLY — not part of the signing page or dist/. A browser page that plays AirKeys
// (AIRKEYS.md) so the AirKeys path of the signing page can be tried before the phone app exists:
//
//   1. the page's message: filmed with the camera, or pasted / dropped as JSON;
//   2. what the phone shows and asks: rpId · mark · hash digits, the nickname (once or twice);
//   3. the reply: shown as a Lumen Code for the page to film, and as JSON to copy.
//
// The logic is airkeys-device.ts / airkeys-keys.ts (tested); the code and the camera are the
// signing page's own components.

/// <reference lib="dom" />

import { plainHex } from "../src/page/airkeys.ts";
import { cameraView } from "../src/page/camera.ts";
import { h } from "../src/page/dom.ts";
import { pickStrings } from "../src/page/i18n.ts";
import { codeDisplay } from "../src/page/lumen-code.ts";
import { bip39Seed, formatPath, passkeyFromNickname } from "./airkeys-keys.ts";
import { AirKeysError, type Message, MESSAGE_FILE, readMessage, REPLY_FILE, respond, whatToAsk } from "./airkeys-device.ts";

const s = pickStrings("en");
const DEFAULT_PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

const phrase = h("textarea", { id: "phrase", rows: "2", spellcheck: "false" });
phrase.value = DEFAULT_PHRASE;
const pasted = h("textarea", { id: "message", rows: "5", spellcheck: "false", placeholder: '{"airkeys":1,"type":"passkey",…}  — paste or drop airkeys-passkey.json here' });
const readButton = h("button", { type: "button", id: "read-message" }, "Read the pasted message");
const scanButton = h("button", { type: "button", id: "scan-message", class: "primary" }, "Film the page's code");
const errorLine = h("p", { class: "error", id: "error", role: "alert" });
const askBox = h("section", { class: "card", id: "ask", hidden: true });
const replyBox = h("section", { class: "card", id: "reply-box", hidden: true });

let reply: { stop(): void } | null = null;

function error(text: string): void {
  errorLine.textContent = text;
}

const camera = cameraView(
  s,
  64 * 1024,
  (name, bytes) => {
    if (name !== MESSAGE_FILE) return `not ${MESSAGE_FILE}: ${name}`;
    pasted.value = new TextDecoder().decode(bytes);
    load(bytes);
    return true;
  },
  (running) => {
    scanButton.disabled = running;
  },
);

function load(bytes: Uint8Array): void {
  error("");
  reply?.stop();
  replyBox.hidden = true;
  let message: Message;
  try {
    message = readMessage(bytes);
  } catch (e) {
    error(`AirKeys refuses this message: ${e instanceof AirKeysError ? e.reason : String(e)}`);
    askBox.hidden = true;
    return;
  }
  showAsk(message);
}

function showAsk(m: Message): void {
  const ask = whatToAsk(m);
  const digits = plainHex(m.clientDataHash.slice(0, 4));
  const typed = h("input", { type: "text", id: "nickname", autocomplete: "off", spellcheck: "false" });
  const typedAgain = h("input", { type: "text", id: "nickname-again", autocomplete: "off", spellcheck: "false" });
  const compare = h("p", { class: "sim-compare", id: "compare" });
  const detail = h("p", { class: "muted", id: "detail" });
  const update = () => {
    const pk = ask.kind === "confirm" ? ask.passkey : typed.value.trim() !== "" ? passkeyFromNickname(typed.value.normalize("NFC").replace(/^ +| +$/g, "")) : null;
    compare.textContent = `${m.rpId} · ${pk?.mark ?? "????????"} · ${digits}`;
    detail.textContent = pk === null ? "" : `credential id ${plainHex(pk.credentialId)} · path ${formatPath(pk.path)}`;
  };
  typed.addEventListener("input", update);
  const confirm = h("button", { type: "button", id: "confirm", class: "primary" }, m.method === "create" ? "Create and reply" : "Confirm and sign");
  confirm.addEventListener("click", () => void sign(m, typed.value, typedAgain.value));
  const fields =
    ask.kind === "cannot"
      ? [h("p", { class: "error" }, `AirKeys cannot answer: ${ask.reason}`)]
      : ask.kind === "confirm"
        ? [h("p", {}, "One passkey is named: nothing to type.")]
        : ask.kind === "nickname"
          ? [h("label", { for: "nickname" }, "Nickname"), typed]
          : [
              h("p", {}, `The requester suggests the nickname "${ask.suggested}".`),
              h("label", { for: "nickname" }, "Nickname"),
              typed,
              h("label", { for: "nickname-again" }, "Nickname again"),
              typedAgain,
            ];
  askBox.replaceChildren(
    h("h2", {}, `2. ${m.method === "create" ? "Create a passkey" : "Sign"} for ${m.rpId}`),
    h("p", { class: "muted" }, "Compare with the signing page:"),
    compare,
    detail,
    ...fields,
    h("div", { class: "buttons start" }, ask.kind === "cannot" ? null : confirm),
  );
  if (ask.kind === "nickname-twice") typed.value = ask.suggested;
  askBox.hidden = false;
  update();
}

async function sign(m: Message, typed: string, typedAgain: string): Promise<void> {
  error("");
  try {
    const seed = await bip39Seed(phrase.value);
    const response = await respond(m, seed, typed, typedAgain);
    if (m.method === "create" && response.passkey.nickname !== m.name) {
      error(`Note: the nickname "${response.passkey.nickname}" is not the requester's suggestion "${m.name}".`);
    }
    showReply(response.bytes);
  } catch (e) {
    error(`Not signed: ${e instanceof AirKeysError ? e.reason : String(e)}`);
  }
}

function showReply(bytes: Uint8Array): void {
  reply?.stop();
  const code = codeDisplay(s, REPLY_FILE, bytes);
  const out = h("textarea", { id: "reply", rows: "6", readonly: true, spellcheck: "false" });
  out.value = new TextDecoder().decode(bytes);
  const copy = h("button", { type: "button", id: "copy-reply" }, "Copy the reply");
  copy.addEventListener("click", () => void navigator.clipboard?.writeText(out.value));
  replyBox.replaceChildren(h("h2", {}, "3. Show this reply to the signing page's camera"), code.element, h("label", { for: "reply" }, REPLY_FILE), out, h("div", { class: "buttons start" }, copy));
  replyBox.hidden = false;
  code.start();
  reply = code;
}

readButton.addEventListener("click", () => load(new TextEncoder().encode(pasted.value.trim())));
scanButton.addEventListener("click", () => camera.start());
pasted.addEventListener("dragover", (event) => event.preventDefault());
pasted.addEventListener("drop", (event) => {
  event.preventDefault();
  const file = event.dataTransfer?.files[0];
  if (file !== undefined) void file.arrayBuffer().then((buffer) => {
    pasted.value = new TextDecoder().decode(buffer);
    load(new Uint8Array(buffer));
  });
});

document.getElementById("sim")!.append(
  h("h1", {}, "AirKeys simulator"),
  h("p", { class: "dev-banner" }, "Development only: plays the phone of AIRKEYS.md in a browser. Never use a real recovery phrase here."),
  h("section", { class: "card" }, h("label", { for: "phrase" }, "Recovery phrase (BIP-39, no passphrase)"), phrase),
  h(
    "section",
    { class: "card" },
    h("h2", {}, "1. The signing page's message"),
    h("div", { class: "buttons start" }, scanButton),
    camera.element,
    h("label", { for: "message" }, `Or paste ${MESSAGE_FILE}`),
    pasted,
    h("div", { class: "buttons start" }, readButton),
  ),
  errorLine,
  askBox,
  replyBox,
);
