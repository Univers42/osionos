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
// The Settings switch for programs inside (the opt-in main keeps): it shows main's answer and only
// main's own box writes it. Drawing the row asks main nothing; the answer is read once the row is
// on screen, and "off" is answered by main before any X11 code loads.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { searchSettings } from "@/features/settings/model/sections";
import { ProgramsInsideRow, ProgramsInsideSetting } from "@/features/settings/preferences/ProgramsInsideSetting";
import { programOutside, programsInsideState, readProgramsInside, type ProgramsBridge } from "@/shared/lib/programs/programBridge";

function withPrograms(programs: Record<string, unknown> | null, run: () => void): void {
  const scope = globalThis as { osionosDesktop?: unknown };
  if (programs) scope.osionosDesktop = { programs };
  try {
    run();
  } finally {
    delete scope.osionosDesktop;
  }
}

const row = (state: Parameters<typeof ProgramsInsideRow>[0]["state"]) =>
  renderToStaticMarkup(React.createElement(ProgramsInsideRow, { state, onChoose: () => undefined }));

test("a desktop that can ask shows a named switch; drawing it asks main nothing", () => {
  const calls: string[] = [];
  const programs = { available: async () => { calls.push("available"); return { available: false, reason: "off" }; }, chooseOptIn: async () => { calls.push("chooseOptIn"); return { ok: true, on: true }; } };
  withPrograms(programs, () => {
    const html = renderToStaticMarkup(React.createElement(ProgramsInsideSetting));
    assert.match(html, /Open programs inside ASAP \(beta\)/u);
    assert.match(html, /<button[^>]*role="switch"[^>]*aria-checked="false"[^>]*aria-label="Open programs inside ASAP \(beta\)"/u);
  });
  assert.deepEqual(calls, []);
});

// D3: an unadmitted release answered "off", so the switch showed and a press did nothing visible.
test("a release that does not offer programs inside shows one line why and no switch (D3)", () => {
  const state = programsInsideState({ available: false, reason: "not_admitted" });
  assert.deepEqual(state, { kind: "cannot", why: "This release of ASAP does not offer programs inside a tab yet." });
  assert.equal(programOutside("Slack", "not_admitted"), "Slack opened in its own window: this release of ASAP does not offer programs inside a tab yet.");
});

test("main's answer decides the switch: on, off, on but outside for now, or no switch where it never can", () => {
  assert.deepEqual(programsInsideState({ available: true, reason: "" }), { kind: "on", why: null });
  assert.deepEqual(programsInsideState({ available: false, reason: "off" }), { kind: "off" });
  for (const reason of ["not_linux", "wayland", "not_x11_session", "refused"]) {
    const state = programsInsideState({ available: false, reason });
    assert.equal(state.kind, "cannot", reason);
    assert.ok(state.kind === "cannot" && /^[A-Z].+\.$/u.test(state.why), `${reason}: a sentence`);
  }
  // Main answers these only once the owner turned it on (desktop-program-views.js loadedFor).
  for (const reason of ["no_display", "x11_failed", "no_window", "no_wm", "wm_not_measured", "focus_policy_not_measured", "later_reason"]) {
    const state = programsInsideState({ available: false, reason });
    assert.equal(state.kind, "on", reason);
    assert.ok(state.kind === "on" && typeof state.why === "string" && state.why.length > 0, reason);
  }
  assert.deepEqual(programsInsideState({ available: false, reason: "" }), { kind: "unknown" });
});

test("the row: a checked switch when on, the reason when on but outside, no switch where it never can", () => {
  assert.match(row({ kind: "on", why: null }), /role="switch"[^>]*aria-checked="true"/u);
  assert.match(row({ kind: "off" }), /role="switch"[^>]*aria-checked="false"/u);
  const outside = row({ kind: "on", why: "ASAP found no window manager to work with." });
  assert.match(outside, /aria-checked="true"/u);
  assert.match(outside, /On, but programs open in their own window for now: ASAP found no window manager to work with\./u);
  const mac = row({ kind: "cannot", why: "This computer does not offer programs inside a tab, or they are off in Settings." });
  assert.doesNotMatch(mac, /role="switch"/u);
  assert.match(mac, /This computer does not offer programs inside a tab, or they are off in Settings\./u);
});

test("reading the switch asks main once while it is on, and again while it is off", async () => {
  let asks = 0;
  let reply = { available: false, reason: "off" };
  const bridge = { available: async () => { asks += 1; return reply; }, chooseOptIn: async () => ({ ok: true, on: true }) } as unknown as ProgramsBridge;
  assert.deepEqual(await readProgramsInside(bridge), { kind: "off" });
  assert.deepEqual(await readProgramsInside(bridge), { kind: "off" });
  assert.equal(asks, 2, "off is asked again: the owner may turn it on in main's box");
  reply = { available: true, reason: "" };
  assert.deepEqual(await readProgramsInside(bridge), { kind: "on", why: null });
  assert.deepEqual(await readProgramsInside(bridge), { kind: "on", why: null });
  assert.equal(asks, 3, "a yes is kept");
  const old = { available: async () => { asks += 1; return reply; } } as unknown as ProgramsBridge;
  assert.deepEqual(await readProgramsInside(old), { kind: "unknown" });
  assert.equal(asks, 3, "a desktop without the switch is not asked");
});

test("no desktop, or one that cannot ask, shows no row", () => {
  withPrograms(null, () => assert.equal(renderToStaticMarkup(React.createElement(ProgramsInsideSetting)), ""));
  withPrograms({ available: async () => ({ available: false, reason: "off" }) }, () => assert.equal(renderToStaticMarkup(React.createElement(ProgramsInsideSetting)), ""));
});

test("searching settings for programs finds the Desktop app section", () => {
  assert.ok(searchSettings("programs").some((hit) => hit.section.id === "editing" && hit.anchor.id === "desktop-app"));
});
