/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   secretShape.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS23: text shaped like a path, an address, a credential or an account number never
// leaves the device as a completion request (web suggestions or the AI guess). The colon
// covers a drive letter ("C:") as well as "host:port" and URL schemes.
//
// Caveat: a shape test, not a secret detector. A low-entropy passphrase ("correct horse
// battery staple") or a short PIN passes and is sent; a part number ("SKU-77Ab-9921xQ"), a
// 6-digit postcode or a word starting "xox" is refused and simply gets no suggestions.

const PATH_OR_ADDRESS = /[/\\~:@]/;
const DIGIT_RUN = /\d{6}/;
const KEY_PREFIX = /(?:^|\s)(?:sk-|ghp_|gho_|xox|AKIA|eyJ|-----BEGIN)/;
const CLASSES = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/] as const;
const MIXED_RUN = 16;
const RANDOM_RUN = 20;
const RANDOM_BITS = 3.5;

function entropyBits(run: string): number {
  const counts = new Map<string, number>();
  for (const char of run) counts.set(char, (counts.get(char) ?? 0) + 1);
  let bits = 0;
  for (const count of counts.values()) {
    const share = count / run.length;
    bits -= share * Math.log2(share);
  }
  return bits;
}

function randomLooking(run: string): boolean {
  if (run.length >= MIXED_RUN && CLASSES.filter((shape) => shape.test(run)).length >= 3) return true;
  return run.length >= RANDOM_RUN && entropyBits(run) >= RANDOM_BITS;
}

export function looksSecret(text: string): boolean {
  if (PATH_OR_ADDRESS.test(text) || DIGIT_RUN.test(text) || KEY_PREFIX.test(text)) return true;
  return text.split(/\s+/).some(randomLooking);
}
