/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bodyFidelity.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { parse, renderHtml } from "@osionos/markdown-engine";

/**
 * LF43 (groot ruling disk-file-tabs, Amendment C): a foreign `.omd` file is editable only when
 * the body a save would write renders like the body on disk. Spelling that renders alike
 * (`*` or `-` bullets, list indent) passes; a construct the blocks cannot hold changes the HTML.
 * Raw HTML is compared as written, not sanitised: sanitising maps every HTML block to one
 * placeholder, so an HTML block whose text a save changes would compare equal.
 *
 * Caveat: a construct that both renders drop (one the engine does not render at all) is
 * missed, so such a file opens editable and a save may rewrite that construct; the error
 * is towards editable. O(n) in the two bodies' lengths.
 */
export function rendersTheSame(original: string, roundTripped: string): boolean {
  return renderHtml(parse(original)) === renderHtml(parse(roundTripped));
}
