/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   media-library.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Track H2: the media-kinds table, the list parser, the 80-asset refusal (HC13) and the
// local-asset migration rules (HC9-HC12).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mediaKindOfAsset, mediaKindOfMime, mediaOpening, MEDIA_KINDS } from "@/shared/lib/media/mediaKinds";
import { parseMediaItem } from "@/shared/lib/media/mediaList";
import { migrateLocalAssets, type MigrationDeps } from "@/shared/lib/media/migrateLocalAssets";
import { MAX_LOCAL_ASSETS, useAssetLibraryStore, type AccountAsset } from "@/shared/config/assetLibraryStore";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { MediaUploadError, type UploadedMedia } from "@/shared/lib/media/pageMediaUpload";

const SHA = "c".repeat(64);

test("one table names every kind, in tab order", () => {
  assert.deepEqual(MEDIA_KINDS.map((spec) => spec.label), ["Images", "Video", "Audio", "Files"]);
});

test("mime types and asset kinds map onto the table", () => {
  assert.equal(mediaKindOfMime("image/webp"), "image");
  assert.equal(mediaKindOfMime("video/mp4"), "video");
  assert.equal(mediaKindOfMime("audio/ogg"), "audio");
  assert.equal(mediaKindOfMime("application/pdf"), "file");
  assert.equal(mediaKindOfAsset("cover"), "image");
  assert.equal(mediaKindOfAsset("emoji"), "image");
  assert.equal(mediaKindOfAsset("file"), "file");
});

test("a PDF opens in a new tab and any other file downloads (HC7: never an iframe)", () => {
  assert.equal(mediaOpening("application/pdf"), "new-tab");
  assert.equal(mediaOpening("text/html"), "download");
  assert.equal(mediaOpening("application/zip"), "download");
  assert.equal(mediaOpening("image/png"), "image");
});

test("a listed item loads its signed url (HC8) and keeps the unsigned one as identity", () => {
  const url = `/api/media/uploads/u1/${SHA}.pdf`;
  const item = parseMediaItem({ url, signedUrl: `${url}?exp=1&kid=a&sig=b`, mimeType: "application/pdf", origin: "unindexed" }, "https://b");
  assert.equal(item?.href, `https://b${url}?exp=1&kid=a&sig=b`);
  assert.equal(item?.url, url);
  assert.equal(item?.kind, "file");
  assert.equal(item?.origin, "unindexed");
  assert.equal(parseMediaItem({ url: "https://evil/x" }, "https://b"), null);
  assert.equal(parseMediaItem({ url, signedUrl: "https://evil/x" }, "https://b")?.href, `https://b${url}`);
});

test("the 81st local asset is refused visibly, not dropped (HC13)", () => {
  const toasts: { title?: string }[] = [];
  useToastStore.setState({ push: (toast: { title?: string }) => void toasts.push(toast) } as never);
  useAssetLibraryStore.setState({ assetsByUser: {} });
  const add = (index: number) => useAssetLibraryStore.getState().addAsset("u-cap", { kind: "image", name: `n${index}`, source: `data:image/png;base64,${index}`, origin: "upload" });
  for (let index = 0; index < MAX_LOCAL_ASSETS; index += 1) add(index);
  add(999);
  const kept = useAssetLibraryStore.getState().assetsForUser("u-cap");
  assert.equal(kept.length, MAX_LOCAL_ASSETS);
  assert.ok(kept.some((asset) => asset.name === "n0"), "the oldest asset is still there");
  assert.ok(!kept.some((asset) => asset.name === "n999"));
  assert.equal(toasts.length, 1);
  add(5);
  assert.equal(useAssetLibraryStore.getState().assetsForUser("u-cap").length, MAX_LOCAL_ASSETS, "re-adding a kept source is not refused");
});

const asset = (id: string, patch: Partial<AccountAsset> = {}): AccountAsset => ({
  id, userId: "u1", kind: "image", name: `${id}.png`, source: `data:image/png;base64,${Buffer.from(id).toString("base64")}`,
  origin: "upload", mimeType: "image/png", createdAt: "2026-12-01T00:00:00Z", ...patch,
});
const shaOf = (text: string) => createHash("sha256").update(text).digest("hex");

function deps(assets: AccountAsset[], answer: (body: Blob, origin: string, calls: number) => Promise<Partial<UploadedMedia>>) {
  const removed: string[] = [];
  const uploads: string[] = [];
  const slept: number[] = [];
  let calls = 0;
  const value: MigrationDeps = {
    assets: () => assets.filter((item) => !removed.includes(item.id)),
    remove: (id) => void removed.push(id),
    upload: async (body, options) => {
      calls += 1;
      uploads.push(`${options.name}:${options.origin}`);
      const media = await answer(body, options.origin, calls);
      return { url: "/api/media/uploads/x", absoluteUrl: "", name: options.name, mimeType: body.type, size: body.size, sha256: "", status: 201, ...media };
    },
    sleep: async (ms) => void slept.push(ms),
  };
  return { value, removed, uploads, slept };
}

