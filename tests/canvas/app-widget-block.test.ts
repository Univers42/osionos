// A page's app widget block (ruling apps-os S5d): who it is drawn for (AO97, AO99), and that
// every other reader of the block's content keeps it as inert text or refuses it, with no
// request (AO100, AO101, AO105, AO106).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

import { isSingleBareUrl } from "@osionos/markdown-engine";

import type { Block } from "../../src/entities/block/model/types.ts";
import type { PageEntry } from "../../src/entities/page/model/types.ts";
import { linkTurnIntoOptions, turnLinkBlockInto } from "../../src/features/block-editor/model/linkTurnInto.ts";
import { linkBlockHtml, linkBlockMarkdown, linkBlockPlainText } from "../../src/features/page-export/model/linkBlockExport.ts";
import { fileToPage, pageToFile } from "../../src/features/page-file/model/pageFileCodec.ts";
import { EMBED_SLASH_ENTRIES } from "../../src/features/slash-commands/model/embedSlashEntries.ts";
import { appWidgetRef, parseAppWidgetRef } from "../../src/shared/lib/embed/appWidgetRef.ts";
import { resolveEmbed } from "../../src/shared/lib/embed/index.ts";
import { isOwnApp, isOwnPrivatePage, ownWidgets } from "../../src/widgets/apps-desktop/model/ownWidgets.ts";

const ID = "c8dd2e5b-5db6-42f1-b659-3d3a6a04b6d3";
const widgetBlock: Block = { id: "w1", type: "embed", content: appWidgetRef(ID) };
const source = (path: string) => readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");

const app = (id: string, properties: Array<{ key: string; value: unknown }>, visibility = "private") =>
  ({ _id: id, title: id, visibility, properties: [{ key: "launchUrl", value: "https://clock.widgets.example/" }, { key: "surfaces", value: { window: true, widget: { path: "/tile", w: 3, h: 2 } } }, ...properties].map((p) => ({ label: p.key, type: "text", ...p })) }) as unknown as PageEntry;

test("a widget is drawn only for the reader's own app: one someone else published or owns never is (AO97)", () => {
  const custom = [{ key: "custom", value: true }];
  const own = { ...app("own", custom), ownerId: "ME-1" };
  const local = app("local", custom);
  const published = app("published", [{ key: "published", value: true }, { key: "identifier", value: "published-app" }], "public");
  const draft = app("draft", []);
  // What the list must never make the reader's own, whatever a row claims about itself.
  const customButPublic = { ...app("custom-public", custom, "public"), ownerId: "me-1" };
  const customOfAnother = { ...app("custom-theirs", custom, "shared"), ownerId: "them-2" };
  const host = { ownHosts: ["app.example"], framesWidgets: true };
  const drawn = (readerId: string | null) => ownWidgets([own, local, published, draft, customButPublic, customOfAnother], readerId, host).map(({ app: found }) => found._id);
  assert.deepEqual(drawn("me-1"), ["own", "local"]);
  assert.deepEqual(drawn("them-2"), ["local", "custom-theirs"]);
  assert.deepEqual(drawn(null), ["local"]);
  assert.deepEqual(drawn(""), ["local"]);
  assert.equal(ownWidgets([own], "me-1", host)[0].plan.kind, "frame");
  assert.equal(isOwnApp({ ownerId: undefined, visibility: undefined }, "me-1"), true);
  assert.equal(isOwnApp({ ownerId: null, visibility: "public" }, "me-1"), false);
});

test("only the reader's own private page draws one (AO99)", () => {
  const cases: Array<[Parameters<typeof isOwnPrivatePage>[0], string | null, boolean]> = [
    [{ ownerId: "me", visibility: "private" }, "me", true],
    [{ ownerId: "someone-else", visibility: "private" }, "me", false],
    [{ ownerId: "me", visibility: "shared" }, "me", false],
    [{ ownerId: "me", visibility: "public" }, "me", false],
    [{ ownerId: "me" }, "me", false],
    [{ ownerId: null, visibility: "private" }, "me", false],
    [{ visibility: "private" }, "me", false],
    [{ ownerId: "me", visibility: "private" }, null, false],
    [{ ownerId: "", visibility: "private" }, "", false],
    [undefined, "me", false],
    [null, "me", false],
  ];
  for (const [page, reader, expected] of cases) assert.equal(isOwnPrivatePage(page, reader), expected, JSON.stringify([page, reader]));
});

