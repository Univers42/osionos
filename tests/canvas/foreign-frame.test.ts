/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   foreign-frame.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Someone else's page inside this app's page (ruling apps-os S5c, AO83 to AO93): the one name
// every such frame is born with, what the desktop app holds back before it is asked for, and
// the list of every frame the source draws.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";

import type { EmbedInfo, EmbedSnapshot } from "@/shared/lib/embed";
import { FOREIGN_FRAME_NAME, foreignPageHost, foreignUrlRules, heldUrl, isPrivateUrl, type ForeignPageHost } from "@/shared/lib/embed/foreignFrame.ts";
import { chooseEmbedView } from "@/shared/ui/embed/model/chooseEmbedView.ts";
import { resolveEmbed } from "@/shared/notion-database-sys/src/components/blocks/EmbedBlock.tsx";
import { shownPreviewKind } from "@/shared/notion-database-sys/src/components/cellEditors/FilePreviewModal.tsx";
import { httpLink } from "@/shared/notion-database-sys/src/utils/httpLink.ts";
import { faviconCandidates } from "@/shared/ui/embed/Favicon.tsx";

const ROOT = join(import.meta.dirname, "..", "..");
const BROWSER: ForeignPageHost = { framesForeignPages: true, holdsPrivateUrls: false };
const DESKTOP: ForeignPageHost = { framesForeignPages: true, holdsPrivateUrls: true };
const DESKTOP_UNFILTERED: ForeignPageHost = { framesForeignPages: false, holdsPrivateUrls: true };

// AO87's table. Every row is a host as someone would write it in a block.
const PRIVATE_AS_WRITTEN = [
  "http://127.0.0.1:8123/", "https://127.9.9.9/", "http://[::1]:3000/", "https://10.0.0.5/", "https://172.16.4.4/",
  "https://172.31.255.1/", "https://192.168.1.20:8123/", "https://100.64.0.1/", "https://100.127.255.254/",
  "https://[fd12:3456::1]/", "https://[fc00::1]/", "http://169.254.169.254/latest", "https://[fe80::1]/",
  "https://[::ffff:192.168.1.2]/", "https://[::ffff:7f00:1]/", "http://0.0.0.0:9/", "http://localhost:3002/",
  "https://LOCALHOST./", "https://nas/", "https://printer.local/", "https://db.internal/", "https://router.home.arpa/",
  "https://app.localhost/", "https://box.tail1234.ts.net/", "https://BOX.Tail1234.TS.NET./", "http://2130706433/", "http://0x7f.1/",
];
const PUBLIC_AS_WRITTEN = [
  "https://example.com/", "https://8.8.8.8/", "https://[2606:4700::1111]/", "https://100.128.0.1/", "https://172.32.0.1/",
  "https://ts.net.example.com/", "https://nas.lan/", "https://router.home/",
];

function snapshot(patch: Partial<EmbedInfo> = {}): EmbedSnapshot {
  return {
    url: "https://news.example/story", kind: "link", provider: null, title: "Story", description: "d", siteName: "News",
    image: "", favicon: "", player: null, media: null, frameable: null, resolvedAt: "2026-12-16T10:00:00Z", ...patch,
  };
}
const view = (url: string, host: ForeignPageHost, snap: EmbedSnapshot | null = null, embedAnyway = false) =>
  chooseEmbedView({ url, snapshot: snap, forbiddenOrigins: ["https://app.example"], embedAnyway, host });

