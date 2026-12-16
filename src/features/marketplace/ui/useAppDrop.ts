/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useAppDrop.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useRef, useState, type DragEvent } from "react";

import { appDropPayload, carriesAppDrop, dropEffectFor, readAppDrop } from "../model/appDrop";
import { DROP_REFUSAL_MESSAGE } from "../model/droppedApp";

interface AppDrop {
  /** Spread on the element that takes the drop. While a link or a file is over it the element
   *  carries `data-dropping`: the highlight is CSS, so a drag over it re-renders nothing. */
  dropProps: {
    onDragEnter: (event: DragEvent<HTMLElement>) => void;
    onDragOver: (event: DragEvent<HTMLElement>) => void;
    onDragLeave: (event: DragEvent<HTMLElement>) => void;
    onDrop: (event: DragEvent<HTMLElement>) => void;
  };
  /** Why the last drop named no app, until the next one. */
  refusal: string | null;
}

/** Takes a dropped link or shortcut file and hands its address and name to `onApp`. */
export function useAppDrop(onApp: (app: { name: string; address: string }) => void): AppDrop {
  const [refusal, setRefusal] = useState<string | null>(null);
  // dragenter and dragleave fire for every child crossed: only the outermost pair counts.
  const depth = useRef(0);
  const mark = (node: HTMLElement, on: boolean) => {
    if (on) node.dataset.dropping = "true";
    else delete node.dataset.dropping;
  };
  return {
    refusal,
    dropProps: {
      onDragEnter: (event) => {
        if (!carriesAppDrop(event.dataTransfer.types)) return;
        depth.current += 1;
        mark(event.currentTarget, true);
      },
      onDragOver: (event) => {
        if (!carriesAppDrop(event.dataTransfer.types)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = dropEffectFor(event.dataTransfer.effectAllowed);
      },
      onDragLeave: (event) => {
        if (!carriesAppDrop(event.dataTransfer.types)) return;
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) mark(event.currentTarget, false);
      },
      onDrop: (event) => {
        if (!carriesAppDrop(event.dataTransfer.types)) return;
        event.preventDefault();
        event.stopPropagation();
        depth.current = 0;
        mark(event.currentTarget, false);
        const payload = appDropPayload(event.dataTransfer);
        void readAppDrop(payload).then((app) => {
          setRefusal(app.ok ? null : DROP_REFUSAL_MESSAGE[app.reason]);
          if (app.ok) onApp({ name: app.name, address: app.url });
        });
      },
    },
  };
}

/** The look of an element while a drop is over it. */
export const DROP_TARGET = "data-[dropping=true]:outline data-[dropping=true]:outline-2 data-[dropping=true]:-outline-offset-4 data-[dropping=true]:outline-dashed data-[dropping=true]:outline-[var(--osio-accent)]";
