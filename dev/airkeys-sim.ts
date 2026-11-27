// DEV ONLY — not part of the signing page or dist/. A browser page that plays AirKeys
// (AirKeys PROTOCOL §9) so the AirKeys path of the signing page can be tried before the phone app exists:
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
import { stringsFor } from "../src/page/i18n.ts";
import { codeView } from "../src/page/lumen-code.ts";
import { bip39Seed, foldTyped, formatPath, isNickname, passkeyFromNickname } from "./airkeys-keys.ts";
import { AirKeysError, type Message, MESSAGE_FILE, readMessage, REPLY_FILE, respond, suggestionNote, whatToAsk } from "./airkeys-device.ts";

const s = stringsFor("en");
const DEFAULT_PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

const phrase = h("textarea", { id: "phrase", rows: "2", spellcheck: "false" });
phrase.value = DEFAULT_PHRASE;
const pasted = h("textarea", { id: "message", rows: "5", spellcheck: "false", placeholder: '{"airkeys":1,"type":"passkey",…}  — paste or drop airkeys-passkey.json here' });
const readButton = h("button", { type: "button", id: "read-message" }, "Read the pasted message");
const scanButton = h("button", { type: "button", id: "scan-message", class: "primary" }, "Film the page's code");
const errorLine = h("p", { class: "error", id: "error", role: "alert" });
const askBox = h("section", { class: "card", id: "ask", hidden: true });
const replyBox = h("section", { class: "card", id: "reply-box", hidden: true });

let reply: { close(): void } | null = null;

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
  reply?.close();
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
  // The input fields fold A–Z to a–z as the person types (AirKeys PROTOCOL §9.1) and change nothing else.
  const field = (id: string) => {
    const input = h("input", { type: "text", id, autocomplete: "off", autocapitalize: "none", spellcheck: "false", maxlength: "32" });
    input.addEventListener("input", () => {
      const folded = foldTyped(input.value);
      if (folded !== input.value) input.value = folded;
      update();
    });
    return input;
  };
  const typed = field("nickname");
  const typedAgain = field("nickname-again");
  const compare = h("p", { class: "sim-compare", id: "compare" });
  const detail = h("p", { class: "muted", id: "detail" });
  const note = h("p", { id: "nickname-note" });
  const update = () => {
    const valid = isNickname(typed.value);
    const pk = ask.kind === "confirm" ? ask.passkey : valid ? passkeyFromNickname(typed.value) : null;
    compare.textContent = `${m.rpId} · ${pk?.mark ?? "????????"} · ${digits}`;
    detail.textContent = pk === null ? "" : `credential id ${plainHex(pk.credentialId)} · path ${formatPath(pk.path)}`;
    if (ask.kind !== "nickname" && ask.kind !== "nickname-twice") return;
    const problems: string[] = [];
    if (typed.value !== "" && !valid) problems.push("A nickname is 1–32 characters, a–z and 0–9 only.");
    if (ask.kind === "nickname-twice" && typedAgain.value !== "" && typedAgain.value !== typed.value) problems.push("The two nicknames differ.");
    if (ask.kind === "nickname-twice" && valid) {
      const sug = suggestionNote(ask.suggested, typed.value);
      if (sug.kind === "differs") problems.push(`The site suggested "${sug.nickname}"; you typed "${typed.value}". Both are valid nicknames; they are different passkeys.`);
      if (sug.kind === "unusable") problems.push(`The site suggested "${ask.suggested}", which cannot be used as typed: a nickname is a–z and 0–9 only.`);
    }
    note.textContent = problems.join(" ");
  };
  const confirm = h("button", { type: "button", id: "confirm", class: "primary" }, m.method === "create" ? "Create and reply" : "Confirm and sign");
  confirm.addEventListener("click", () => void sign(m, typed.value, typedAgain.value));
  const fields =
    ask.kind === "cannot"
      ? [h("p", { class: "error" }, `AirKeys cannot answer: ${ask.reason}`)]
      : ask.kind === "confirm"
        ? [h("p", {}, "One passkey is named: nothing to type.")]
        : ask.kind === "nickname"
          ? [h("label", { for: "nickname" }, "Nickname (a–z, 0–9)"), typed, note]
          : [
              h("p", {}, `The site suggests the name "${ask.suggested}".`),
              h("label", { for: "nickname" }, "Nickname (a–z, 0–9)"),
              typed,
              h("label", { for: "nickname-again" }, "Nickname again"),
              typedAgain,
              note,
            ];
  askBox.replaceChildren(
    h("h2", {}, `2. ${m.method === "create" ? "Create a passkey" : "Sign"} for ${m.rpId}`),
    h("p", { class: "muted" }, "Compare with the signing page:"),
    compare,
    detail,
    ...fields,
    h("div", { class: "buttons start" }, ask.kind === "cannot" ? null : confirm),
  );
  // A suggestion that folds to a valid nickname is offered in the first field; the person types it again.
  if (ask.kind === "nickname-twice" && isNickname(foldTyped(ask.suggested))) typed.value = foldTyped(ask.suggested);
  askBox.hidden = false;
  update();
}

async function sign(m: Message, typed: string, typedAgain: string): Promise<void> {
  error("");
  try {
    const seed = await bip39Seed(phrase.value);
    const response = await respond(m, seed, typed, typedAgain);
    showReply(response.bytes);
  } catch (e) {
    error(`Not signed: ${e instanceof AirKeysError ? e.reason : String(e)}`);
  }
}

function showReply(bytes: Uint8Array): void {
  reply?.close();
  // The reply over the whole window, as a phone shows it; "Close" leaves the JSON below.
  const close = h("button", { type: "button", id: "close-reply" }, "Close");
  const show = h("button", { type: "button", id: "show-reply" }, "Show the reply code again");
  const code = codeView(s, REPLY_FILE, bytes, { top: [h("p", { class: "code-view-title" }, "Show this reply to the signing page's camera")], actions: [close] });
  close.addEventListener("click", () => code.close());
  show.addEventListener("click", () => code.open());
  const out = h("textarea", { id: "reply", rows: "6", readonly: true, spellcheck: "false" });
  out.value = new TextDecoder().decode(bytes);
  const copy = h("button", { type: "button", id: "copy-reply" }, "Copy the reply");
  copy.addEventListener("click", () => void navigator.clipboard?.writeText(out.value));
  replyBox.replaceChildren(h("h2", {}, "3. Show this reply to the signing page's camera"), code.element, h("label", { for: "reply" }, REPLY_FILE), out, h("div", { class: "buttons start" }, show, copy));
  replyBox.hidden = false;
  code.open();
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
  h("p", { class: "dev-banner" }, "Development only: plays the phone of AirKeys PROTOCOL §9 in a browser. Never use a real recovery phrase here."),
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