test("AO87: a host that is this machine, the owner's network or a tailnet, as written, is private; a public one is not", () => {
  for (const url of PRIVATE_AS_WRITTEN) assert.equal(isPrivateUrl(url), true, url);
  for (const url of PUBLIC_AS_WRITTEN) assert.equal(isPrivateUrl(url), false, url);
  for (const notWeb of ["", "javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "not a url"]) assert.equal(isPrivateUrl(notWeb), true, notWeb);
});

test("where the page runs: a browser frames and holds nothing; the desktop holds private URLs and frames only when it filters", () => {
  assert.deepEqual(foreignPageHost({}), BROWSER);
  assert.deepEqual(foreignPageHost({ osionosDesktop: { widgetFrames: true } }), DESKTOP);
  assert.deepEqual(foreignPageHost({ osionosDesktop: {} }), DESKTOP_UNFILTERED);
  assert.deepEqual(foreignPageHost({ osionosDesktop: { widgetFrames: "yes" } }), DESKTOP_UNFILTERED);
  assert.equal(heldUrl("http://127.0.0.1:9/x", BROWSER), "http://127.0.0.1:9/x");
  assert.equal(heldUrl("http://127.0.0.1:9/x", DESKTOP), "");
  assert.equal(heldUrl("https://example.com/x.png", DESKTOP), "https://example.com/x.png");
  assert.equal(heldUrl("", DESKTOP), "");
});

test("AO87: in the desktop app an embed at a private address is a card that says so, with no way to embed it anyway", () => {
  for (const url of PRIVATE_AS_WRITTEN.filter((entry) => entry.startsWith("https://"))) {
    for (const anyway of [false, true]) {
      const held = view(url, DESKTOP, snapshot({ url, frameable: true }), anyway);
      assert.ok(held.kind === "card" && held.reason === "private", `${url} anyway=${anyway}: ${held.kind}`);
    }
  }
  // The same block in a browser is what it was: the browser's own local-network rules apply there.
  assert.equal(view("https://192.168.1.20:8123/", BROWSER, snapshot({ frameable: true })).kind, "frame");
  // A public page is framed in both.
  assert.equal(view("https://news.example/story", DESKTOP, snapshot({ frameable: true })).kind, "frame");
});

test("AO88: no URL the view makes the page load is private in the desktop app: player, media file, picture, icon, play button", () => {
  const player = view("https://news.example/story", DESKTOP, snapshot({ player: { src: "https://192.168.1.9/player", aspect: "16/9" } }));
  assert.ok(player.kind === "card" && player.reason === "private");
  const media = view("https://news.example/story", DESKTOP, snapshot({ media: { src: "http://127.0.0.1:9/clip.mp4", mime: "video/mp4" } }));
  assert.ok(media.kind === "card" && media.reason === "private");
  assert.ok(view("https://10.0.0.5/cam.jpg", DESKTOP).kind === "card");
  assert.equal(view("https://10.0.0.5/cam.jpg", BROWSER).kind, "media");
  const card = view("https://news.example/story", DESKTOP, snapshot({ image: "http://127.0.0.1:9/x", favicon: "https://printer.local/favicon.ico" }));
  assert.ok(card.kind === "card" && card.info.image === "" && card.info.favicon === "" && card.reason === "unknown");
  const kept = view("https://news.example/story", DESKTOP, snapshot({ image: "https://cdn.example/x.png" }));
  assert.ok(kept.kind === "card" && kept.info.image === "https://cdn.example/x.png");
  // A play button whose picture comes from the block (a provider that names none of its own).
  const players = ["https://vimeo.com/76979871", "https://www.dailymotion.com/video/x8abc12", "https://streamable.com/abc123", "https://www.loom.com/share/0123456789abcdef0123456789abcdef"];
  const written = (url: string, host: ForeignPageHost) => view(url, host, snapshot({ url, image: "http://127.0.0.1:9/x" }));
  const fromBlock = players.filter((url) => { const seen = written(url, BROWSER); return seen.kind === "facade" && seen.thumb === "http://127.0.0.1:9/x"; });
  assert.ok(fromBlock.length > 0, "no play button takes its picture from the block: this case tests nothing");
  for (const url of fromBlock) { const held = written(url, DESKTOP); assert.ok(held.kind === "facade" && held.thumb === "", url); }
  // A provider's own picture is on the provider's host and stays.
  const own = written("https://www.youtube.com/watch?v=dQw4w9WgXcQ", DESKTOP);
  assert.ok(own.kind === "facade" && own.thumb.startsWith("https://i.ytimg.com/"));
  // The link card's own icon guess, `<origin>/favicon.ico`, is not asked of a private host either.
  assert.deepEqual(faviconCandidates("", "https://192.168.1.20:8123/x", DESKTOP), []);
  assert.deepEqual(faviconCandidates("http://127.0.0.1:9/i.ico", "https://news.example/a", DESKTOP), ["https://news.example/favicon.ico"]);
  assert.deepEqual(faviconCandidates("", "https://192.168.1.20:8123/x", BROWSER), ["https://192.168.1.20:8123/favicon.ico"]);
});

test("AO93: a desktop that does not filter frames shows a frame or a player as a card, and still shows a media file", () => {
  const frame = view("https://news.example/story", DESKTOP_UNFILTERED, snapshot({ frameable: true }));
  assert.ok(frame.kind === "card" && frame.reason === "unframed");
  const player = view("https://www.youtube.com/watch?v=dQw4w9WgXcQ", DESKTOP_UNFILTERED);
  assert.ok(player.kind === "card" && player.reason === "unframed");
  assert.equal(view("https://cdn.example/clip.mp4", DESKTOP_UNFILTERED).kind, "media");
  assert.ok(view("https://news.example/story", DESKTOP_UNFILTERED, null, true).kind === "card");
});

test("AO89, AO90: the database kit frames a known player under the app's name or nothing, and asks before it loads a linked file", () => {
  assert.deepEqual(foreignUrlRules(BROWSER).frameName, FOREIGN_FRAME_NAME);
  assert.equal(foreignUrlRules(DESKTOP_UNFILTERED).frameName, null);
  const desktop = foreignUrlRules(DESKTOP);
  assert.equal(desktop.mayLoad("https://192.168.1.20/cam.jpg"), false);
  assert.equal(desktop.mayLoad(" http://localhost:9/x.png"), false);
  assert.equal(desktop.mayLoad("https://cdn.example/x.png"), true);
  assert.equal(desktop.mayLoad("data:image/png;base64,AAAA"), true);
  assert.equal(foreignUrlRules(BROWSER).mayLoad("https://192.168.1.20/cam.jpg"), true);

  assert.equal(resolveEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.src, "https://www.youtube.com/embed/dQw4w9WgXcQ");
  assert.equal(resolveEmbed("https://youtu.be/dQw4w9WgXcQ")?.src, "https://www.youtube.com/embed/dQw4w9WgXcQ");
  assert.equal(resolveEmbed("https://www.youtube.com/watch?t=3&v=dQw4w9WgXcQ")?.src, "https://www.youtube.com/embed/dQw4w9WgXcQ");
  assert.equal(resolveEmbed("https://x.com/someone/status/123456")?.src, "https://platform.twitter.com/embed/Tweet.html?id=123456");
  assert.equal(new URL(resolveEmbed("https://www.google.com/maps/embed?pb=1")?.src ?? "x:").hostname, "www.google.com");
  // No "any page" entry, and a provider's name in someone else's URL is not that provider.
  for (const url of [
    "https://evil.example/", "https://evil.example/google.com/maps/embed", "https://evil.example/?u=youtube.com/watch?v=abc", "https://evil.example/vimeo.com/123",
    "https://google.com.evil.example/maps/embed", "https://evilyoutube.com/watch?v=abc", "http://www.youtube.com/watch?v=abc", "https://user@www.youtube.com/watch?v=abc",
    "https://192.168.1.20:8123/", "javascript:alert(1)", "not a url",
  ]) assert.equal(resolveEmbed(url), null, url);

  const file = (url: string, type: "image" | "pdf" | "other" = "other") => ({ id: "f", name: url.split("/").pop() ?? "", url, type });
  const everything = () => true;
  assert.equal(shownPreviewKind(file("https://evil.example/x.pdf"), everything), "other");
  assert.equal(shownPreviewKind(file("https://evil.example/page", "pdf"), everything), "other");
  assert.equal(shownPreviewKind(file("data:application/pdf;base64,JVBERi0="), everything), "pdf");
  assert.equal(shownPreviewKind(file("data:text/html,<script>1</script>", "pdf"), everything), "other");
  assert.equal(shownPreviewKind(file("https://192.168.1.20/cam.jpg"), desktop.mayLoad), "other");
  assert.equal(shownPreviewKind(file("https://cdn.example/cam.jpg"), desktop.mayLoad), "image");
  assert.equal(shownPreviewKind(file("data:image/png;base64,AAAA", "image"), () => false), "image");

  assert.equal(httpLink(" https://example.com/a b "), "https://example.com/a%20b");
  for (const text of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "example.com/x", ""]) assert.equal(httpLink(text), null, text);
});

// AO91. Every `<iframe` the source draws, by what it frames. A frame of someone else's page must
// be born with the name, in a component of the top frame (the desktop marks direct children of
// the top frame only). Adding a frame means adding it here, on purpose.
const NAMED = "someone else's page, born with the name";
const OWN = "the app's own page or a first-party app: unnamed on purpose, it keeps this machine";
const INERT = "no page of the network: a blank drop target or a file held inline";
const FRAMES: Record<string, string> = {
  "src/shared/ui/embed/WebEmbedFrame.tsx": NAMED,
  "src/widgets/apps-desktop/ui/WidgetTile.tsx": NAMED,
  "src/shared/notion-database-sys/src/components/blocks/EmbedBlock.tsx": NAMED,
  // Web build only: the desktop draws a web tab as a native view with its own session.
  "src/widgets/browser-pane/ui/WebPageFrame.tsx": "someone else's page in the web build only",
  "src/widgets/embed-app/ui/EmbedFrame.tsx": OWN,
  "src/features/machines/ui/MachineExplorerSection.tsx": OWN,
  "src/features/machines/ui/DesktopFileTab.tsx": OWN,
  "src/features/machines/ui/DesktopFoldersSection.tsx": OWN,
  "src/features/machines/ui/MachineFileTab.tsx": OWN,
  "src/features/machines/ui/DesktopRunTasks.tsx": OWN,
  "src/features/machines/ui/DesktopSourceControl.tsx": OWN,
  "src/features/ide/ui/LocalVsCodeTerminal.tsx": OWN,
  "src/features/ide/ui/NodeVsCodeTerminal.tsx": OWN,
  "src/widgets/workspace-grid/ui/PaneView.tsx": INERT,
  "src/shared/notion-database-sys/src/components/cellEditors/FilePreviewModal.tsx": INERT,
};
// A frame made by script, and the word in text that is never drawn in this page.
const NOT_TAGS: Record<string, string> = {
  "src/features/machines/model/oldNodeProbe.ts": OWN,
  "src/features/machines/ui/forgetComputerHere.ts": OWN,
  "src/features/page-export/model/linkBlockExport.ts": "text written into an exported file, read by another browser",
  "src/shared/lib/embed/embedUrlParts.ts": "a comment about pasted embed code",
};
const FRAME_TAG = /<iframe\b|createElement\(\s*["']iframe["']/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "node_modules" || entry.name === "dist") return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx?|jsx?|mjs)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

test("AO91: every frame the source draws is on the list, and a frame of someone else's page is born with the one name", () => {
  const drawn = new Map<string, string>();
  for (const path of sourceFiles(join(ROOT, "src"))) {
    const source = readFileSync(path, "utf8");
    if (FRAME_TAG.test(source)) drawn.set(relative(ROOT, path), source);
    FRAME_TAG.lastIndex = 0;
  }
  assert.deepEqual([...drawn.keys()].sort(), [...Object.keys(FRAMES), ...Object.keys(NOT_TAGS)].sort());
  // A frame made by script is the app's own page: it carries no name at all.
  for (const path of Object.keys(NOT_TAGS)) assert.doesNotMatch(drawn.get(path) ?? "", /\.name\s*=|FOREIGN_FRAME_NAME/, path);
  for (const [path, kind] of Object.entries(FRAMES)) {
    const source = drawn.get(path) ?? "";
    const frames = source.match(/<iframe\b[^>]*>/gs) ?? [];
    assert.equal(frames.length, 1, `${path}: one frame per file keeps this list honest`);
    const named = /\bname=\{(FOREIGN_FRAME_NAME|frameName)\}/.test(frames[0]);
    assert.equal(named, kind === NAMED, `${path}: ${kind}`);
  }
  // The kit's name is the app's: it has no value of its own to drift.
  assert.doesNotMatch(drawn.get("src/shared/notion-database-sys/src/components/blocks/EmbedBlock.tsx") ?? "", /osio-widget/);
  // The inline file frame is fed a `data:` PDF only.
  assert.match(drawn.get("src/shared/notion-database-sys/src/components/cellEditors/FilePreviewModal.tsx") ?? "", /kind === 'pdf'\) return INLINE_PDF\.test\(file\.url\) \? 'pdf' : 'other'/);
});

test("AO83: the name is written once in the app", () => {
  const holders = sourceFiles(join(ROOT, "src")).filter((path) => readFileSync(path, "utf8").includes(`"${FOREIGN_FRAME_NAME}"`) || readFileSync(path, "utf8").includes(`'${FOREIGN_FRAME_NAME}'`));
  assert.deepEqual(holders.map((path) => relative(ROOT, path)), ["src/shared/lib/embed/foreignFrame.ts"]);
  assert.equal(FOREIGN_FRAME_NAME, "osio-widget");
});
