// The extension's settings (DEPLOY.md §2), inside sign.html: which rpIds the extension signs for,
// whether Chrome lets it use each, and a deliberate way to add or remove one. Drawn like the
// request: a slip whose marked values are the rpIds, the rule in one line under its edge, the
// action at the bottom.
//
//   settingsScreen    the page opened with no request (the toolbar icon, the options, by hand);
//                     once Chrome lets it use every rpId, its action bar offers to scan a request
//                     and, last, to paste one (CHANNELS.md §3.3, §4)
//   permissionScreen  a request has arrived and Chrome has not yet given the permission
//   nativeScreen      a desktop app's first request (CHANNELS.md §5): allow "nativeMessaging"
//
// Never drawn on the web. Every click that asks Chrome for a permission calls it first, before
// anything is awaited: Chrome accepts the request only inside the click. Adding an rpId never
// touches another's permission; removing one gives its permission back.

/// <reference lib="dom" />

import { type Child, h, replace } from "./dom.ts";
import type { ExtensionSettings, Grant } from "./extension.ts";
import type { Strings } from "./i18n.ts";
import { DEFAULT_RP_IDS, MAX_RP_IDS, parseRpId } from "./settings.ts";
import { type StartActions, startButtons } from "./start-view.ts";

/** One rpId as the slip's figure: small label, the domain large behind the marker. */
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
    DEFAULT_RP_IDS.includes(rpId) ? h("p", { class: "rp-note" }, s.t.settings.vela) : null,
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
 * ways in without a request, offered in the action bar once every rpId may be used.
 */
