/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   name-openings.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { nameOpenings, openingAddress, type OpeningPage } from "../../src/shared/lib/desktop-open/nameOpenings.ts";

type Listener = (event: Event) => void;

/** A page with one window opener and the document's listeners, and the desktop's ear. */
function pageWith(willOpen?: (url: string) => boolean) {
  const order: string[] = [];
  const listeners = new Map<string, Listener>();
  const page: OpeningPage = {
    open: (url) => { order.push(`open ${String(url)}`); return null; },
    location: { href: "app://osionos/workspace/page" },
    document: {
      addEventListener: (type: string, listener: unknown) => { listeners.set(type, listener as Listener); },
      removeEventListener: (type: string) => { listeners.delete(type); },
    } as OpeningPage["document"],
  };
  const scope = willOpen ? { osionosDesktop: { willOpen: (url: string) => { order.push(`named ${url}`); return willOpen(url); } } } : {};
  const click = (type: string, href: unknown) => listeners.get(type)?.({ target: { closest: () => (href === null ? null : { href }) } } as unknown as Event);
  return { page, scope, order, listeners, click };
}

test("an address is named as the desktop will receive it, and only an http or https one", () => {
  const base = "app://osionos/workspace/page";
  assert.equal(openingAddress("http://192.168.1.20", base), "http://192.168.1.20/");
  assert.equal(openingAddress(new URL("https://example.com/a b"), base), "https://example.com/a%20b");
  assert.equal(openingAddress("http://127.0.0.1:4100/?node=laptop", base), "http://127.0.0.1:4100/?node=laptop");
  for (const other of ["/settings", "app://osionos/x", "mailto:a@example.com", "javascript:alert(1)", "", undefined, null, 7, "http://"]) {
    assert.equal(openingAddress(other, base), null, String(other));
  }
});

test("a window the page opens is named first, then opened with what it was given", () => {
  const { page, scope, order } = pageWith(() => true);
  const original = page.open;
  const undo = nameOpenings(page, scope);
  page.open("http://127.0.0.1:4100/?node=laptop", "machine", "noopener");
  page.open("/settings");
  page.open();
  assert.deepEqual(order, ["named http://127.0.0.1:4100/?node=laptop", "open http://127.0.0.1:4100/?node=laptop", "open /settings", "open undefined"]);
  undo();
  assert.equal(page.open, original);
});

test("an outside link the owner clicks is named, by any button; a click on nothing, or on a link inside the app, is not", () => {
  const { page, scope, order, click, listeners } = pageWith(() => true);
  const undo = nameOpenings(page, scope);
  click("click", "http://192.168.1.20/");
  click("auxclick", "https://example.com/docs");
  click("click", "app://osionos/workspace/other");
  click("click", null);
  assert.deepEqual(order, ["named http://192.168.1.20/", "named https://example.com/docs"]);
  undo();
  assert.equal(listeners.size, 0);
});

test("a desktop that refuses or throws never stops the page from opening", () => {
  const { page, scope, order } = pageWith(() => { throw new Error("channel closed"); });
  nameOpenings(page, scope);
  page.open("https://example.com/");
  assert.deepEqual(order, ["named https://example.com/", "open https://example.com/"]);
});

test("in a browser, and on a desktop that asks for no word, the page is left as it was", () => {
  const { page, scope, listeners } = pageWith();
  const original = page.open;
  nameOpenings(page, scope)();
  assert.equal(page.open, original);
  assert.equal(listeners.size, 0);
});
