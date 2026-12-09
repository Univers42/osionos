/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ExplorerVirtualList.tsx                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import type { Virtualizer } from "@tanstack/react-virtual";

import { type RenderRow } from "../model/explorerRows";
import { ExplorerCreateRow, ExplorerHintRow, ExplorerStatusRow, type LinePlacement, WorkspaceExplorerRow } from "./WorkspaceExplorerRow";

type Props = {
  rows: readonly RenderRow[];
  virtualizer: Virtualizer<HTMLElement, Element>;
};

function renderRow(row: RenderRow, key: React.Key, placement?: LinePlacement): React.ReactNode {
  if (row.type === "item") return <WorkspaceExplorerRow key={key} item={row.item} placement={placement} />;
  if (row.type === "status") return <ExplorerStatusRow key={key} dir={row.dir} level={row.level} placement={placement} />;
  if (row.type === "hint") return <ExplorerHintRow key={key} text={row.text} level={row.level} placement={placement} />;
  return <ExplorerCreateRow key={key} level={row.level} kind={row.kind} placement={placement} />;
}

/** The workspace tree as one flat, keyboard-navigable WAI-ARIA tree; only the lines in view
 *  are mounted. A line's start counts from the scrolled content's top, so the tree's own
 *  offset in a shared scroller (scrollMargin) is taken off. */
export const ExplorerVirtualList: React.FC<Props> = ({ rows, virtualizer }) => (
  <ul role="tree" aria-label="Workspace files" className="relative m-0 p-0" style={{ height: virtualizer.getTotalSize() }}>
    {virtualizer.getVirtualItems().map((line) => {
      const row = rows[line.index];
      if (!row) return null;
      const placement: LinePlacement = { index: line.index, start: line.start - virtualizer.options.scrollMargin, measure: virtualizer.measureElement };
      return renderRow(row, line.key, placement);
    })}
  </ul>
);
