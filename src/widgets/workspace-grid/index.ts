/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   index.ts                                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

export { WorkspaceGrid } from "./ui/WorkspaceGrid";
export { useWorkspaceLayout } from "./model/workspaceLayout";
export { homeTab, trashTab } from "./model/layoutPersist";
export { ensureClosedWebTabWatch, openPreviewTab, openWebSearch, openWebTab, openWebTabBeside, WEB_TAB_TITLE, webTabPageId } from "./model/webTabActions";
export type { WebSearchDeps } from "./model/webTabActions";
export { openSystemProgram } from "./model/programTabActions";
