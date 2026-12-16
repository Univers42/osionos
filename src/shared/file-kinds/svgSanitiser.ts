/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   svgSanitiser.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

const SVG = "http://www.w3.org/2000/svg";
const elements = new Set("svg g path rect circle ellipse line polyline polygon defs linearGradient radialGradient stop clipPath mask symbol title desc use".split(" "));
const attributes = new Set(("x y x1 y1 x2 y2 cx cy r rx ry fx fy fr d points opacity fill-opacity fill-rule " +
  "stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit stroke-opacity " +
  "transform gradientTransform gradientUnits spreadMethod offset stop-opacity clip-rule clipPathUnits maskUnits " +
  "maskContentUnits preserveAspectRatio vector-effect").split(" "));

function safeAttribute(name: string, value: string): boolean {
  if (name === "id") return /^[\w.-]+$/.test(value);
  if (name === "href" || name === "xlink:href") return /^#[\w.-]+$/.test(value);
  if (name === "viewBox") {
    const box = value.trim().split(/[\s,]+/).map(Number);
    // Caveat: reject extreme coordinate spaces, even for legitimate large drawings.
    return box.length === 4 && box.every((n) => Math.abs(n) <= 1_000_000) && box[2] > 0 && box[3] > 0;
  }
  if (["width", "height"].includes(name)) {
    // Caveat: large artboards lose explicit sizing to prevent oversized raster allocations.
    return /^\d+(\.\d+)?%?$/.test(value) && parseFloat(value) <= 4096;
  }
  if (["fill", "stroke", "clip-path", "mask", "stop-color"].includes(name)) {
    return /^(?:url\(#[\w.-]+\)|#[\da-f]+|[a-z]+|(?:rgb|hsl)a?\([\d.,% +/-]+\))$/i.test(value);
  }
  return attributes.has(name) && /^[\w.,% +()-]+$/.test(value) && !/url/i.test(value);
}

function copyElement(source: Element, doc: Document, depth: number): Element | null {
  // Caveat: deeply nested artwork is rejected to bound recursion on hostile XML.
  if (depth > 64) throw new Error("SVG nesting exceeds 64 levels");
  if (!elements.has(source.tagName) || (source.namespaceURI && source.namespaceURI !== SVG)) return null;
  const target = doc.createElementNS(SVG, source.tagName);
  for (const { name, value } of Array.from(source.attributes)) {
    if (source.tagName === "svg" && (name === "width" || name === "height")) continue;
    if (safeAttribute(name, value)) target.setAttribute(name === "xlink:href" ? "href" : name, value);
  }
  for (const child of Array.from(source.children)) {
    const clean = copyElement(child, doc, depth + 1);
    if (clean) target.appendChild(clean);
  }
  return target;
}

// A `use` that points at a subtree holding more `use` multiplies the drawing at every level: ten
// levels of ten are 10^10 shapes from a file well under the 64 KiB cap, which stalls the renderer
// that rasterises the <img>. An icon has no need for it, so a `use` may only point at plain shapes.
// Caveat: MAX_USES refuses a legitimate icon that instances one shape more than 64 times.
const MAX_USES = 64;
const attributeOf = (node: Element, name: string): string | undefined =>
  Array.from(node.attributes).find((attribute) => attribute.name === name)?.value;
function walk(node: Element, visit: (node: Element) => void): void {
  visit(node);
  for (const child of Array.from(node.children)) walk(child, visit);
}
function refuseUseBomb(root: Element): void {
  const uses: Element[] = [];
  const byId = new Map<string, Element>();
  walk(root, (node) => {
    if (node.tagName === "use") uses.push(node);
    const id = attributeOf(node, "id");
    if (id) byId.set(id, node);
  });
  if (uses.length > MAX_USES) throw new Error("SVG holds more than 64 use elements");
  for (const use of uses) {
    const target = byId.get((attributeOf(use, "href") ?? "").slice(1));
    let nested = false;
    if (target) walk(target, (node) => { nested ||= node.tagName === "use"; });
    if (nested) throw new Error("SVG nests use inside use");
  }
}

export function sanitiseSvg(source: string): string {
  if (/<!\s*(?:DOCTYPE|ENTITY)/i.test(source)) throw new Error("DOCTYPE and ENTITY are forbidden");
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  if (doc.doctype || doc.documentElement.tagName !== "svg" || doc.querySelector("parsererror")) {
    throw new Error("Invalid SVG");
  }
  const clean = copyElement(doc.documentElement, doc, 0);
  if (!clean?.hasAttribute("viewBox")) throw new Error("SVG requires a valid viewBox");
  refuseUseBomb(clean);
  return new XMLSerializer().serializeToString(clean);
}
