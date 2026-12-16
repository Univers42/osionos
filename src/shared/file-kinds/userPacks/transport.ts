/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   transport.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect } from "react";

type Post = (message: { type: "osionos-editor/icons"; icons: unknown }) => void;

export function useIconTransport(starts: number, post: Post) {
  useEffect(() => {
    if (!starts) return undefined;
    let disposed = false;
    let stop: (() => void) | undefined;
    void import("./store").then(({ sendLibrary }) => {
      if (!disposed) stop = sendLibrary(post);
    });
    return () => {
      disposed = true;
      stop?.();
    };
  }, [starts, post]);
}
