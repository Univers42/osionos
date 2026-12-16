/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useMarketplaceSheets.tsx                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The three overlays every list of apps opens: an app's detail, its editor, and "Add app".
// One home, so the marketplace panel and the Apps desktop cannot drift apart.

import React, { useState } from "react";

import type { PageEntry } from "@/entities/page";

import { readAppMeta } from "../model/appMeta";
import { createApp } from "../model/useMarketplaceApps";
import { AddAppSheet } from "./AddAppSheet";
import { MarketplaceAppEditor } from "./MarketplaceAppEditor";
import { MarketplaceDetailModal } from "./MarketplaceDetailModal";

export interface MarketplaceSheets {
  /** A published app shows its detail; the owner's own unpublished one opens in the editor. */
  open: (app: PageEntry) => void;
  add: () => void;
  sheets: React.ReactNode;
}

/** `reload` re-reads the list after an add or a save. */
export function useMarketplaceSheets(reload: () => void): MarketplaceSheets {
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<PageEntry | null>(null);
  const [adding, setAdding] = useState(false);

  const buildDraft = async () => {
    setAdding(false);
    const created = await createApp("New app");
    if (created) {
      reload();
      setEditing(created);
    }
  };

  return {
    open: (app) => (readAppMeta(app).published ? setSelected(app._id) : setEditing(app)),
    add: () => setAdding(true),
    sheets: (
      <>
        <MarketplaceDetailModal appId={selected} onClose={() => setSelected(null)} />
        {adding ? (
          <AddAppSheet
            onClose={() => setAdding(false)}
            onAdded={() => {
              setAdding(false);
              reload();
            }}
            onBuildDraft={() => void buildDraft()}
          />
        ) : null}
        {editing ? <MarketplaceAppEditor app={editing} onClose={() => setEditing(null)} onSaved={reload} /> : null}
      </>
    ),
  };
}
