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

import React from "react";
import { AttachFolderRow } from "@/features/settings/databases/AttachFolderRow";
import { invalidateLiveMounts } from "@/widgets/database-view/model/liveMountCatalog";
import { refreshAttached } from "@/widgets/database-view/model/libraryAttachedDatabases";

export const LibraryAttachHint: React.FC = () => {
  return (
    <div className="px-[clamp(6px,3cqw,36px)]">
      <AttachFolderRow compact onAttached={() => { invalidateLiveMounts(); refreshAttached(); }} />
    </div>
  );
};
