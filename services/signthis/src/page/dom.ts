// The page's only way to make DOM: createElement, setAttribute and text nodes.
// No innerHTML, no HTML strings, no inline style, no inline event handlers.

/// <reference lib="dom" />

export type Child = Node | string | null | undefined | false;

export type Attributes = Record<string, string | boolean | undefined>;

/** An element with attributes and children. Strings become text nodes; null, undefined and false are skipped. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (/^on/i.test(name) || name === "style") {
      // Event handlers are attached with addEventListener; styles live in the stylesheet.
      throw new Error(`attribute not allowed: ${name}`);
    }
    if (value === undefined || value === false) {
      continue;
    }
    element.setAttribute(name, value === true ? "" : value);
  }
  append(element, ...children);
  return element;
}

export function append(parent: Node, ...children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    parent.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
}

/** Replaces every child of `parent`. */
export function replace(parent: Node, ...children: Child[]): void {
  while (parent.firstChild !== null) {
    parent.removeChild(parent.firstChild);
  }
  append(parent, ...children);
}
