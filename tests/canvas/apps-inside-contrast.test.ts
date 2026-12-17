/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   apps-inside-contrast.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// The words that say where an app opened and why reach AA text contrast in every shipped theme, on
// the ground each one sits on: the program notice and the inside-app line on the page, the "Opens
// as…" hint on the menu panel and on its hovered or focused row (MenuItem fills --osio-bg-hover,
// not the 10% mix the slash menu uses). The colour is read from the rendered element, so a switch
// to a fainter token fails here.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { resolvedTokens } from "../../scripts/tokens/aliases.mjs";
import { MODES, PALETTES } from "../../scripts/tokens/palettes.mjs";
import { contrastRatio } from "../../scripts/tokens/oklch.mjs";
import { useProgramNotice } from "@/shared/lib/programs/programBridge";
import { ProgramNotice } from "@/widgets/apps-desktop/ui/ProgramNotice";
import { SystemAppMenuRows } from "@/widgets/apps-desktop/ui/SystemAppMenu";
import { ProgramPaneView } from "@/widgets/program-pane/ui/ProgramPane";
import { InsideAppNotice } from "@/widgets/browser-pane/ui/BrowserStatus";
import type { SystemApp } from "@/features/marketplace/model/systemApps";
import type { WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";

const AA_TEXT = 4.5;
const APP: SystemApp = { id: "/usr/bin/figma", name: "Figma", kind: "program", source: "system", hidden: false, missing: false, removable: false, opensAs: { kind: "web", origin: "https://www.figma.com", appId: "program-0123456789ab" } };

// The text colour an element's own class sets (no hover:/focus: prefix).
function textToken(html: string, element: RegExp): string {
  const classes = element.exec(html)?.[1] ?? "";
  const token = /(?:^| )text-\[var\((--osio-fg-[a-z]+)\)\]/u.exec(classes)?.[1];
  assert.ok(token, `no text colour on ${element}`);
  return token;
}

const PROGRAM_TAB: WorkspaceTab = { tabId: "program:t1", pageId: "program:t1", workspaceId: "", kind: "program", title: "Kate", appId: "d1" };
Object.assign(useProgramNotice.getInitialState(), { notice: { reason: "off", text: "Figma opened in its own window.", offer: true } });
const WORDS = [
  { what: "program notice", token: textToken(renderToStaticMarkup(React.createElement(ProgramNotice)), /role="status" class="([^"]*)"/u), grounds: ["--osio-bg-page"] },
  { what: "opens-as hint", token: textToken(renderToStaticMarkup(React.createElement(SystemAppMenuRows, { app: APP, bytes: 1024, onClose: () => undefined })), /<span class="(block truncate text-xs[^"]*)"/u), grounds: ["--osio-bg-elevated", "--osio-bg-hover"] },
  // S10: the tab's why-and-what-to-do line (a macOS reason) and its hidden line.
  { what: "program tab line", token: textToken(renderToStaticMarkup(React.createElement(ProgramPaneView, { tab: PROGRAM_TAB, phase: { phase: "failed", reason: "not_trusted" } })), /^<div role="status" class="([^"]*)"/u), grounds: ["--osio-bg-page"] },
  { what: "program hidden line", token: textToken(renderToStaticMarkup(React.createElement(ProgramPaneView, { tab: PROGRAM_TAB, phase: { phase: "hidden" } })), /<div role="status" class="([^"]*)"/u), grounds: ["--osio-bg-page"] },
  { what: "inside-app line", token: textToken(renderToStaticMarkup(React.createElement(InsideAppNotice)), /^<p [^>]*class="([^"]*)"/u), grounds: ["--osio-bg-page"] },
];

for (const palette of PALETTES) {
  for (const mode of MODES) {
    test(`palette "${palette.id}" ${mode}: the apps-inside words reach 4.5:1 on their ground`, () => {
      const tokens = resolvedTokens(palette, mode);
      for (const { what, token, grounds } of WORDS) {
        for (const ground of grounds) {
          const ratio = contrastRatio(tokens[token], tokens[ground]);
          assert.ok(ratio >= AA_TEXT, `${what}: ${token} on ${ground} is ${ratio.toFixed(2)}:1`);
        }
      }
    });
  }
}
