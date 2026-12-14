// The extension's settings (DEPLOY.md §2), inside sign.html: which rpId the extension signs for,
// whether Chrome lets it, and a deliberate way to change it. Drawn like the request: a slip whose
// one marked value is the rpId, the rule in one line under its edge, the action at the bottom.
//
//   settingsScreen    the page opened with no request (the toolbar icon, the options, by hand);
//                     once Chrome lets it use the rpId, its action bar offers to scan a request
//                     and, last, to paste one (CHANNELS.md §3.3, §4)
//   permissionScreen  a request has arrived and Chrome has not yet given the permission
//   nativeScreen      a desktop app's first request (CHANNELS.md §5): allow "nativeMessaging"
//
// Never drawn on the web. Every click that asks Chrome for a permission calls it first, before
// anything is awaited: Chrome accepts the request only inside the click.

/// <reference lib="dom" />

import { type Child, h, replace } from "./dom.ts";
import type { ExtensionSettings, Grant } from "./extension.ts";
import type { Strings } from "./i18n.ts";
import { DEFAULT_RP_ID, parseRpId } from "./settings.ts";
import { type StartActions, startButtons } from "./start-view.ts";

/** The rpId as the slip's figure: small label, the domain large behind the marker. */
function rpIdFigure(s: Strings, rpId: string, chosen: boolean): HTMLElement {
  return h(
    "div",
    { class: "figure figure-plain" },
    h("p", { class: "eyebrow" }, s.t.settings.eyebrow),
    h(
      "p",
      { class: "figure-value" },
      rpId === "" ? h("span", { class: "v" }, s.t.settings.none) : h("span", { class: "mark" }, h("code", { class: "v" }, rpId)),
      chosen || rpId === "" ? null : h("span", { class: "muted rp-default" }, s.t.settings.isDefault),
    ),
    rpId === DEFAULT_RP_ID ? h("p", { class: "rp-note" }, s.t.settings.vela) : null,
  );
}

/** The foot of the slip: what a requester pins and what it checks. */
function aboutFoot(s: Strings, origin: string, version: string | null): HTMLElement {
  const item = (label: string, value: string) => h("div", { class: "foot-item" }, h("dt", {}, label), " ", h("dd", {}, h("code", { class: "v" }, value)));
  return h("dl", { class: "foot" }, item(s.t.settings.extension, origin), item(s.t.settings.version, version ?? "—"));
}

function grantText(s: Strings, grant: Grant): string | null {
  return grant === "granted" ? null : grant === "refused" ? s.t.settings.refused : s.t.settings.failed;
}

/**
 * The settings view. `version` is the page's H, or null outside a built sign.html. `start`: the
 * ways in without a request, offered in the action bar once the rpId may be used.
 */
export function settingsScreen(s: Strings, settings: ExtensionSettings, version: string | null, start: StartActions | null = null): HTMLElement {
  const root = h("article", { class: "request asking settings" }, h("section", { class: "slip" }, h("p", { class: "muted" }, s.t.loading)));
  let note: string | null = null;

  const draw = async () => {
    const { rpId, chosen } = await settings.load();
    const permitted = await settings.permitted(rpId);
    replace(root, ...body(rpId, chosen, permitted));
  };

  const body = (rpId: string, chosen: boolean, permitted: boolean): Child[] => {
    const status = h("p", { class: "status rp-status", role: "status" }, note);
    note = null;

    // Changing the rpId: type a domain, see from → to, then switch. Two clicks and Chrome's own prompt.
    const input = h("input", { type: "text", class: "rp-input", id: "rp-input", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: "example.com", "aria-label": s.t.settings.changeLabel }) as HTMLInputElement;
    const change = h("button", { type: "button" }, s.t.settings.change);
    const confirmBox = h("div", { class: "rp-switch-box" });
    const problem = h("p", { class: "status rp-problem", role: "status" });
    const propose = () => {
      replace(confirmBox);
      const parsed = parseRpId(input.value);
      if ("problem" in parsed) {
        replace(problem, s.t.settings.problems[parsed.problem]);
        return;
      }
      if (parsed.rpId === rpId) {
        replace(problem, s.text(s.t.settings.same, { rpId }));
        return;
      }
      replace(problem);
      const to = parsed.rpId;
      const doSwitch = h("button", { type: "button", class: "primary" }, s.text(s.t.settings.switchTo, { to }));
      const cancel = h("button", { type: "button" }, s.t.settings.cancel);
      doSwitch.addEventListener("click", () => {
        doSwitch.disabled = true;
        void settings.choose(to, rpId).then((grant) => {
          note = grantText(s, grant);
          void draw();
        });
      });
      cancel.addEventListener("click", () => replace(confirmBox));
      replace(
        confirmBox,
        h("p", { class: "rp-switch" }, h("code", { class: "v" }, rpId === "" ? s.t.settings.none : rpId), h("span", { class: "rp-arrow" }, " → "), h("code", { class: "v mark" }, to)),
        rpId === "" ? null : h("p", { class: "muted" }, s.text(s.t.settings.confirm, { from: rpId })),
        h("div", { class: "buttons start" }, cancel, doSwitch),
      );
      doSwitch.focus();
    };
    change.addEventListener("click", propose);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") propose();
    });

    // Allowing the rpId in use: shown in the action bar until Chrome has given it.
    let bar: HTMLElement | null = null;
    if (!permitted && rpId !== "") {
      const allow = h("button", { type: "button", class: "primary" }, s.text(s.t.settings.allow, { rpId }));
      allow.addEventListener("click", () => {
        void settings.grant(rpId).then((grant) => {
          note = grantText(s, grant);
          void draw();
        });
      });
      bar = h("div", { class: "actionbar" }, h("div", { class: "bar-row" }, h("p", { class: "muted rp-chrome" }, s.text(s.t.settings.chromeWords, { rpId })), h("div", { class: "buttons main" }, allow)), status);
    } else if (permitted && start !== null) {
      bar = h("div", { class: "actionbar start-bar" }, ...startButtons(s, start), status);
    }

    return [
      h(
        "section",
        { class: "slip" },
        rpIdFigure(s, rpId, chosen),
        rpId === "" ? null : h("p", { class: permitted ? "rp-allowed" : "rp-allowed no" }, permitted ? `✓ ${s.t.settings.allowed}` : s.t.settings.notAllowed),
        aboutFoot(s, settings.origin, version),
      ),
      h("p", { class: "claims rp-advice" }, s.t.settings.advice),
      h("div", { class: "rp-change" }, h("label", { for: "rp-input", class: "eyebrow" }, s.t.settings.changeLabel), h("div", { class: "rp-row" }, input, change), problem, confirmBox),
      bar ?? status,
    ];
  };

  void draw();
  return root;
}

