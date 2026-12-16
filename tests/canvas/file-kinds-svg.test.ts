/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-kinds-svg.test.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { sanitiseSvg } from "../../src/shared/file-kinds/svgSanitiser.ts";
import { validateIcons } from "../../src/shared/file-kinds/userPacks/importPack.ts";

// Node has no DOMParser. These doubles represent the parsed nodes of the single-tag
// cases below. The Orbit import e2e covers XML parsing and serialization in Chromium.
class TestElement {
  attributes: { name: string; value: string }[] = [];
  children: TestElement[] = [];
  tagName: string;
  constructor(tag: string) { this.tagName = tag; }
  setAttribute(name: string, value: string) { this.attributes.push({ name, value }); }
  hasAttribute(key: string) { return this.attributes.some(({ name }) => name === key); }
  appendChild(child: TestElement) { this.children.push(child); }
}

class Parser {
  parseFromString(source: string, mime: string) {
    assert.equal(mime, "image/svg+xml");
    const documentElement = new TestElement("svg");
    if (source.includes("viewBox")) documentElement.setAttribute("viewBox", "0 0 16 16");
    for (const [, tag, attrs] of source.matchAll(/<([\w-]+)([^>]*)>/g)) {
      const node = new TestElement(tag);
      for (const [, name, value] of attrs.matchAll(/([\w:-]+)="([^"]*)"/g)) node.setAttribute(name, value);
      documentElement.appendChild(node);
    }
    return { documentElement, querySelector: () => null, createElementNS: (_ns: string, tag: string) => new TestElement(tag) };
  }
}

class Serializer {
  serializeToString(node: TestElement) { return JSON.stringify(node); }
}

const attacks = [
  "<script/>", "<foreignObject/>", "<animate/>", "<animateTransform/>", "<set/>", "<image/>",
  "<style>@import 'bad'</style>", "<iframe/>", "<audio/>", "<video/>",
  '<g onload="bad"/>', '<svg onclick="bad"/>', '<path style="bad"/>', '<use href="javascript:bad"/>',
  '<use href="data:bad"/>', '<use xlink:href="bad.svg#x"/>', '<use href="https://bad"/>',
  '<rect width="999999999"/>', '<path fill="url(//bad)"/>', '<path stroke="url(data:bad)"/>',
  '<g mask="url(bad)"/>', '<g clip-path="url(bad)"/>', '<path fill="u\\72l(bad)"/>',
  '<animate href="#bad"/>', '<![CDATA[<script>bad</script>]]>', '<?xml-stylesheet href="bad"?>',
];

test("FI-11 drops unsafe elements and attributes and preserves local paint and use", () => {
  const globals = { DOMParser: Parser, XMLSerializer: Serializer };
  const saved = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, globals);
  try {
    const wrap = (body: string) => '<svg viewBox="0 0 16 16">' + body + "</svg>";
    for (const attack of attacks) {
      const clean = sanitiseSvg(wrap(attack));
      assert.doesNotMatch(clean, /bad|999999|script|foreignObject|animate|style|image|iframe|audio|video|"set"/i, attack);
    }
    assert.match(sanitiseSvg(wrap('<path fill="url(#ink)"/><use href="#star"/>')), /#ink.*#star/);
    assert.throws(() => sanitiseSvg("<svg/>"), /viewBox/);
    // A use that points at a subtree holding a use multiplies the drawing at each level.
    assert.throws(() => sanitiseSvg(wrap('<use id="a" href="#b"/><use id="b" href="#a"/>')), /nests use/);
    assert.throws(() => sanitiseSvg(wrap('<use href="#x"/>'.repeat(65))), /more than 64/);
    assert.throws(() => sanitiseSvg('<!DOCTYPE svg [<!ENTITY x "&x;&x;">]><svg/>'), /DOCTYPE/);
    assert.throws(() => sanitiseSvg("<!ENTITY bomb>"), /ENTITY/);
    const icons = new Map([["bad.svg", "data:image/svg+xml;base64," + btoa(wrap("<script/>"))]]);
    assert.throws(() => validateIcons({ id: "", manifest: "", icons }), /Unsafe/);
  } finally {
    for (const key of Object.keys(globals)) {
      if (saved[key]) Object.defineProperty(globalThis, key, saved[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
