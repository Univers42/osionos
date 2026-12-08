/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PageHeaderBar.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/05/18 21:19:16 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from 'react';

import { PageActions } from './PageActions';
import { openWorkspaceHome, PageBreadcrumbs } from './PageBreadcrumbs';

export interface PageHeaderBarProps {
  pageId: string;
  workspaceId: string;
}

/** The sticky bar of a page shown outside a workbench pane (a database record page). */
export const PageHeaderBar: React.FC<PageHeaderBarProps> = ({ pageId, workspaceId }) => (
  <div className="sticky top-0 z-[var(--osio-z-raised)] flex h-11 w-full min-w-0 items-center border-b border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)]">
    <div className="flex w-full min-w-0 items-center justify-between px-4">
      <div className="min-w-0 flex-1 overflow-hidden">
        <PageBreadcrumbs pageId={pageId} onOpenHome={openWorkspaceHome} />
      </div>
      <PageActions pageId={pageId} workspaceId={workspaceId} showEdited className="gap-3 pl-4" />
    </div>
  </div>
);
