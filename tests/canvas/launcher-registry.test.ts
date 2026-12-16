/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-registry.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// L6 (ruling LC21, LC23): the command registry. The menus are a stub (the assembled menus pull
// the api client, which reads `import.meta.env` at load); the before-ids literal below was
// captured from the pre-registry buildCommands pipeline on these same stubs.

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

import type { PaletteCommand } from "@/widgets/top-bar/model/commands";
import type { CommandSource } from "@/widgets/top-bar/model/launcher/registry";

const MENUS_STUB = `
export function buildMenus() {
  return [
    { id: "file", label: "File", items: [
      { id: "file.new-page", label: "New page", run: () => undefined },
      { id: "file.capture", label: "Quick capture", run: () => undefined },
      { id: "file.preferences", label: "Preferences", children: [
        { id: "file.settings", label: "Settings", run: () => undefined },
      ] },
    ] },
    { id: "help", label: "Help", items: [
      { id: "help.settings", label: "Settings", run: () => undefined },
      { id: "settings.profile", label: "Profile from the menu", run: () => undefined },
    ] },
  ];
}
`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context);
    if (resolved.url.endsWith("/src/widgets/top-bar/model/menus.ts")) {
      return { url: `data:text/javascript,${encodeURIComponent(MENUS_STUB)}`, shortCircuit: true };
    }
    return resolved;
  },
});

const { menuCommands } = await import("@/widgets/top-bar/model/commands");
const { collectCommands, createCommandRegistry, loadLazySources } = await import("@/widgets/top-bar/model/launcher/registry");
const { commandSources } = await import("@/widgets/top-bar/model/launcher/sources");
const { withViewCommands } = await import("@/widgets/top-bar/model/launcher/views");

const ctx = { openSettings: (): void => undefined };
const command = (id: string, label: string, extra: Partial<PaletteCommand> = {}): PaletteCommand => ({
  id, label, group: "Test", run: () => undefined, ...extra,
});
const ids = (commands: readonly PaletteCommand[]): string[] => commands.map((entry) => entry.id);

function captureWarnings(): { warnings: string[]; restore: () => void } {
  const warnings: string[] = [];
  const original = console.warn;
  console.warn = (message: string) => { warnings.push(message); };
  return { warnings, restore: () => { console.warn = original; } };
}

test("LC23: the registry yields the exact command ids the old pipeline did", async () => {
  const sources: CommandSource[] = [
    { id: "menus", load: menuCommands },
    { id: "settings", lazy: true, load: async () => [command("settings.profile", "Profile"), command("settings.theme", "Settings")] },
    { id: "page", lazy: true, load: async () => [command("page.blank", "Blank page"), command("settings.theme", "Theme again")] },
  ];
  const loaded = await loadLazySources(sources);
  assert.deepEqual(ids(withViewCommands(collectCommands(sources, ctx, loaded))), [
    "file.new-page", "file.capture", "file.settings", "settings.profile", "settings.theme", "page.blank", "launcher.create-page",
  ]);
});

test("the launcher registers the menus, then settings, page, Ask, New database, quicklinks, web, AI Commands, Apps and Run", () => {
  assert.deepEqual(commandSources().map((source) => source.id), ["menus", "settings", "page", "ask", "database", "quicklinks", "web", "ai-commands", "apps", "automations"]);
});

test("H5: a source that yields to labels drops a row an earlier source already shows by name", async () => {
  const sources: CommandSource[] = [
    { id: "menus", load: () => [command("edit.undo", "Undo")] },
    { id: "run", lazy: true, yieldsToLabels: true, load: async () => [command("run.undo", "Undo"), command("run.indent", "Indent")] },
  ];
  assert.deepEqual(ids(collectCommands(sources, ctx, await loadLazySources(sources))), ["edit.undo", "run.indent"]);
});

test("a lazy source not loaded yet contributes nothing", () => {
  const sources: CommandSource[] = [{ id: "late", lazy: true, load: async () => [command("late.one", "Late")] }];
  assert.deepEqual(collectCommands(sources, ctx, {}), []);
});

test("a repeated source id keeps the first registration, with one warning", () => {
  const capture = captureWarnings();
  try {
    const registry = createCommandRegistry();
    registry.register({ id: "dup", load: () => [command("first", "First")] });
    registry.register({ id: "dup", load: () => [command("second", "Second")] });
    assert.deepEqual(ids(collectCommands(registry.sources(), ctx, {})), ["first"]);
    assert.equal(capture.warnings.length, 1);
  } finally {
    capture.restore();
  }
});

test("a rejected or throwing source is isolated and warned about", async () => {
  const capture = captureWarnings();
  try {
    const sources: CommandSource[] = [
      { id: "eager-bad", load: () => { throw new Error("boom"); } },
      { id: "lazy-bad", lazy: true, load: () => Promise.reject(new Error("boom")) },
      { id: "lazy-sync-bad", lazy: true, load: () => { throw new Error("boom"); } },
      { id: "good", lazy: true, load: async () => [command("good.one", "Good")] },
    ];
    const loaded = await loadLazySources(sources);
    assert.deepEqual(ids(collectCommands(sources, ctx, loaded)), ["good.one"]);
    assert.deepEqual(capture.warnings.sort(), [
      "[top-bar] eager-bad commands failed to load",
      "[top-bar] lazy-bad commands failed to load",
      "[top-bar] lazy-sync-bad commands failed to load",
    ]);
  } finally {
    capture.restore();
  }
});

test("a `when` that is false or throws hides only its command", () => {
  const sources: CommandSource[] = [{ id: "gated", load: () => [
    command("shown", "Shown", { when: () => true }),
    command("hidden", "Hidden", { when: () => false }),
    command("thrown", "Thrown", { when: () => { throw new Error("boom"); } }),
    command("plain", "Plain"),
  ] }];
  assert.deepEqual(ids(collectCommands(sources, ctx, {})), ["shown", "plain"]);
});

test("LC21: no markup injection anywhere under the top bar", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const root = new URL("../../src/widgets/top-bar/", import.meta.url);
  const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((name) => /\.tsx?$/.test(name));
  assert.ok(files.length > 0);
  assert.deepEqual(files.filter((name) => readFileSync(new URL(name, root), "utf8").includes("dangerouslySetInnerHTML")), []);
});
