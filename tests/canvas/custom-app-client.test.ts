// groot ADR 0087 U1 (RL3, RL22): the Add app sheet runs the same address rule as the bridge
// before it posts, and a custom app is only ever drawn as a new-tab link to an address that
// still passes that rule (defence in depth: a row could reach the client by another write path).

import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";

const { readAppMeta } = await import("../../src/features/marketplace/model/appMeta.ts");
const { customAppDraft, customAppLink, customAppOpensNote } = await import("../../src/features/marketplace/model/customApp.ts");

const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
const app = (properties: ReturnType<typeof prop>[]) => ({ _id: "a", title: "Router", properties }) as unknown as PageEntry;

test("readAppMeta reads the stored custom flag", () => {
  assert.equal(readAppMeta(app([prop("custom", true)])).custom, true);
  assert.equal(readAppMeta(app([prop("custom", "true")])).custom, false);
  assert.equal(readAppMeta(app([])).custom, false);
});

test("customAppDraft builds the create body or names the refused field", () => {
  assert.deepEqual(customAppDraft("  Router ", "192.168.1.1:8443"), {
    ok: true,
    body: { title: "Router", custom: true, launchUrl: "http://192.168.1.1:8443/" },
    displayHost: "192.168.1.1:8443",
    isPrivate: true,
  });
  const noName = customAppDraft("  ", "example.com");
  assert.equal(noName.ok, false);
  assert.equal(noName.ok === false && noName.field, "name");
  for (const address of ["localhost:3000", "javascript:alert(1)", "https://u:p@example.com", "169.254.169.254", "[fe80::1]", "[::ffff:169.254.169.254]", ""]) {
    const refused = customAppDraft("x", address);
    assert.equal(refused.ok === false && refused.field, "address", address);
  }
});

test("the sheet names http and how to change it before an unencrypted address is saved (SC2)", () => {
  const note = (address: string) => { const draft = customAppDraft("x", address); return draft.ok ? customAppOpensNote(draft) : draft.message; };
  assert.equal(note("192.168.1.20:8123"), "Opens http://192.168.1.20:8123 — a private address, reachable only from your own network. Not encrypted: type https:// in front to use https.");
  assert.equal(note("http://example.com"), "Opens http://example.com. Not encrypted: type https:// in front to use https.");
  assert.equal(note("example.com"), "Opens example.com");
  assert.equal(note("https://192.168.1.20:8123"), "Opens 192.168.1.20:8123 — a private address, reachable only from your own network");
});

test("customAppLink draws only a custom app whose address still passes the rule", () => {
  const custom = (url: string) => app([prop("custom", true), prop("launchKind", "external"), prop("launchUrl", url)]);
  assert.deepEqual(customAppLink(custom("https://b.example:8080/")), { href: "https://b.example:8080/", displayHost: "b.example:8080", isPrivate: false });
  assert.equal(customAppLink(custom("javascript:alert(1)")), null);
  assert.equal(customAppLink(custom("http://127.0.0.1/")), null);
  assert.equal(customAppLink(custom("http://169.254.169.254/")), null);
  assert.equal(customAppLink(custom("http://[fe80::1]/")), null);
  assert.equal(customAppLink(app([prop("launchUrl", "https://b.example/")])), null);
});
