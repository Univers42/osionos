/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   returnFocus.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

export const FOCUS_RETURNED = "osionos:focus-returned";

// Focusing an iframe can leave its body active. Only its owner knows the origin and protocol.
export function returnFocus(element: HTMLElement): void {
  element.focus({ preventScroll: true });
  if (element.tagName === "IFRAME") element.dispatchEvent(new Event(FOCUS_RETURNED));
}
