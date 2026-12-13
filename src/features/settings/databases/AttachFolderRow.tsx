/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AttachFolderRow.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useState } from "react";

import { SettingRow } from "@/features/settings/ui/settingsKit";
import { Button } from "@/shared/ui";
import { folderAttachSummary } from "./databaseAttach";
import { attachFolder } from "./databasesApi";

export const AttachFolderRow: React.FC<{ onAttached: () => void; compact?: boolean; disabled?: boolean }> = ({
  onAttached,
  compact = false,
  disabled = false,
}) => {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ role: "status" | "alert"; message: string } | null>(null);

  async function chooseFolder() {
    setBusy(true);
    setNotice(null);
    try {
      const outcome = await attachFolder();
      if (outcome.kind === "ok") {
        setNotice({ role: "status", message: folderAttachSummary(outcome.value) });
        if (outcome.value.attached.length) onAttached();
      } else if (outcome.kind === "declined") {
        setNotice({ role: "status", message: "Nothing was attached." });
      } else {
        const message = outcome.kind === "disabled" ? "Attaching databases is not available." : outcome.message;
        setNotice({ role: "alert", message });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {compact ? (
        <div className="flex min-w-0 items-center justify-between gap-2 py-2">
          <p className="min-w-0 truncate text-sm font-medium">
            Attach a folder of SQLite files
          </p>
          <Button type="button" className="shrink-0 whitespace-nowrap" disabled={busy || disabled} onClick={() => void chooseFolder()}>
            {busy ? "Waiting for your answer…" : "Choose folder…"}
          </Button>
        </div>
      ) : (
      <SettingRow
        title="Attach a folder of SQLite files"
        description="Pick a folder; every SQLite database directly inside it is attached. You confirm the list in a system dialog."
        action={
          <Button type="button" disabled={busy || disabled} onClick={() => void chooseFolder()}>
            {busy ? "Waiting for your answer…" : "Choose folder…"}
          </Button>
        }
      />
      )}
      {notice && <p role={notice.role} className={compact ? "pb-2 text-sm leading-5" : undefined}>{notice.message}</p>}
    </>
  );
};
