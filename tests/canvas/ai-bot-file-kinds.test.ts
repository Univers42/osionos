// H4: one typed table of bot-file kinds drives the Library tabs, the editor's template and
// the checks it runs before a request, so a person reads the words and never a 400/422.

import assert from "node:assert/strict";
import test from "node:test";

import {
  BOT_FILE_KINDS,
  botFileKind,
  botFileText,
  parseBotFile,
} from "../../src/features/ai/model/botFileKinds.ts";

test("the table names the six kinds the service serves, once each", () => {
  assert.deepEqual(BOT_FILE_KINDS.map((spec) => spec.kind), ["skill", "rule", "command", "notes", "style", "permissions"]);
});

test("every kind's template parses back with no problem", () => {
  for (const spec of BOT_FILE_KINDS) {
    const parsed = parseBotFile(spec.kind, spec.template);
    assert.equal(parsed.problem, null, `${spec.kind}: ${parsed.problem}`);
  }
});

test("a skill is SKILL.md: name [a-z0-9-] up to 64, description up to 1024", () => {
  const ok = parseBotFile("skill", `---\nname: ${"a".repeat(64)}\ndescription: ${"d".repeat(1024)}\n---\nDo it.`);
  assert.equal(ok.problem, null);
  assert.equal(ok.draft.slug, "a".repeat(64));
  assert.match(parseBotFile("skill", "---\nname: Bad_Name\ndescription: d\n---\nx").problem ?? "", /lowercase/);
  assert.match(parseBotFile("skill", `---\nname: ${"a".repeat(65)}\ndescription: d\n---\nx`).problem ?? "", /64/);
  assert.match(parseBotFile("skill", `---\nname: ok\ndescription: ${"d".repeat(1025)}\n---\nx`).problem ?? "", /1024/);
  assert.match(parseBotFile("skill", "no front matter").problem ?? "", /name/);
});

test("a rule's description stops at 160 and its body at 1200", () => {
  assert.match(parseBotFile("rule", `---\nname: tone\ndescription: ${"d".repeat(161)}\n---\nx`).problem ?? "", /160/);
  assert.match(parseBotFile("rule", `---\nname: tone\ndescription: d\n---\n${"x".repeat(1201)}`).problem ?? "", /1200/);
});

test("a command uses $ARGUMENTS at most once", () => {
  assert.equal(parseBotFile("command", "---\nname: fix\ndescription: d\n---\nFix $ARGUMENTS").problem, null);
  assert.match(parseBotFile("command", "---\nname: fix\ndescription: d\n---\n$ARGUMENTS $ARGUMENTS").problem ?? "", /ARGUMENTS/);
});

test("notes, style and permissions are one file per bot: the slug is the kind, no front matter needed", () => {
  const notes = parseBotFile("notes", "I run a bakery. @units");
  assert.deepEqual([notes.problem, notes.draft.slug, notes.draft.body], [null, "notes", "I run a bakery. @units"]);
  assert.match(parseBotFile("style", "s".repeat(1201)).problem ?? "", /1200/);
});

test("permissions are allow/ask/deny over tool patterns; always is refused", () => {
  assert.equal(parseBotFile("permissions", '{"archive_page":"deny","add_*":"ask"}').problem, null);
  assert.match(parseBotFile("permissions", '{"archive_page":"always"}').problem ?? "", /allow, ask or deny/);
  assert.match(parseBotFile("permissions", "not json").problem ?? "", /allow, ask or deny/);
  assert.match(parseBotFile("permissions", '{"bad pattern":"deny"}').problem ?? "", /allow, ask or deny/);
});

test("botFileText and parseBotFile round-trip a draft", () => {
  for (const spec of BOT_FILE_KINDS) {
    const draft = parseBotFile(spec.kind, spec.template).draft;
    assert.deepEqual(parseBotFile(spec.kind, botFileText(spec.kind, draft)).draft, draft, spec.kind);
  }
  assert.equal(botFileKind("unknown"), null);
  assert.equal(botFileKind("rule")?.label, "Rule");
});
