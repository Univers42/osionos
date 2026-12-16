/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   index.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { modernLayer } from "./layer";

/**
 * The Modern pack, reached ONLY through a dynamic import (useFileIcons), so the kind
 * tables and the asset URL list stay in a lazy chunk, never the entry (FI-6).
 * FI-5: the eager glob makes Vite emit every referenced SVG as a hashed static file
 * in BOTH builds (vite.config.ts keeps .svg out of JS via assetsInlineLimit;
 * vite.editor.config.ts inlines nothing). The URLs are 'self' assets — no inline
 * <svg>, no sprite, no SVG markup in any JS chunk.
 */
const urls = import.meta.glob<string>("./icons/*.svg", { query: "?url", import: "default", eager: true });

export const MODERN_LAYER = modernLayer((kind) => urls[`./icons/${kind}.svg`] ?? urls["./icons/file.svg"]);

export const MODERN_ICONS = new Map(Object.entries(urls).map(([path, url]) =>
  [path.slice("./icons/".length, -4), { kind: "image", url }] as const));
