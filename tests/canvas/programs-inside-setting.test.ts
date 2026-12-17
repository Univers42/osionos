/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   programs-inside-setting.test.ts                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// The Settings way to turn programs inside on or off (the opt-in main keeps): main's own box asks
// and writes the answer. The row costs nothing until pressed: no availability is asked, since that
// opens an X11 connection in main.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { searchSettings } from "@/features/settings/model/sections";
import { ProgramsInsideSetting } from "@/features/settings/preferences/ProgramsInsideSetting";

function withPrograms(programs: Record<string, unknown> | null, run: () => void): void {
  const scope = globalThis as { osionosDesktop?: unknown };
  if (programs) scope.osionosDesktop = { programs };
  try {
    run();
  } finally {
    delete scope.osionosDesktop;
  }
}

test("a desktop that can ask shows a named button; drawing it asks main nothing", () => {
  const calls: string[] = [];
  const programs = { available: async () => { calls.push("available"); return { available: false, reason: "off" }; }, chooseOptIn: async () => { calls.push("chooseOptIn"); return { ok: true, on: true }; } };
  withPrograms(programs, () => {
    const html = renderToStaticMarkup(React.createElement(ProgramsInsideSetting));
    assert.match(html, /Open programs inside osionos \(beta\)/u);
    assert.match(html, /<button[^>]*type="button"[^>]*aria-label="Choose whether programs open inside osionos"[^>]*>Choose…<\/button>/u);
  });
  assert.deepEqual(calls, []);
});

test("no desktop, or one that cannot ask, shows no row", () => {
  withPrograms(null, () => assert.equal(renderToStaticMarkup(React.createElement(ProgramsInsideSetting)), ""));
  withPrograms({ available: async () => ({ available: false, reason: "off" }) }, () => assert.equal(renderToStaticMarkup(React.createElement(ProgramsInsideSetting)), ""));
});

test("searching settings for programs finds the Desktop app section", () => {
  assert.ok(searchSettings("programs").some((hit) => hit.section.id === "editing" && hit.anchor.id === "desktop-app"));
});
