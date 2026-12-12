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

import React, { useSyncExternalStore } from "react";
import { AttachFolderRow } from "@/features/settings/databases/AttachFolderRow";
import { invalidateLiveMounts } from "@/widgets/database-view/model/liveMountCatalog";
import { noAttachedDatabases, refreshAttached, subscribeAttached } from "@/widgets/database-view/model/libraryAttachedDatabases";

export const LibraryAttachHint: React.FC = () => {
  const empty = useSyncExternalStore(subscribeAttached, noAttachedDatabases);
  if (!empty) return null;
  return <AttachFolderRow onAttached={() => { invalidateLiveMounts(); refreshAttached(); }} />;
};
