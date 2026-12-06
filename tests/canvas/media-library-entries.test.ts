/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   media-library-entries.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Track H2: the Library's rows merge the bridge list with local assets, count every kind
// without a cap, and open a file the safe way (HC7).
import { test } from "node:test";
import assert from "node:assert/strict";
import { libraryCounts, libraryEntries, mediaLinkProps } from "@/shared/lib/media/libraryEntries";
import type { MediaItem } from "@/shared/lib/media/mediaList";
import type { AccountAsset } from "@/shared/config/assetLibraryStore";

const server = (name: string, mimeType: string, kind: MediaItem["kind"]): MediaItem => ({
  url: `/api/media/uploads/u/${name}`, href: `https://b/api/media/uploads/u/${name}?sig=1`, name, mimeType, kind,
  size: 3, createdAt: "2026-12-05T00:00:00Z", origin: "library",
});
const local = (id: string, kind: AccountAsset["kind"]): AccountAsset => ({
  id, userId: "u", kind, name: `${id}`, source: `data:x;base64,AA==`, origin: "upload", createdAt: "2026-12-06T00:00:00Z",
});

test("rows merge both sources, newest first, and keep the local asset for removal", () => {
  const rows = libraryEntries([server("a.png", "image/png", "image")], [local("l1", "cover")]);
  assert.deepEqual(rows.map((row) => row.name), ["l1", "a.png"]);
  assert.equal(rows[0].kind, "image");
  assert.equal(rows[0].local?.id, "l1");
  assert.equal(rows[1].local, null);
});

test("counts are per kind and uncapped", () => {
  const many = Array.from({ length: 250 }, (_, index) => server(`${index}.png`, "image/png", "image"));
  const counts = libraryCounts(libraryEntries([...many, server("d.pdf", "application/pdf", "file")], [local("v", "video")]));
  assert.deepEqual(counts, { all: 252, image: 250, video: 1, audio: 0, file: 1 });
});

test("a PDF opens in a new tab, other files download, media stays inline (HC7)", () => {
  const [pdf] = libraryEntries([server("d.pdf", "application/pdf", "file")], []);
  assert.deepEqual(mediaLinkProps(pdf), { href: pdf.href, target: "_blank", rel: "noopener noreferrer" });
  const [zip] = libraryEntries([server("z.zip", "application/zip", "file")], []);
  assert.deepEqual(mediaLinkProps(zip), { href: zip.href, download: "z.zip" });
  const [png] = libraryEntries([server("p.png", "image/png", "image")], []);
  assert.deepEqual(mediaLinkProps(png), { href: png.href, target: "_blank", rel: "noopener noreferrer" });
});
