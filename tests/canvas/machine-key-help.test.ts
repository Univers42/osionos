// MW16: a machine that needs the owner's key shows the options to put in front of that key, as
// selectable text, and says plainly what they do: file access with no shell, over every file the
// account can change. A browse-only owner gets the read-only form. No line says the key is held to a folder.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BROWSE_ONLY_KEY_OPTIONS, KEY_LIMIT_LINE, WRITE_KEY_OPTIONS } from "../../src/features/machines/model/machineKeyLine.ts";
import type { LocalMachine, MachineState } from "../../src/features/machines/model/localMachines.ts";
import { MachineKeyHelp } from "../../src/features/machines/ui/MachineKeyHelp.tsx";
import { MachineStatePanel } from "../../src/features/machines/ui/MachineStatus.tsx";

const escaped = (text: string): string => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

test("the write key options are exactly MW16's allowlist, with no copy-data", () => {
  assert.equal(
    WRITE_KEY_OPTIONS,
    'restrict,command="internal-sftp -p open,close,read,write,lstat,stat,fstat,fsetstat,opendir,readdir,realpath,mkdir,remove,rmdir,rename,posix-rename,fsync,hardlink,statvfs"',
  );
  assert.equal(BROWSE_ONLY_KEY_OPTIONS, 'restrict,command="internal-sftp -R"');
  assert.equal(KEY_LIMIT_LINE, "This limits the key to file access, with no shell. It can still change any file your account can on that machine.");
});

test("the help shows the options, then what they limit, then the browse-only form, and never a folder", () => {
  const html = renderToStaticMarkup(React.createElement(MachineKeyHelp));
  const options = html.indexOf(`<code class="min-w-0 flex-1 break-all select-all`);
  assert.ok(options >= 0, "the options are a selectable code block");
  assert.ok(html.indexOf(escaped(WRITE_KEY_OPTIONS)) > options);
  const limit = html.indexOf(KEY_LIMIT_LINE);
  assert.ok(limit > html.indexOf(escaped(WRITE_KEY_OPTIONS)), "the limit line follows the options");
  const browse = html.indexOf(`Use <code class="select-all break-all font-mono">${escaped(BROWSE_ONLY_KEY_OPTIONS)}</code> to let ASAP read and never write.`);
  assert.ok(browse > limit, "the browse-only form comes last");
  assert.ok(html.includes('aria-label="Copy: '), "the copy button has a name");
  assert.doesNotMatch(html.replace(/<[^>]+>/g, " "), /folder/i);
});

test("only a machine that needs the key shows the key help", () => {
  const panel = (state: MachineState): string => {
    const machine: LocalMachine = { id: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b", label: "Studio", state, route: null, routes: ["LAN"], notes: [] };
    return renderToStaticMarkup(React.createElement(MachineStatePanel, { machine }));
  };
  assert.ok(panel("needs-key").includes(escaped(WRITE_KEY_OPTIONS)));
  for (const state of ["offline", "key-changed", "no-sftp"] as const) assert.ok(!panel(state).includes("internal-sftp"), state);
});