export function settingsScreen(s: Strings, settings: ExtensionSettings, version: string | null, start: StartActions | null = null): HTMLElement {
  const root = h("article", { class: "request asking settings" }, h("section", { class: "slip" }, h("p", { class: "muted" }, s.t.loading)));
  let note: string | null = null;

  const draw = async () => {
    const { rpIds, chosen } = await settings.load();
    const permitted = await Promise.all(rpIds.map((rpId) => settings.permitted(rpId)));
    replace(root, ...body(rpIds, chosen, permitted));
  };

  const body = (rpIds: string[], chosen: boolean, permitted: boolean[]): Child[] => {
    const status = h("p", { class: "status rp-status", role: "status" }, note);
    note = null;
    const missing = rpIds.filter((_, i) => !permitted[i]);
    const confirmBox = h("div", { class: "rp-switch-box" });
    const problem = h("p", { class: "status rp-problem", role: "status" });

    // Removing an rpId: its row's button, then the line of what it means, then confirm.
    const removeButton = (rpId: string): HTMLElement | null => {
      if (rpIds.length < 2) return null;
      const button = h("button", { type: "button", class: "rp-remove" }, s.t.settings.remove);
      button.addEventListener("click", () => {
        replace(problem);
        const doRemove = h("button", { type: "button", class: "primary" }, s.text(s.t.settings.removeIt, { rpId }));
        const cancel = h("button", { type: "button" }, s.t.settings.cancel);
        doRemove.addEventListener("click", () => {
          doRemove.disabled = true;
          void settings.remove(rpId, rpIds).then((result) => {
            note = result === "removed" ? null : s.t.settings.failed;
            void draw();
          });
        });
        cancel.addEventListener("click", () => replace(confirmBox));
        replace(
          confirmBox,
          h("p", { class: "rp-switch" }, h("span", { class: "rp-arrow" }, "− "), h("code", { class: "v" }, rpId)),
          h("p", { class: "muted" }, s.text(s.t.settings.removeConfirm, { rpId })),
          h("div", { class: "buttons start" }, cancel, doRemove),
        );
        doRemove.focus();
      });
      return button;
    };

    const rows = rpIds.map((rpId, i) =>
      h(
        "li",
        { class: "rp-item" },
        h("span", { class: "mark" }, h("code", { class: "v" }, rpId)),
        permitted[i] ? h("span", { class: "rp-ok", title: s.t.settings.allowed }, " ✓") : null,
        " ",
        removeButton(rpId),
      ),
    );
    const vela = rpIds.some((rpId) => DEFAULT_RP_IDS.includes(rpId));
    const figure = h(
      "div",
      { class: "figure figure-plain" },
      h("p", { class: "eyebrow" }, s.t.settings.eyebrow),
      rpIds.length === 0
        ? h("p", { class: "figure-value" }, h("span", { class: "v" }, s.t.settings.none))
        : h("ul", { class: "figure-value rp-list" }, ...rows),
      chosen || rpIds.length === 0 ? null : h("p", { class: "muted rp-default" }, s.t.settings.isDefault),
      rpIds.length > 1 ? h("p", { class: "muted rp-first" }, s.t.settings.firstNote) : null,
      vela ? h("p", { class: "rp-note" }, s.t.settings.vela) : null,
    );

    // Adding an rpId: type a domain, see it, then add. Two clicks and Chrome's own prompt.
    const input = h("input", { type: "text", class: "rp-input", id: "rp-input", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: "example.com", "aria-label": s.t.settings.changeLabel }) as HTMLInputElement;
    const change = h("button", { type: "button" }, s.t.settings.change);
    const propose = () => {
      replace(confirmBox);
      const parsed = parseRpId(input.value);
      if ("problem" in parsed) {
        replace(problem, s.t.settings.problems[parsed.problem]);
        return;
      }
      if (rpIds.includes(parsed.rpId)) {
        replace(problem, s.text(s.t.settings.same, { rpId: parsed.rpId }));
        return;
      }
      if (rpIds.length >= MAX_RP_IDS) {
        replace(problem, s.t.settings.failed);
        return;
      }
      replace(problem);
      const to = parsed.rpId;
      const doAdd = h("button", { type: "button", class: "primary" }, s.text(s.t.settings.addTo, { to }));
      const cancel = h("button", { type: "button" }, s.t.settings.cancel);
      doAdd.addEventListener("click", () => {
        doAdd.disabled = true;
        void settings.add(to, rpIds).then((grant) => {
          note = grantText(s, grant);
          void draw();
        });
      });
      cancel.addEventListener("click", () => replace(confirmBox));
      replace(
        confirmBox,
        h("p", { class: "rp-switch" }, h("span", { class: "rp-arrow" }, "+ "), h("code", { class: "v mark" }, to)),
        h("p", { class: "muted rp-chrome" }, s.text(s.t.settings.chromeWords, { rpId: to })),
        h("div", { class: "buttons start" }, cancel, doAdd),
      );
      doAdd.focus();
    };
    change.addEventListener("click", propose);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") propose();
    });

    // Allowing the rpIds Chrome has not yet given, all at once: shown in the action bar until then.
    let bar: HTMLElement | null = null;
    if (missing.length > 0) {
      const list = missing.join(", ");
      const allow = h("button", { type: "button", class: "primary" }, s.text(s.t.settings.allow, { rpId: list }));
      allow.addEventListener("click", () => {
        void settings.grant(missing).then((grant) => {
          note = grantText(s, grant);
          void draw();
        });
      });
      bar = h("div", { class: "actionbar" }, h("div", { class: "bar-row" }, h("p", { class: "muted rp-chrome" }, s.text(s.t.settings.chromeWords, { rpId: list })), h("div", { class: "buttons main" }, allow)), status);
    } else if (rpIds.length > 0 && start !== null) {
      bar = h("div", { class: "actionbar start-bar" }, ...startButtons(s, start), status);
    }

    return [
      h(
        "section",
        { class: "slip" },
        figure,
        rpIds.length === 0 ? null : h("p", { class: missing.length === 0 ? "rp-allowed" : "rp-allowed no" }, missing.length === 0 ? `✓ ${s.t.settings.allowed}` : s.t.settings.notAllowed),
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
    void settings.grant([rpId]).then((grant) => {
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
