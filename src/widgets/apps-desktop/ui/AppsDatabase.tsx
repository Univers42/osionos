/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AppsDatabase.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The apps as a database of the kit: cards and a table the kit groups, sorts and searches
// (ruling apps-os S8). The kit is given nothing of the host but two rules: rows cannot be
// made or changed here, and nothing foreign is loaded for a row (AO122). A card that is
// opened launches its app once, through the same decision a tile makes (AO127).

import React, { useCallback, useEffect, useRef } from "react";
import { ObjectDatabase, type ObjectDatabaseProps } from "@notion-db/object-database";
import "@/app/styles/database-bridge.generated.css";
import "@/app/styles/database-overrides.css";

import type { PageEntry } from "@/entities/page";

import { APPS_DB_ID, APPS_VIEW } from "../model/appsDatabaseModel";
import { appsDatabaseAdapter, rowOpening, showApps, type ShownApps } from "../model/appsDatabaseState";
import { openApp } from "../model/openApp";
import { wantsBackground } from "../model/openPrivateApp";

/** Exactly these two: no assistant, no upload, no template runner, no people (AO122). */
export const APPS_HOST_ADAPTERS: NonNullable<ObjectDatabaseProps["hostAdapters"]> = Object.freeze({
  readOnlyRecords: true,
  foreignUrls: Object.freeze({ frameName: null, mayLoad: () => false }),
});

interface OpenProps {
  rowId: string;
  background: boolean;
  onDetails: (app: PageEntry) => void;
  onClose: () => void;
}

/** What the kit draws for an opened row: nothing. It closes the kit's own page first, then
 *  opens the app the row stands for, once, even where effects run twice. */
const OpenAppOnce: React.FC<OpenProps> = ({ rowId, background, onDetails, onClose }) => {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    onClose();
    const opening = rowOpening(rowId);
    if (opening) openApp(opening, { background, details: onDetails });
  }, [rowId, background, onDetails, onClose]);
  return null;
};

interface Props extends ShownApps {
  onDetails: (app: PageEntry) => void;
}

const AppsDatabase: React.FC<Props> = ({ shelves, programs, onDetails }) => {
  useEffect(() => showApps({ shelves, programs }), [shelves, programs]);
  // The kit says which row was opened, not how: the press that did it is read on its way down.
  const background = useRef(false);
  const notePress = useCallback((event: React.MouseEvent) => {
    background.current = wantsBackground(event);
  }, []);
  const renderPage = useCallback<NonNullable<ObjectDatabaseProps["renderPage"]>>(
    (pageId, _state, onClose) => <OpenAppOnce key={pageId} rowId={pageId} background={background.current} onDetails={onDetails} onClose={onClose} />,
    [onDetails],
  );
  return (
    <div data-apps-database="" onClickCapture={notePress} onAuxClickCapture={notePress}>
      <ObjectDatabase adapter={appsDatabaseAdapter} databaseId={APPS_DB_ID} initialView={APPS_VIEW.cards} mode="inline" chrome="inline" renderPage={renderPage} hostAdapters={APPS_HOST_ADAPTERS} />
    </div>
  );
};

export default AppsDatabase;
