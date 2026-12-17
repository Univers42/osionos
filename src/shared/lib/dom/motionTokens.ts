/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   motionTokens.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 01:30:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 01:30:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The motion tokens (--osio-dur-*, --osio-ease-*, --osio-spring-*) as script-driven animations
// read them: live from <html>, where the speed and easing settings rewrite them.
// Caveat: a token is read as its declared text. One written as calc() or var() reads as text
// parseFloat cannot use, so motionMs falls back to the number it is given.

export function motionToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** A duration token in milliseconds, or `fallback` when it is unset or not a plain number. */
export function motionMs(name: string, fallback: number): number {
  return parseFloat(motionToken(name)) || fallback;
}
