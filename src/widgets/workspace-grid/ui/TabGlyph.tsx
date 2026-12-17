/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   TabGlyph.tsx                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 01:30:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 01:30:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { Folder } from "lucide-react";
import { IconValueView } from "@osionos/ui/atoms/IconValueView";
import type { WorkspaceTab } from "../model/layoutTree";

/** The name a tab shows: its title, or what an untitled tab of its kind is called. */
export const tabTitle = (tab: WorkspaceTab): string => tab.title || (tab.kind === "home" ? "Home" : "Untitled");

/** A tab's icon, the same in its strip and on the card that shows where it will land. */
export const TabGlyph: React.FC<{ tab: WorkspaceTab; size?: number }> = ({ tab, size = 14 }) =>
  tab.kind === "folder"
    ? <Folder size={size} className="shrink-0 text-[var(--osio-fg-muted)]" />
    : <IconValueView value={tab.icon ?? "icon:page"} size={size} className="shrink-0" />;
