/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   previewUrl.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The one URL shape a local preview may carry (ADR 0112 LP12): main mints `asap-preview://<token>/<path>`,
// and the page admits nothing else, so a frame that went wrong cannot steer a web tab anywhere else.
// The path rule mirrors main's: decoded once, and refused on an encoded slash or backslash, a NUL, a
// control character, an empty segment or a dot segment.
import { MAX_URL } from "./browserUrl";

const PREVIEW_SCHEME = "asap-preview:";
// Token `p` + 26 base32 letters; the path takes RFC 3986 pchar and `/`, never `?` or `#`.
const PREVIEW_URL = /^asap-preview:\/\/p[a-z2-7]{26}\/([A-Za-z0-9\-._~!$&'()*+,;=:@%/]+)$/;
// A decoded separator or control character would let one segment name another path to main.
const isUnsafeChar = (char: string) => char === "/" || char === "\\" || char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f;

function isSafeSegment(segment: string): boolean {
  if (segment === "") return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    return false;
  }
  return decoded !== "." && decoded !== ".." && ![...decoded].some(isUnsafeChar);
}

export function isPreviewUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_URL) return false;
  const path = PREVIEW_URL.exec(value)?.[1];
  return path !== undefined && path.split("/").every(isSafeSegment);
}

/** The file a preview URL shows, relative to its token's folder: the decoded segments after the token. */
export function previewRelOf(url: unknown): string | null {
  if (!isPreviewUrl(url)) return null;
  return url.slice(url.indexOf("/", "asap-preview://".length) + 1).split("/").map(decodeURIComponent).join("/");
}

const MAX_REL = 1024;
const isPlainSegment = (segment: string) => segment !== "" && segment !== "." && segment !== ".." && ![...segment].some(isUnsafeChar);

/** A rel a preview's menu may name back: decoded plain segments, so it cannot leave the token's folder. */
export const isPreviewRel = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_REL && value.split("/").every(isPlainSegment);

/** The file a preview URL shows, for the address field: its last segment, decoded. */
export function previewName(url: string): string {
  const last = url.slice(url.lastIndexOf("/") + 1);
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/** A page's name: the one file type a live preview reloads on a save (HL4). */
export const isHtmlName = (name: string): boolean => /\.(html?|xhtml)$/i.test(name);

/** Any address on the preview scheme, well-formed or not: a stored one is a token that ended (LP10). */
export const isPreviewAddress = (url: string | undefined): boolean => url !== undefined && url.slice(0, PREVIEW_SCHEME.length).toLowerCase() === PREVIEW_SCHEME;