test("only the active user's data-url uploads move; anonymous never uploads (HC9, HC12)", async () => {
  const items = [
    asset("a"),
    asset("cov", { kind: "cover" }),
    asset("uns", { origin: "unsplash", source: "https://images.unsplash.com/x" }),
    asset("lnk", { origin: "url", source: "https://example.com/x.png" }),
    asset("pre", { origin: "preloaded", source: "/covers/1.png" }),
  ];
  const run = deps(items, async (body) => ({ sha256: shaOf(Buffer.from(await body.arrayBuffer()).toString()) }));
  const result = await migrateLocalAssets("u1", run.value);
  assert.deepEqual(run.uploads, ["a.png:library", "cov.png:cover"]);
  assert.deepEqual(run.removed, ["a", "cov"]);
  assert.equal(result.moved, 2);
  const anonymous = deps(items, async () => ({}));
  assert.deepEqual(await migrateLocalAssets("anonymous", anonymous.value), { moved: 0, kept: 0, stopped: null });
  assert.deepEqual(anonymous.uploads, []);
});

test("an asset stays when the answer is not a 201 with the same sha256 (HC10)", async () => {
  const run = deps([asset("a"), asset("b"), asset("c")], async (_body, _origin, calls) =>
    calls === 1 ? { sha256: "0".repeat(64) } : calls === 2 ? { sha256: shaOf("b"), status: 200 } : { sha256: "" });
  const result = await migrateLocalAssets("u1", run.value);
  assert.deepEqual(run.removed, []);
  assert.equal(result.kept, 3);
});

test("a 429 waits Retry-After and retries; a lasting 429 stops, resumable (HC11)", async () => {
  const once = deps([asset("a"), asset("b")], async (body, _origin, calls) => {
    if (calls === 1) throw new MediaUploadError("slow down", 429, 7);
    return { sha256: shaOf(Buffer.from(await body.arrayBuffer()).toString()) };
  });
  assert.equal((await migrateLocalAssets("u1", once.value)).moved, 2);
  assert.deepEqual(once.slept, [7000]);
  assert.deepEqual(once.removed, ["a", "b"]);

  const always = deps([asset("a"), asset("b")], async () => { throw new MediaUploadError("slow down", 429, 1); });
  const stopped = await migrateLocalAssets("u1", always.value);
  assert.equal(stopped.stopped, "rate-limited");
  assert.deepEqual(always.removed, []);
  assert.ok(always.uploads.every((entry) => entry.startsWith("a.png")), "it never skips ahead past a throttled asset");
});

test("one run per user at a time; uploads are sequential", async () => {
  let inFlight = 0;
  let peak = 0;
  const run = deps([asset("a"), asset("b")], async (body) => {
    inFlight += 1; peak = Math.max(peak, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 5));
    inFlight -= 1;
    return { sha256: shaOf(Buffer.from(await body.arrayBuffer()).toString()) };
  });
  const [first, second] = await Promise.all([migrateLocalAssets("u1", run.value), migrateLocalAssets("u1", run.value)]);
  assert.equal(first, second);
  assert.equal(peak, 1);
  assert.equal(run.uploads.length, 2);
});

test("removal hides now, deletes after the undo window, and Undo cancels it", async (t) => {
  const { removeMediaWithUndo, UNDO_WINDOW_MS } = await import("@/shared/lib/media/mediaRemoval");
  t.mock.timers.enable({ apis: ["setTimeout"] });
  useToastStore.getState().clear();
  const events: string[] = [];
  const hooks = { hide: () => events.push("hide"), restore: () => events.push("restore") };
  const removed: string[] = [];
  const remove = async (url: string) => { removed.push(url); };

  removeMediaWithUndo({ url: "/api/media/uploads/u/a.png", name: "a.png" }, hooks, remove);
  assert.deepEqual(events, ["hide"]);
  assert.equal(removed.length, 0);
  t.mock.timers.tick(UNDO_WINDOW_MS);
  assert.deepEqual(removed, ["/api/media/uploads/u/a.png"]);

  const undo = removeMediaWithUndo({ url: "/api/media/uploads/u/b.png", name: "b.png" }, hooks, remove);
  undo();
  t.mock.timers.tick(UNDO_WINDOW_MS);
  assert.deepEqual(removed, ["/api/media/uploads/u/a.png"], "an undone removal never reaches the bridge");
  assert.equal(events.at(-1), "restore");
  useToastStore.getState().clear();
});

test("a refused removal restores the row and says why", async (t) => {
  const { removeMediaWithUndo, UNDO_WINDOW_MS } = await import("@/shared/lib/media/mediaRemoval");
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const pushed: { kind: string; description?: string }[] = [];
  useToastStore.setState({ push: (toast: { kind: string; description?: string }) => void pushed.push(toast) } as never);
  const events: string[] = [];
  removeMediaWithUndo({ url: "/api/media/uploads/u/c.png", name: "c.png" }, { hide: () => events.push("hide"), restore: () => events.push("restore") }, async () => { throw new Error("This media is a page cover."); });
  t.mock.timers.tick(UNDO_WINDOW_MS);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(events, ["hide", "restore"]);
  assert.ok(pushed.some((toast) => toast.kind === "error" && toast.description === "This media is a page cover."));
});
