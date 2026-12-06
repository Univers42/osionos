/**
 * A profile photo is stored by the bridge as `/api/media/avatars/<user>/<sha>-160.webp`, a path
 * relative to the bridge. Where the web app and the bridge are on different origins (beta:
 * app on :443, bridge on :10000, 2026-12-06) that path drawn raw resolves to the app's
 * index.html and the photo breaks. Every place a person's photo is drawn resolves it through
 * one primitive, and falls back to initials when it cannot be drawn.
 */

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import test from "node:test";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const CLIENT = new URL("../../src/shared/api/client.ts", import.meta.url).href;
registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (typeof result === "object" && result && "source" in result && url === CLIENT) {
      const source = typeof result.source === "string" ? result.source : new TextDecoder().decode(result.source);
      return { ...result, source: `import.meta.env ??= { VITE_API_URL: "https://bridge.test" };\n${source}` };
    }
    return result;
  },
});

const { profileImageSrc } = await import("../../src/shared/lib/media/bridgeMediaUrl.ts");
const { ProfilePhoto } = await import("../../src/shared/ui/atoms/ProfilePhoto.tsx");
const { DockContactRow } = await import("../../src/widgets/contact-dock/ui/DockContactRow.tsx");
const { ProfileAvatar } = await import("../../src/widgets/profile-page/ProfileAvatar.tsx");
const { FeedPhoto } = await import("../../src/shared/notion-database-sys/src/components/views/feed/FeedPhoto.tsx");
const { HostAdaptersProvider } = await import("../../src/shared/notion-database-sys/src/hooks/useHostAdapters.tsx");
const { personPage } = await import("../../src/features/settings/people/peopleModel.ts");

const STORED = "/api/media/avatars/user-a/3235c1-160.webp";
const RESOLVED = `https://bridge.test${STORED}`;

test("profileImageSrc: a stored bridge photo points at the bridge, https is kept, the rest is refused", () => {
  assert.equal(profileImageSrc(STORED), RESOLVED);
  assert.equal(profileImageSrc("https://cdn.example.com/a.png"), "https://cdn.example.com/a.png");
  assert.equal(profileImageSrc("javascript:alert(1)"), undefined);
  assert.equal(profileImageSrc("//evil.example/a.png"), undefined);
  assert.equal(profileImageSrc(null), undefined);
  assert.equal(profileImageSrc(undefined), undefined);
  assert.equal(profileImageSrc(""), undefined);
});

test("ProfilePhoto: draws the resolved photo, or the fallback when there is none to draw", () => {
  const drawn = renderToStaticMarkup(React.createElement(ProfilePhoto, { src: STORED, fallback: "A" }));
  assert.match(drawn, new RegExp(`<img[^>]*src="${RESOLVED}"`));
  for (const src of [null, undefined, "javascript:alert(1)"]) {
    assert.equal(renderToStaticMarkup(React.createElement(ProfilePhoto, { src, fallback: "A" })), "A");
  }
});

test("call sites: a stored photo is drawn from the bridge", () => {
  const row = renderToStaticMarkup(React.createElement(DockContactRow, { name: "Ada", avatar: STORED, onOpen: () => {} }));
  assert.match(row, new RegExp(`src="${RESOLVED}"`));
  const card = renderToStaticMarkup(React.createElement(ProfileAvatar, { name: "Ada", sources: [STORED], online: false, status: null }));
  assert.match(card, new RegExp(`src="${RESOLVED}"`));
  assert.equal(personPage("db", "user-a", {}, { cover: STORED }).cover, RESOLVED);
});

// Caveat: a regex over the source, not an AST — an <img> whose src is a variable not named
// *avatar* (e.g. `src={url}`) slips past it. It guards the pattern the bug used.
test("no app file draws a profile photo with a raw <img>", () => {
  const root = new URL("../../src/", import.meta.url).pathname;
  const offenders: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (entry === "node_modules" || entry === "notion-database-sys") continue;
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx$/.test(entry) && /<img\b[^>]*src=\{[^}]*avatar/i.test(readFileSync(path, "utf8"))) offenders.push(path.slice(root.length));
    }
  };
  walk(root);
  assert.deepEqual(offenders, []);
});

test("kit feed avatars (comment, share menu): the host's ProfilePhoto resolves the path; initials without a photo", () => {
  const hosted = (src: string | null) =>
    renderToStaticMarkup(
      React.createElement(HostAdaptersProvider, { value: { ProfilePhoto } }, React.createElement(FeedPhoto, { src, fallback: "A" })),
    );
  assert.match(hosted(STORED), new RegExp(`<img[^>]*src="${RESOLVED}"`));
  assert.equal(hosted(null), "A");
  assert.equal(hosted("javascript:alert(1)"), "A");
  // Standalone (no host adapter): the URL is drawn as given, initials when absent.
  assert.match(renderToStaticMarkup(React.createElement(FeedPhoto, { src: "https://cdn.example.com/a.png", fallback: "A" })), /src="https:\/\/cdn\.example\.com\/a\.png"/);
  assert.equal(renderToStaticMarkup(React.createElement(FeedPhoto, { src: null, fallback: "A" })), "A");
});

test("the kit's feed draws no avatar with a raw <img>", () => {
  const dir = new URL("../../src/shared/notion-database-sys/src/components/views/feed/", import.meta.url).pathname;
  const offenders = readdirSync(dir).filter((name) => /\.tsx$/.test(name) && /<img\b[^>]*src=\{[^}]*avatar/i.test(readFileSync(join(dir, name), "utf8")));
  assert.deepEqual(offenders, []);
});
