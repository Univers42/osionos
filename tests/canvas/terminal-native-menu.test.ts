// The files edition's terminal view hands VS Code's right-click menu to main (ctxmenu fix 2026-12-15):
// the wire names command ids only, a chosen id runs VS Code's own action through the menu's runner,
// and any other answer leaves the menu to VS Code's DOM one.
import "./support/vscode-stub-dom.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { popTerminalMenu, nativeContextMenuOverride } = await import("../../src/terminal-client/nativeMenu.ts");
const { Separator } = await import("@codingame/monaco-vscode-api/vscode/vs/base/common/actions");
const { IContextMenuService } = await import("@codingame/monaco-vscode-api/vscode/vs/platform/contextview/browser/contextView.service");

const T = "workbench.action.terminal.";
const action = (id: string, enabled = true) => ({ id, label: id, enabled, tooltip: "", class: undefined, checked: false, run: async () => {} });
const mouse = { browserEvent: {}, posx: 10, posy: 20 };

function delegateWith(actions: unknown[], extra: Record<string, unknown> = {}) {
  const log: string[] = [];
  const runner = { run: async (picked: { id: string }, context: unknown) => { log.push(`run ${picked.id} ${String(context)}`); } };
  const delegate = {
    getAnchor: () => mouse,
    getActions: () => actions,
    getActionsContext: () => "ctx",
    actionRunner: runner,
    onHide: (didCancel: boolean) => { log.push(`hide ${didCancel}`); },
    ...extra,
  };
  return { delegate, log };
}

test("the wire drops separators and names each command with its disabled flag", async () => {
  const { delegate } = delegateWith([action(T + "new"), new Separator(), action(T + "paste", false)]);
  let sent: unknown;
  await popTerminalMenu(delegate as never, async (wire) => { sent = wire; return { ok: true, chosen: null }; });
  assert.deepEqual(sent, { items: [{ id: T + "new", disabled: false }, { id: T + "paste", disabled: true }], held: null });
});

test("a chosen enabled command runs through the menu's runner with its context, then the menu hides", async () => {
  const { delegate, log } = delegateWith([action(T + "new"), action(T + "paste")]);
  assert.equal(await popTerminalMenu(delegate as never, async () => ({ ok: true, chosen: T + "paste" })), true);
  assert.deepEqual(log, [`run ${T}paste ctx`, "hide false"]);
});

test("no choice, or a disabled one, runs nothing and hides as cancelled", async () => {
  for (const chosen of [null, T + "paste"]) {
    const { delegate, log } = delegateWith([action(T + "new"), action(T + "paste", false)]);
    assert.equal(await popTerminalMenu(delegate as never, async () => ({ ok: true, chosen })), true);
    assert.deepEqual(log, ["hide true"]);
  }
});

test("main's refusal or a throw leaves the menu to VS Code, untouched", async () => {
  for (const pop of [async () => ({ error: "Invalid" }), async () => { throw new Error("gone"); }]) {
    const { delegate, log } = delegateWith([action(T + "new")]);
    assert.equal(await popTerminalMenu(delegate as never, pop), false);
    assert.deepEqual(log, []);
  }
});

test("a menu anchored at an element, a menu id or no actions never asks main", async () => {
  let asked = 0;
  const pop = async () => { asked += 1; return { ok: true, chosen: null }; };
  const cases = [
    delegateWith([action(T + "new")], { getAnchor: () => ({ x: 1, y: 2 }) }),
    delegateWith([action(T + "new")], { menuId: {} }),
    delegateWith([new Separator()]),
  ];
  for (const { delegate } of cases) assert.equal(await popTerminalMenu(delegate as never, pop), false);
  assert.equal(asked, 0);
});

test("the override replaces VS Code's context menu service", () => {
  assert.deepEqual(Object.keys(nativeContextMenuOverride(async () => null)), [IContextMenuService.toString()]);
});

test("the files edition's view passes main's menu to the page's services", () => {
  const main = readFileSync(new URL("../../src/terminal-client/main.ts", import.meta.url), "utf8");
  assert.match(main, /popMenu: api\.popMenu/);
  const services = readFileSync(new URL("../../src/terminal-client/services.ts", import.meta.url), "utf8");
  assert.match(services, /popMenu \? nativeContextMenuOverride\(popMenu\)/);
});
