/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   program-notice.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// The one line the Apps desktop shows after a program opened in its own window: why, in words, and
// where the owner has not turned programs inside on, the offer to. Both controls are buttons with
// names (keyboard and screen reader); a no or a dismissal quiets that reason for the run.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { acceptProgramsOffer, dismissProgramNotice, programFailure, programOutside, showProgramNotice, useProgramNotice, type ProgramNotice, type ProgramsBridge } from "@/shared/lib/programs/programBridge";
import { ProgramNotice as ProgramNoticeLine } from "@/widgets/apps-desktop/ui/ProgramNotice";

const OFFER = { reason: "off", text: "Kate opened in its own window.", offer: true };

// Server rendering reads zustand's initial state, not what setState wrote (modeMenu.test.ts).
function render(notice: ProgramNotice | null): string {
  Object.assign(useProgramNotice.getInitialState(), { notice });
  return renderToStaticMarkup(React.createElement(ProgramNoticeLine));
}

function bridge(answer: () => Promise<{ ok: boolean; on?: boolean }>): ProgramsBridge {
  return {
    available: async () => ({ available: false, reason: "off" }),
    open: async () => ({ ok: true }),
    place: () => undefined,
    close: async () => undefined,
    onState: () => () => undefined,
    chooseOptIn: answer,
  };
}

test("the line says why, offers programs inside by a named button, and is dismissed by a named one", () => {
  const html = render(OFFER);
  assert.match(html, /role="status"/);
  assert.doesNotMatch(html, /aria-live/, "an explicit aria-live would read as a floating layer and hide a program pane");
  assert.match(html, /Kate opened in its own window\./);
  assert.match(html, /<button[^>]*type="button"[^>]*>Open programs inside ASAP \(beta\)<\/button>/);
  assert.match(html, /<button[^>]*aria-label="Dismiss this note"/);

  const plain = render({ reason: "wayland", text: "Kate opened in its own window: ASAP cannot hold another program's window on a Wayland session.", offer: false });
  assert.doesNotMatch(plain, /Open programs inside/, "no offer where turning it on would not help");
  assert.match(plain, /Wayland session/);

  assert.equal(render(null), "");
});

test("the offer's answer: yes says when it takes effect, no quiets it, a closed box changes nothing", async () => {
  useProgramNotice.setState({ notice: OFFER });
  await acceptProgramsOffer(bridge(async () => ({ ok: false })));
  assert.deepEqual(useProgramNotice.getState().notice, OFFER, "a closed box leaves the line");

  await acceptProgramsOffer(bridge(async () => ({ ok: true, on: true })));
  const yes = useProgramNotice.getState().notice;
  assert.equal(yes?.offer, false);
  assert.match(yes?.text ?? "", /^From your next click, a program opens inside ASAP/);

  useProgramNotice.setState({ notice: OFFER });
  await acceptProgramsOffer(bridge(async () => ({ ok: true, on: false })));
  assert.equal(useProgramNotice.getState().notice, null);
  showProgramNotice(OFFER);
  assert.equal(useProgramNotice.getState().notice, null, "a no quiets the offer for the run");
});

test("a dismissed reason stays quiet; another reason still shows", () => {
  const mac = { reason: "not_linux", text: "Kate opened in its own window: this computer does not offer programs inside a tab, or they are off in Settings.", offer: false };
  showProgramNotice(mac);
  dismissProgramNotice();
  showProgramNotice(mac);
  assert.equal(useProgramNotice.getState().notice, null);
  const wm = { reason: "wm_not_measured", text: "Kate opened in its own window.", offer: false };
  showProgramNotice(wm);
  assert.deepEqual(useProgramNotice.getState().notice, wm);
});

// S10: each macOS reason says what happened and what the owner can do about it.
const MAC_FAILURES: ReadonlyArray<[string, RegExp]> = [
  ["fullscreen", /full screen\. Leave full screen/u],
  ["stage_manager", /Stage Manager is on\. Turn Stage Manager off/u],
  ["two_displays", /across two displays\. Move it onto one display/u],
  ["another_space", /another desktop \(Space\)\. Open it again from Apps/u],
  ["not_trusted", /Turn on osionos \(the name macOS lists\) in System Settings → Privacy & Security → Accessibility/u],
  ["helper_off", /turned itself off\. Restart ASAP/u],
  ["opened_outside", /left it on the desktop\. Close it, then open it again from Apps/u],
  ["launch_failed", /did not start\. Open it again from Apps/u],
];

test("S10: every macOS reason in the tab says what happened and what to do", () => {
  const general = programFailure("Kate", "a_reason_this_page_does_not_know");
  for (const [reason, says] of MAC_FAILURES) {
    const line = programFailure("Kate", reason);
    assert.notEqual(line, general, reason);
    assert.match(line, /^Kate /u, reason);
    assert.match(line, says, reason);
  }
});

test("S10: a Mac that cannot dock now says why and what to do; none says Linux only", () => {
  assert.match(programOutside("Kate", "not_trusted"), /^Kate opened in its own window: macOS does not let ASAP move .*Turn on osionos \(the name macOS lists\) in System Settings → Privacy & Security → Accessibility\./u);
  assert.match(programOutside("Kate", "helper_off"), /^Kate opened in its own window: .*turned itself off\. Restart ASAP/u);
  assert.doesNotMatch(programOutside("Kate", "not_linux"), /Linux/u);
});

test("LP12/LP13: a launch that ended, or one handed to another program, says so and never says crashed", () => {
  const general = programFailure("Kate", "a_reason_this_page_does_not_know");
  assert.match(programFailure("Kate", "ended_without_window"), /^Kate stopped before it showed a window\. Open it again from Apps/u);
  assert.match(programFailure("Kate", "handoff"), /^Kate opened in its own window: it starts through another program/u);
  for (const reason of ["ended_without_window", "handoff"]) {
    assert.notEqual(programFailure("Kate", reason), general, reason);
    assert.doesNotMatch(programFailure("Kate", reason), /crash/iu, reason);
  }
});

test("main's not-allowed answer and a missing window each say why, not the general line", () => {
  const general = programOutside("Kate", "a_reason_this_page_does_not_know");
  for (const reason of ["refused", "no_window"]) {
    const line = programOutside("Kate", reason);
    assert.match(line, /^Kate opened in its own window: /u, reason);
    assert.notEqual(line, general, reason);
  }
});
