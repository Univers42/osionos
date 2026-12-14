/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   privateAddress.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// ADR 0109 BM1/BM2: which hosts count as private. Hosts go through the WHATWG URL parser first, so
// 2130706433 and 0x7f.1 are read as 127.0.0.1, the way Chromium connects to them. Same rules as groot's
// apps/osionos-electron/desktop-browser-url.js.
import { parseUrl } from "./browserUrl";

const IPV4_TEXT = /^\d{1,3}(?:\.\d{1,3}){3}$/u;

function canonicalHost(hostOrIp: string): string | null {
  if (hostOrIp.trim() === "") return null;
  let host = hostOrIp.trim().toLowerCase().replace(/\.$/u, "");
  if (host.includes(":") && !host.startsWith("[")) host = `[${host}]`;
  return parseUrl(`http://${host}/`)?.hostname ?? null;
}

function isPrivateIpv4([a = 0, b = 0]: number[]): boolean {
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

function ipv6Words(bracketed: string): number[] {
  const [head = "", tail] = bracketed.slice(1, -1).split("::");
  const part = (text: string) => (text ? text.split(":").map((word) => Number.parseInt(word, 16)) : []);
  const left = part(head);
  const right = tail === undefined ? [] : part(tail);
  return [...left, ...new Array<number>(8 - left.length - right.length).fill(0), ...right];
}

function embeddedIpv4(words: number[]): number[] {
  const [high = 0, low = 0] = words.slice(6);
  return [high >> 8, high & 0xff, low >> 8, low & 0xff];
}

// Caveat: 6to4 (2002::/16) and site-specific NAT64 prefixes that embed a private IPv4 are read as
// public; the well-known NAT64 prefix 64:ff9b::/96 and the IPv4-mapped form are unwrapped.
function isPrivateIpv6(words: number[]): boolean {
  const zeroUpTo = (n: number) => words.slice(0, n).every((word) => word === 0);
  const first = words[0] ?? 0;
  if (zeroUpTo(7) && (words[7] ?? 0) <= 1) return true;
  if ((first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80) return true;
  const mapped = zeroUpTo(5) && words[5] === 0xffff;
  const nat64 = first === 0x64 && words[1] === 0xff9b && words.slice(2, 6).every((word) => word === 0);
  return (mapped || nat64) && isPrivateIpv4(embeddedIpv4(words));
}

// A name that is not an IP literal is private only when it is localhost: what a public name resolves
// to is main's question (it asks the partition's resolver), never the page's.
export function isPrivateAddress(hostOrIp: string): boolean {
  const host = canonicalHost(hostOrIp);
  if (!host) return false;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.startsWith("[")) return isPrivateIpv6(ipv6Words(host));
  if (IPV4_TEXT.test(host)) return isPrivateIpv4(host.split(".").map(Number));
  return false;
}
