/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   settings-databases.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H6 unit U (ADR 0089, RM22/RM23): Settings → Databases exists only while the bridge
// serves `h6Attach` (OSIONOS_H6_ATTACH). The panel is a .tsx that reaches the api
// client, so its form contract is checked on its source; the logic it relies on is
// the pure module, tested here directly.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { findSection, searchSettings, sectionsMatching } from "@/features/settings/model/sections";
import { isH6AttachServed, setH6AttachServed } from "@/features/settings/model/databaseAttachFlag";
import {
  H6_ENGINES,
  LOCAL_ENGINES,
  REFUSED_DESTINATIONS,
  attachWaitMessage,
  parseAttachedDatabases,
  probeLabel,
  validateAttachInput,
} from "@/features/settings/databases/databaseAttach";

const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("flag off (the default): the databases section is unreachable", () => {
  setH6AttachServed(false);
  assert.equal(isH6AttachServed(), false);
  assert.equal(findSection("databases"), undefined);
  assert.ok(!searchSettings("attach database").some((hit) => hit.section.id === "databases"));
  assert.ok(!sectionsMatching("databases").has("databases"));
});

test("flag on: the section and its Attach database anchor are found", () => {
  setH6AttachServed(true);
  try {
    const section = findSection("databases");
    assert.ok(section);
    assert.equal(section.group, "features");
    assert.deepEqual(section.anchors.map((anchor) => anchor.id), ["attach-database"]);
    assert.equal(searchSettings("attach database")[0]?.anchor.id, "attach-database");
    assert.ok(sectionsMatching("postgres").has("databases"));
  } finally {
    setH6AttachServed(false);
  }
});

test("the engine picker is the bridge allowlist, nothing more", () => {
  assert.deepEqual(H6_ENGINES.map((engine) => engine.id), ["postgresql", "cockroachdb", "mysql", "mariadb", "mssql", "redis", "dynamodb"]);
  for (const engine of H6_ENGINES) assert.ok(engine.label.length > 0);
});

test("refused destinations name every private range the plane drops", () => {
  const text = REFUSED_DESTINATIONS.join(" ");
  for (const range of ["localhost", "127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "169.254.0.0/16", "100.64.0.0/10"]) {
    assert.ok(text.includes(range), `${range} listed`);
  }
});

test("validateAttachInput mirrors the bridge caps", () => {
  const ok = { engine: "postgresql", name: "sales", dsn: "postgresql://u:p@db.example.com/sales" };
  assert.equal(validateAttachInput(ok), null);
  assert.match(validateAttachInput({ ...ok, engine: "sqlite" }) ?? "", /engine/i);
  assert.match(validateAttachInput({ ...ok, name: " " }) ?? "", /name/i);
  assert.match(validateAttachInput({ ...ok, name: "x".repeat(81) }) ?? "", /80/);
  assert.match(validateAttachInput({ ...ok, dsn: "" }) ?? "", /connection string/i);
  assert.match(validateAttachInput({ ...ok, dsn: "x".repeat(2049) }) ?? "", /2048/);
  assert.match(validateAttachInput({ ...ok, engine: "redis", dsn: "http://cache" }) ?? "", /redis:\/\//);
  assert.equal(validateAttachInput({ ...ok, engine: "redis", dsn: "rediss://cache.example.com:6380" }), null);
});

test("attachWaitMessage distinguishes desktop confirmation from hosted attachment", () => {
  assert.equal(attachWaitMessage(true), "Waiting for your confirmation. A dialog from ASAP asks you to allow this database; it can open behind other windows.");
  assert.equal(attachWaitMessage(false), "Still attaching…");
});

test("the attach panel exposes a delayed wait status and disables pending fields", () => {
  const panel = read("src/features/settings/databases/DatabasesPanel.tsx");
  assert.match(panel, /role="status"/);
  assert.match(panel, /attachWaitMessage\(/);
  assert.match(panel, /ATTACH_WAIT_DELAY_MS = 400/);
  assert.match(panel, /disabled=\{busy \|\| disabled\}/);
});

test("parseAttachedDatabases keeps only id, engine, name, createdAt — never a DSN", () => {
  const rows = parseAttachedDatabases({ databases: [
    { id: "a", engine: "mysql", name: "shop", createdAt: "2026-12-06T00:00:00Z", dsn: "mysql://secret", connection_string: "x" },
    { id: 4, engine: "mysql", name: "bad" },
    "junk",
  ] });
  assert.deepEqual(rows, [{ id: "a", engine: "mysql", name: "shop", createdAt: "2026-12-06T00:00:00Z" }]);
  assert.deepEqual(parseAttachedDatabases(null), []);
});

test("probeLabel states each result class", () => {
  assert.match(probeLabel({ ok: true, ms: 12 }), /12 ms/);
  assert.match(probeLabel({ ok: false, ms: 5000, class: "timeout" }), /did not answer/i);
  assert.match(probeLabel({ ok: false, ms: 3, class: "refused" }), /refused/i);
  assert.match(probeLabel({ ok: false, ms: 3, class: "unreachable" }), /unreachable/i);
});

test("the DSN field is a password field, never autofilled, cleared after submit (RM22)", () => {
  const panel = read("src/features/settings/databases/DatabasesPanel.tsx");
  assert.match(panel, /type="password"/);
  assert.match(panel, /autoComplete="off"/);
  assert.match(panel, /spellCheck=\{false\}/);
  assert.match(panel, /finally \{[^}]*setDsn\(""\)/s);
  assert.match(panel, /REFUSED_DESTINATIONS/);
  assert.match(panel, /read-only/i);
  assert.match(panel, /aria-label=|htmlFor=/);
});

test("the flag is the bridge capability, and the panel is registered", () => {
  assert.match(read("src/shared/api/bridgeCapabilities.ts"), /"h6Attach"/);
  assert.match(read("src/features/settings/ui/sectionPanels.tsx"), /databases: lazy\(/);
  assert.match(read("src/widgets/database-view/model/liveMountCatalog.ts"), /export function invalidateLiveMounts/);
});

test("ASAP Local offers the engines its bundled router attaches, SQLite included", () => {
  const sqlite = { engine: "sqlite", name: "Notes", dsn: "/Users/me/notes.db" };
  assert.equal(validateAttachInput(sqlite), "Pick an engine from the list.");
  assert.equal(validateAttachInput(sqlite, LOCAL_ENGINES), null);
  assert.equal(validateAttachInput({ engine: "dynamodb", name: "x", dsn: "dynamodb://a:b@eu" }, LOCAL_ENGINES), "Pick an engine from the list.");
  assert.deepEqual(LOCAL_ENGINES.map((e) => e.id), ["postgresql", "mysql", "mariadb", "mssql", "mongodb", "redis", "sqlite"]);
});

test("every section ASAP Local hides is a real section id", async () => {
  const { SERVER_ONLY_SECTIONS, SETTINGS_SECTIONS } = await import("@/features/settings/model/sections");
  const ids = new Set(SETTINGS_SECTIONS.map((section) => section.id));
  for (const id of SERVER_ONLY_SECTIONS) assert.ok(ids.has(id as never), `no settings section ${id}`);
});
