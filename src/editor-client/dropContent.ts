/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   dropContent.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { languageForFileName } from "../features/ide/model/ideLanguages";
import { decodeBase64, decodeEditable, encodeBase64 } from "../features/ide/vfs/diskBytes";
import {
  DROP_IMAGE_LIMIT, DROP_LIFETIME, DROP_TEXT_LIMIT, dropImageType, type DropReason, type DropResult,
} from "../features/machines/model/editorFrameProtocol";
import { fileForKey, type DiskFile } from "./fileKeys";
import type { EditorSession } from "./session";

type Client = Pick<EditorSession["client"], "request">;
const refuse = (reason: DropReason): DropResult => ({ kind: "refused", reason });

// Caveat: MW56 here sees only rel. A root inside a sensitive folder or a symlink can hide its ancestors,
// and a project folder that merely shares one of these names is refused too.
const sensitive = [
  ".ssh", ".gnupg", ".aws", ".kube", ".config/gcloud", ".docker/config.json", "library/keychains",
  ".local/share/keyrings", ".mozilla", ".config/google-chrome", ".config/chromium", ".config/bravesoftware",
  ".config/microsoft-edge", ".config/vivaldi", ".config/opera", "library/safari", "library/application support/firefox",
  "library/application support/google/chrome", "library/application support/chromium", "library/application support/bravesoftware",
  "library/application support/microsoft edge", "library/application support/asap", "library/application support/osionos",
  ".config/asap", ".config/osionos", ".config/asap local", "library/application support/asap local",
  "library/application support/vivaldi", "library/application support/com.operasoftware.opera", "library/application support/arc",
  ".config/google-chrome-beta", ".config/google-chrome-unstable", ".config/chromium-beta", ".config/microsoft-edge-beta",
];

function isSensitive(rel: string) {
  const path = "/" + rel.toLowerCase().replaceAll("\\", "/");
  // `etc` only as the first segment (a root opened at `/`, where macOS shows it as private/etc): a
  // project's own etc/ folder is not the system's.
  return /^\/(?:private\/)?etc\//.test(path) || sensitive.some((part) => (path + "/").includes("/" + part + "/"))
    || /\/(?:\.env(?:\..*)?|id_(?:rsa|dsa|ecdsa|ed25519)|[^/]+\.(?:pem|key|p12|pfx))$/.test(path);
}

async function part(client: Client, file: DiskFile, offset: number, length: number) {
  const { data, size } = await client.request("read", { root: file.root, rel: file.rel, offset, length });
  if (typeof data !== "string" || typeof size !== "number" || !Number.isSafeInteger(size) || size < 0) {
    throw new Error("Invalid read");
  }
  const bytes = decodeBase64(data);
  if (bytes.length !== Math.min(length, size - offset)) throw new Error("Incomplete read");
  return { bytes, size };
}

async function readFile(client: Client, file: DiskFile): Promise<DropResult> {
  const fileName = file.rel.split("/").at(-1) ?? "";
  if (isSensitive(file.rel)) return refuse("sensitive");
  if (/\.omd$/i.test(fileName)) {
    const { pageId } = await client.request("pageOf", { root: file.root, rel: file.rel });
    return typeof pageId === "string" ? { kind: "page", pageId } : refuse("unsupported");
  }
  const { bytes, size } = await part(client, file, 0, DROP_TEXT_LIMIT + 1);
  if (!size) return refuse("empty");
  const type = dropImageType(bytes);
  if (size > (type ? DROP_IMAGE_LIMIT : DROP_TEXT_LIMIT)) return refuse("too-large");
  if (type) {
    const image = new Uint8Array(size);
    image.set(bytes);
    if (size > bytes.length) {
      const tail = await part(client, file, bytes.length, size - bytes.length);
      if (tail.size !== size) return refuse("unreadable");
      image.set(tail.bytes, bytes.length);
    }
    return { kind: "image", fileName, dataUrl: "data:image/" + type + ";base64," + encodeBase64(image) };
  }
  const text = decodeEditable(bytes);
  if (text === null || text.includes("\0")) return refuse("binary");
  return { kind: "text", fileName, language: languageForFileName(fileName).id, text };
}

export async function dropContent(client: Client, key: string): Promise<DropResult> {
  const file = fileForKey(key);
  if (!file) return refuse("unreadable");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<DropResult>((resolve) => {
    timer = setTimeout(() => resolve(refuse("timeout")), DROP_LIFETIME);
  });
  try {
    return await Promise.race([readFile(client, file), timeout]);
  } catch {
    return refuse("unreadable");
  } finally {
    clearTimeout(timer);
  }
}
