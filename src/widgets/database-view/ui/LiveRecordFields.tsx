/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LiveRecordFields.tsx                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 01:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from 'react';
import { RecordFieldContext } from '@/entities/page/ui/PagePropertyRow';
import { renderCellContent } from '@/shared/notion-database-sys/src/components/views/table/CellRenderer';
import { useStoreApi } from '@/shared/notion-database-sys/src/store/useDatabaseStore';
import { recordDateTool } from '@/shared/notion-database-sys/src/store/live/columnTool';
import { useColumnView } from '@/shared/notion-database-sys/src/store/live/useColumnView';
import { getLiveSchema, listLiveRows } from '@/shared/notion-database-sys/src/store/live/liveMountClient';
import type { LivePageRecord } from '@/shared/notion-database-sys/src/store/live/liveReadPlanning';
import { readRecordRelations, recordRelationIds } from '@/shared/notion-database-sys/src/store/live/liveRecordRelations';
import { parseLivePageId } from '@/shared/notion-database-sys/src/store/live/liveTypes';

type Records = Record<string, LivePageRecord>;
type Fields = LivePageRecord & {
  recordPageId: string;
  related: Records;
  open: (id: string) => void;
  children: React.ReactNode;
};

export function useRecordRelations(page?: LivePageRecord['page'], database?: LivePageRecord['database'] | null) {
  const store = useStoreApi();
  const [records, setRecords] = React.useState<Records>({});
  // Unrelated edits replace the page object and must not fetch the same targets again.
  const targets = page && database && parseLivePageId(page.id)
    ? JSON.stringify(recordRelationIds(page, database)) : '[]';
  React.useEffect(() => {
    if (targets === '[]') return;
    let cancelled = false;
    const reader = { schema: getLiveSchema, rows: listLiveRows };
    void readRecordRelations(JSON.parse(targets) as string[], store.getState().pages, reader).then(result => {
      if (!cancelled) setRecords(result);
    });
    return () => { cancelled = true; };
  }, [targets, store]);
  return records;
}

export function LiveRecordFields(props: Readonly<Fields>) {
  const { page, database, related, open } = props;
  const store = useStoreApi();
  function renderField(pageId: string, key: string, editable: boolean) {
    if (pageId !== props.recordPageId || !parseLivePageId(page.id)) return null;
    const prop = database.properties[key];
    if (prop?.type === 'date') {
      return <RecordDate key={page.id + key} page={page} database={database} field={key} editable={editable} />;
    }
    const ids: unknown = page.properties[key];
    if (prop?.type !== 'relation' || !Array.isArray(ids)) return null;
    const state = store.getState();
    return ids.map((id: unknown) => {
      if (typeof id !== 'string') return null;
      const target = related[id];
      const row = state.pages[id];
      const title = row ? state.getPageTitle(row) : target?.page.properties[target.database.titlePropertyId];
      return <button key={id} type="button" className="osio-chip" onClick={() => open(id)}>
        {String(title ?? parseLivePageId(id)?.pk ?? id)}
      </button>;
    });
  }
  return <RecordFieldContext.Provider value={renderField}>{props.children}</RecordFieldContext.Provider>;
}

type DateProps = LivePageRecord & { field: string; editable: boolean };

// The editor anchors on this wrapper; the ref goes to the cell as a prop, never read here.
function RecordDate(props: DateProps) {
  const tableRef = React.useRef<HTMLDivElement>(null);
  return <div ref={tableRef}><RecordDateCell {...props} tableRef={tableRef} /></div>;
}

function RecordDateCell({ page, database, field, editable, tableRef }: DateProps & {
  tableRef: React.RefObject<HTMLDivElement | null>;
}) {
  const storeApi = useStoreApi();
  const [editing, setEditing] = React.useState(false);
  const prop = database.properties[field];
  const tool = recordDateTool(prop, useColumnView(database.id));
  const cell = renderCellContent({
    page, prop, tool, storeApi, tableRef, databaseId: database.id, value: page.properties[field],
    isEditing: editing, wrapContent: false, onStopEditing: () => setEditing(false),
    onUpdate: (id, key, value: unknown) => {
      // A keyed peek can be outside the grid window. The write action requires a loaded row.
      if (!storeApi.getState().pages[id]) {
        storeApi.setState(state => ({
          pages: { ...state.pages, [id]: page },
          databases: { ...state.databases, [database.id]: database },
        }));
      }
      storeApi.getState().updatePageProperty(id, key, value);
    },
    onOpenPage: storeApi.getState().openPage, onFormulaEdit: () => undefined, onPropertyConfig: () => undefined,
  });
  return editing ? cell : <button type="button" aria-label={prop.name} className="min-h-6 w-full text-left"
    disabled={!editable || database.readOnly || tool?.readOnly} onClick={() => setEditing(true)}>{cell}</button>;
}
