/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SystemPathSheet.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { Eye, FolderPlus, Plus, X } from "lucide-react";

import { Modal } from "@osionos/ui/primitives/Modal";
import { Button } from "@osionos/ui/atoms/Button";
import { addSystemFolder, addSystemProgram, hideSystemApp, removeFromSystemPath, useSystemAppsStore } from "@/features/marketplace/model/systemApps";
import { PanelSectionLabel } from "@/shared/ui";

const ROW = "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[var(--osio-fg-default)]";
const ICON_BUTTON = "ml-auto shrink-0 rounded-md p-1 text-[var(--osio-fg-subtle)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--osio-accent)]";

/** The path the "On this computer" shelf is read from: the system's own folders, what the owner
 *  added, and what they hid. Adding goes through the desktop's dialog (AO111). */
export const SystemPathSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const view = useSystemAppsStore((s) => s.view);
  const refusal = useSystemAppsStore((s) => s.refusal);
  const hidden = view?.apps.filter((app) => app.hidden) ?? [];
  return (
    <Modal open onClose={onClose} size="md" title="Apps on this computer">
      <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto p-4">
        <p className="text-xs text-[var(--osio-fg-subtle)]">Apps are found in these folders, the way a command is found on a PATH. Add a program or a folder of your own and it joins the shelf.</p>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => void addSystemProgram()}><Plus size={14} aria-hidden="true" /> Add a program</Button>
          <Button size="sm" onClick={() => void addSystemFolder()}><FolderPlus size={14} aria-hidden="true" /> Add a folder</Button>
        </div>
        {refusal ? <p role="status" className="text-xs text-[var(--osio-danger)]">{refusal}</p> : null}
        <section aria-label="Folders searched">
          <PanelSectionLabel as="h2">Folders searched</PanelSectionLabel>
          <ul>
            {(view?.folders ?? []).map((folder) => (
              <li key={folder.dir} className={ROW}>
                <span className="min-w-0 truncate font-mono text-xs" title={folder.dir}>{folder.dir}</span>
                {folder.source === "added" ? (
                  <button type="button" className={ICON_BUTTON} aria-label={`Remove ${folder.dir} from your path`} onClick={() => void removeFromSystemPath(folder.dir)}><X size={14} /></button>
                ) : <span className="ml-auto shrink-0 text-2xs text-[var(--osio-fg-subtle)]">System</span>}
              </li>
            ))}
          </ul>
        </section>
        {hidden.length > 0 ? (
          <section aria-label="Hidden apps">
            <PanelSectionLabel as="h2">Hidden</PanelSectionLabel>
            <ul>
              {hidden.map((app) => (
                <li key={app.id} className={ROW}>
                  <span className="min-w-0 truncate">{app.name}</span>
                  <button type="button" className={ICON_BUTTON} aria-label={`Show ${app.name} again`} onClick={() => void hideSystemApp(app.id, false)}><Eye size={14} /></button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Modal>
  );
};
