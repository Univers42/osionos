/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WorkspaceGrid.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { useWorkspaceLayout } from "../model/workspaceLayout";
import type { LayoutNode, SplitNode } from "../model/layoutTree";
import { useMediaQuery } from "@/shared/config/useMediaQuery";
import { PHONE_QUERY } from "@/shared/config/useResponsiveSidebar";
import { PaneView } from "./PaneView";
import { PaneSplitter } from "./PaneSplitter";
import { clearJunctionMarks } from "./junctionMark";
import { usePaneZoomGestures } from "./usePaneZoomGestures";

const LayoutNodeView: React.FC<{ node: LayoutNode }> = ({ node }) =>
  node.type === "pane" ? <PaneView pane={node} /> : <SplitView split={node} />;

/** One split: its children in cells sized by flexBasis, a divider between each two. A divider
 *  drag writes the cells' flexBasis itself (dividerDrag) and saves the sizes when it ends. */
const SplitView: React.FC<{ split: SplitNode }> = ({ split }) => {
  const phone = useMediaQuery(PHONE_QUERY);
  const direction = phone ? "column" : split.direction;
  return (
    <div className={["flex w-full h-full min-w-0 min-h-0", direction === "row" ? "flex-row" : "flex-col"].join(" ")}>
      {split.children.map((child, index) => (
        <React.Fragment key={child.id}>
          <div
            // No overflow clip here: it would cut the card's shadow and outline; the
            // pane inside is min-w-0 and clips its own content.
            className="flex min-w-0 min-h-0"
            style={{ flexBasis: `${split.sizes[index]}%`, flexGrow: 0, flexShrink: 1 }}
          >
            <LayoutNodeView node={child} />
          </div>
          {index < split.children.length - 1 && <PaneSplitter direction={direction} splitId={split.id} index={index} />}
        </React.Fragment>
      ))}
    </div>
  );
};

/** The whole editor area: a resizable grid of tabbed panes (VSCode-style). */
export const WorkspaceGrid: React.FC = () => {
  const root = useWorkspaceLayout((s) => s.root);
  usePaneZoomGestures();
  // A crossing marked under the pointer belongs to the layout it was found in.
  React.useEffect(() => clearJunctionMarks, [root]);
  // The padding is the outer gutter: it sits inside this overflow clip so each
  // card's shadow and active outline have room to paint instead of being cut.
  return (
    <div data-osio-pane-grid="" className="flex flex-col flex-1 min-w-0 h-full overflow-hidden p-[var(--osio-frame-gap)]">
      <LayoutNodeView node={root} />
    </div>
  );
};