/**
 * Shown when a request arrives and Chrome has not given the permission for the rpId in use:
 * allow it (the request then goes on to be shown) or do not sign. Resolves true once granted.
 */
export function permissionScreen(s: Strings, settings: ExtensionSettings, rpId: string): { element: HTMLElement; ready(): void; dispose(): void; outcome: Promise<boolean> } {
  let resolve: (granted: boolean) => void = () => {};
  const outcome = new Promise<boolean>((r) => (resolve = r));
  const status = h("p", { class: "status rp-status", role: "status" });
  const allow = h("button", { type: "button", class: "primary" }, s.text(s.t.settings.allow, { rpId }));
  const decline = h("button", { type: "button" }, s.t.reject);
  allow.addEventListener("click", () => {
    void settings.grant(rpId).then((grant) => {
      if (grant === "granted") resolve(true);
      else replace(status, grantText(s, grant));
    });
  });
  decline.addEventListener("click", () => resolve(false));
  const element = h(
    "article",
    { class: "request asking settings" },
    h(
      "section",
      { class: "slip" },
      h("h1", { class: "headline" }, s.t.settings.askTitle),
      rpIdFigure(s, rpId, true),
      h("p", { class: "rp-note" }, s.t.settings.askBody),
    ),
    h("p", { class: "claims rp-advice" }, s.t.settings.advice),
    h(
      "div",
      { class: "actionbar" },
      h("div", { class: "bar-row" }, h("p", { class: "muted rp-chrome" }, s.text(s.t.settings.chromeWords, { rpId })), h("div", { class: "buttons main" }, decline, allow)),
      status,
    ),
  );
  return { element, ready: () => allow.focus(), dispose: () => {}, outcome };
}

/** What the person chose on the native messaging screen. */
export type NativeChoice = "granted" | "refused" | "declined";

/**
 * A desktop app's first request (CHANNELS.md §5): the page asks before Chrome does, on a click.
 * Resolves with the person's choice, or with Chrome's when it was asked.
 */
export function nativeScreen(s: Strings, settings: ExtensionSettings, host: string): { element: HTMLElement; ready(): void; dispose(): void; outcome: Promise<NativeChoice> } {
  let resolve: (choice: NativeChoice) => void = () => {};
  const outcome = new Promise<NativeChoice>((r) => (resolve = r));
  const status = h("p", { class: "status rp-status", role: "status" });
  const allow = h("button", { type: "button", class: "primary" }, s.t.native.allow);
  const decline = h("button", { type: "button" }, s.t.native.decline);
  allow.addEventListener("click", () => {
    // Asked first, with nothing awaited before it: Chrome takes the request only inside the click.
    void settings.allowNative().then((grant) => {
      if (grant === "granted") resolve("granted");
      else if (grant === "refused") resolve("refused");
      else replace(status, s.t.settings.failed);
    });
  });
  decline.addEventListener("click", () => resolve("declined"));
  const element = h(
    "article",
    { class: "request asking settings native" },
    h(
      "section",
      { class: "slip" },
      h("h1", { class: "headline" }, s.t.native.askTitle),
      h("p", { class: "rp-note" }, ...sentenceOf(s.t.native.askBody, "host", h("code", { class: "v" }, host))),
    ),
    h(
      "div",
      { class: "actionbar" },
      h("div", { class: "bar-row" }, h("p", { class: "muted rp-chrome" }, s.t.native.chromeWords), h("div", { class: "buttons main" }, decline, allow)),
      status,
    ),
  );
  return { element, ready: () => allow.focus(), dispose: () => {}, outcome };
}

/** A template with one slot holding an element. */
function sentenceOf(template: string, slot: string, node: HTMLElement): Child[] {
  const at = template.indexOf(`{${slot}}`);
  return at < 0 ? [template] : [template.slice(0, at), node, template.slice(at + slot.length + 2)];
}