test("the block turns into nothing, a pasted reference is plain text, and no preview is asked for it (AO105)", async () => {
  assert.deepEqual(linkTurnIntoOptions(widgetBlock), []);
  for (const target of ["embed", "bookmark", "link"] as const) assert.equal(turnLinkBlockInto(widgetBlock, target), null);
  assert.equal(isSingleBareUrl(appWidgetRef(ID)), false);
  const realFetch = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = (() => { fetched += 1; return Promise.reject(new Error("no network in this test")); }) as typeof fetch;
  try {
    await assert.rejects(resolveEmbed(appWidgetRef(ID)));
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(fetched, 0);
});

test("one resolver asks for every link preview in the app, and it is the one that refuses the reference (AO105)", () => {
  const root = new URL("../../src/", import.meta.url);
  const callers = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.tsx?$/.test(path) && !path.startsWith("shared/notion-database-sys/") && !path.startsWith("shared/lib/embed/"))
    .filter((path) => /\bresolveEmbed\(/.test(readFileSync(new URL(path, root), "utf8")));
  assert.deepEqual(callers, ["features/block-editor/model/linkSnapshot.ts"]);
});

test("an export writes the reference as words: no link, no address (AO106)", () => {
  for (const text of [linkBlockMarkdown(widgetBlock), linkBlockPlainText(widgetBlock), linkBlockHtml(widgetBlock)]) {
    assert.doesNotMatch(text, /https?:|href=|\]\(|<iframe|<a /i, text);
  }
});

test("a page file keeps the block exactly, there and back (AO106)", () => {
  const page = { _id: "page-1", workspaceId: "ws-1", title: "Mine", content: [widgetBlock, { id: "w2", type: "embed", content: appWidgetRef() }] } as PageEntry;
  const back = fileToPage(pageToFile(page), page);
  assert.deepEqual(back.content, page.content);
  assert.deepEqual(parseAppWidgetRef(back.content[0]?.content), { appId: ID });
});

test("the slash entry makes a block that waits for a pick, with no link asked", () => {
  const entry = EMBED_SLASH_ENTRIES.find((candidate) => candidate.id === "embeds:app-widget");
  assert.equal(entry?.blockType, "embed");
  assert.deepEqual(parseAppWidgetRef(entry?.content), { appId: null });
  assert.equal(EMBED_SLASH_ENTRIES.filter((candidate) => candidate.content !== undefined).length, 1);
});

test("a page's widgets wait in their own line and open nothing (AO100, AO101)", () => {
  const blockCode = source("widgets/apps-desktop/ui/AppWidgetBlock.tsx");
  assert.match(blockCode, /const pageGate = createLoadGate\(PAGE_WIDGET_LOADS_AT_ONCE\);/);
  assert.match(blockCode, /PAGE_WIDGET_LOADS_AT_ONCE = 2;/);
  assert.match(blockCode, /<WidgetTile [^>]*gate=\{pageGate\} opens=\{false\} \/>/);
  assert.doesNotMatch(blockCode, /openPrivateApp|checkAppHealth|openApp|appHealth/);
  const tile = source("widgets/apps-desktop/ui/WidgetTile.tsx");
  // Both places a tile offers to open the app are behind `opens`.
  assert.equal(tile.match(/openLink\(/g)?.length, 2);
  assert.match(tile, /framed && opens \? openLink\(/);
  assert.match(tile, /\{opens \? openLink\(/);
});

test("nothing but the signed-in shell provides the slot, and the slot is its own chunk (AO103)", () => {
  assert.match(source("app/lazyAppRegions.tsx"), /lazy\(\(\) =>\s*import\("@\/widgets\/apps-desktop\/ui\/AppWidgetBlock"\)/);
  assert.match(source("app/SignedInApp.tsx"), /<AppWidgetSlotContext\.Provider value=\{drawAppWidgetBlock\}>/);
  assert.doesNotMatch(source("pages/public/PublicPageView.tsx"), /AppWidgetSlotContext|AppWidgetPageContext|AppWidgetBlock/);
});
