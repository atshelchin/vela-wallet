// A page as plain data: the build writes it as HTML text, the browser makes it with createElement.
//
// One description, two outputs, so the homepage reads the same with and without JavaScript, and
// the browser never parses an HTML string: toDom uses createElement, setAttribute and text nodes
// only, with the same rule as src/page/dom.ts (no event-handler attributes, no inline style).

/// <reference lib="dom" />

export type VNode = string | VElement;

export interface VElement {
  tag: string;
  attrs: Record<string, string>;
  children: VNode[];
}

export type VChild = VNode | VNode[] | null | undefined | false;

const TAG = /^[a-z][a-z0-9]*$/;
const ATTRIBUTE = /^[a-z][a-z0-9-]*$/;
/** SVG's one camel-case attribute the site draws with. */
const SVG_ATTRIBUTES = new Set(["viewBox"]);
const SVG = "http://www.w3.org/2000/svg";

/** An element. Attributes with the value `undefined` or `false` are left out; `true` is an empty value. */
export function el(tag: string, attrs: Record<string, string | boolean | undefined> = {}, ...children: VChild[]): VElement {
  if (!TAG.test(tag)) {
    throw new Error(`bad tag: ${tag}`);
  }
  const clean: Record<string, string> = {};
  for (const [name, value] of Object.entries(attrs)) {
    if (!(ATTRIBUTE.test(name) || SVG_ATTRIBUTES.has(name)) || /^on/i.test(name) || name === "style") {
      throw new Error(`attribute not allowed: ${name}`);
    }
    if (value !== undefined && value !== false) {
      clean[name] = value === true ? "" : value;
    }
  }
  const flat: VNode[] = [];
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) flat.push(...child);
    else flat.push(child);
  }
  return { tag, attrs: clean, children: flat };
}

const VOID = new Set(["meta", "link", "img", "br", "hr", "input"]);
/** SVG shapes the site draws, written self-closed: they have no content. */
const SVG_EMPTY = new Set(["path", "circle", "rect", "line"]);

function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttribute(text: string): string {
  return escapeText(text).replace(/"/g, "&quot;");
}

/** HTML text. Elements whose content is whitespace-sensitive (pre) are written as they are; others too: no indentation is added. */
export function toHtml(node: VNode): string {
  if (typeof node === "string") {
    return escapeText(node);
  }
  const attrs = Object.entries(node.attrs)
    .map(([name, value]) => (value === "" ? ` ${name}` : ` ${name}="${escapeAttribute(value)}"`))
    .join("");
  if (VOID.has(node.tag)) {
    return `<${node.tag}${attrs}>`;
  }
  if (SVG_EMPTY.has(node.tag) && node.children.length === 0) {
    return `<${node.tag}${attrs}/>`;
  }
  return `<${node.tag}${attrs}>${node.children.map(toHtml).join("")}</${node.tag}>`;
}

/** DOM nodes, made with createElement (createElementNS inside <svg>) and text nodes only. */
export function toDom(node: VNode, inSvg = false): Node {
  if (typeof node === "string") {
    return document.createTextNode(node);
  }
  const svg = inSvg || node.tag === "svg";
  const element = svg ? document.createElementNS(SVG, node.tag) : document.createElement(node.tag);
  for (const [name, value] of Object.entries(node.attrs)) {
    element.setAttribute(name, value);
  }
  for (const child of node.children) {
    element.appendChild(toDom(child, svg));
  }
  return element;
}

/** The text of a node, as a reader sees it. */
export function textOf(node: VNode): string {
  return typeof node === "string" ? node : node.children.map(textOf).join("");
}
