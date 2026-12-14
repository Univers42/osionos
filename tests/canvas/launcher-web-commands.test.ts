/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-web-commands.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's web tab commands (ADR 0109).

import assert from "node:assert/strict";
import { test } from "node:test";

import { webTabCommands } from "../../src/widgets/top-bar/model/launcher/webTabCommands.ts";

function recorded() {
  const calls: string[] = [];
  const commands = webTabCommands({ open: () => calls.push("open"), openBeside: () => calls.push("beside") });
  return { calls, commands, byLabel: (label: string) => commands.find((command) => command.label === label) };
}

test("Open web tab opens an empty web tab in the focused pane", () => {
  const { calls, byLabel } = recorded();
  byLabel("Open web tab")?.run();
  assert.deepEqual(calls, ["open"]);
});

test("Open web tab beside this page opens it in a new pane", () => {
  const { calls, byLabel } = recorded();
  byLabel("Open web tab beside this page")?.run();
  assert.deepEqual(calls, ["beside"]);
});

test("the command ids are unique", () => {
  const ids = recorded().commands.map((command) => command.id);
  assert.equal(new Set(ids).size, ids.length);
});
