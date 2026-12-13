/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LibraryAttachHint.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/29 18:00:00 by dlesieur          #+#    #+#             */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useState } from "react";
import { AttachFolderRow } from "@/features/settings/databases/AttachFolderRow";
import { invalidateLiveMounts } from "@/widgets/database-view/model/liveMountCatalog";
import { lockedAttachedMessage, refreshAttached, subscribeAttached } from "@/widgets/database-view/model/libraryAttachedDatabases";

export const LibraryAttachHint: React.FC = () => {
  const [lockedMessage, setLockedMessage] = useState<string | null>(() => lockedAttachedMessage());
  useEffect(() => subscribeAttached(() => setLockedMessage(lockedAttachedMessage())), []);

  return (
    <div className="px-[clamp(6px,3cqw,36px)]">
      {lockedMessage ? (
        <p role="status" className="pb-2 text-sm text-osio-fg-muted">{lockedMessage}</p>
      ) : (
        <AttachFolderRow compact onAttached={() => { invalidateLiveMounts(); refreshAttached(); }} />
      )}
    </div>
  );
};
