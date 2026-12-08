/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PaneTabActions.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import { PageActions } from "@/entities/page";
import { usePageHeaderBarProps } from "@/entities/page/model/usePageHeaderBarProps";
import type { WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { useTabTitle } from "@/widgets/workspace-grid/model/tabTitle";

/**
 * The active page tab's actions, Safari-style in the pane's tab strip: the tab already
 * names the document and the page carries its own trail, so a second bar would only
 * repeat them. The group is named after the document so several panes stay apart.
 */
export const PaneTabActions: React.FC<{ tab: WorkspaceTab }> = ({ tab }) => {
  const title = useTabTitle(tab);
  const { pageId, workspaceId } = usePageHeaderBarProps(tab.pageId, tab.workspaceId);
  return (
    <div role="group" aria-label={`Page actions: ${title}`} data-osio-page-actions className="flex shrink-0 items-center px-1">
      <PageActions key={pageId} pageId={pageId} workspaceId={workspaceId} className="gap-0.5" />
    </div>
  );
};
