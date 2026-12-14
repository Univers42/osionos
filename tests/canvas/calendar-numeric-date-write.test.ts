/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   calendar-numeric-date-write.test.ts                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 04:10:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 04:10:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { applyMoveDrag } from "../../src/shared/notion-database-sys/src/components/views/calendar/model/calendarDragMath.ts";
import { pageToEvent } from "../../src/shared/notion-database-sys/src/components/views/calendar/model/calendarEvents.ts";
import { setLiveWriteNotifier, type LiveWriteNotice } from "../../src/shared/notion-database-sys/src/store/live/liveNotice.ts";
import { mapLiveColumn } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import { decodeLiveValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import { commitCellEdit } from "../../src/shared/notion-database-sys/src/store/refusedCellNotice.ts";
import { createDatabaseStore } from "../../src/shared/notion-database-sys/src/store/useDatabaseStore.ts";
import { validatePropertyValue } from "../../src/shared/notion-database-sys/src/store/validation.ts";

Object.assign(globalThis, {
  location: { hash: "", search: "" },
  history: { replaceState: (): void => undefined },
});

const MOUNT = { dbId: "db-1", table: "events" } as const;

const unixsCol: LiveColumnSchema = {
  name: "unixs",
  native_type: "DATETIME",
  normalized_type: "datetime",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  contract: { family: "datetime", affinity: "numeric" },
};

const strictCol: LiveColumnSchema = {
  name: "strict_dt",
  native_type: "TIMESTAMP",
  normalized_type: "datetime",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  contract: { family: "datetime" },
};

function captureNotices(fn: () => void): LiveWriteNotice[] {
  const notices: LiveWriteNotice[] = [];
  setLiveWriteNotifier((notice) => notices.push(notice));
  try {
    fn();
  } finally {
    setLiveWriteNotifier(null);
  }
  return notices;
}

test("dragging a live SQLite DATETIME integer cell by +3 days writes integer +259200", () => {
  const unixsProp = mapLiveColumn(unixsCol, MOUNT.dbId);
  const decoded = decodeLiveValue(1714743900, unixsProp, unixsCol, MOUNT);
  assert.equal(decoded, "1714743900");

  const store = createDatabaseStore();
  store.setState({
    databases: {
      "baas:db-1:events": {
        id: "baas:db-1:events",
        name: "events",
        icon: "",
        properties: { unixs: unixsProp },
        titlePropertyId: "title",
        readOnly: false,
      },
    },
    views: {},
    pages: {
      row3: {
        id: "row3",
        databaseId: "baas:db-1:events",
        properties: { unixs: decoded },
        createdAt: "",
        updatedAt: "",
      },
    },
    activeDbmsSource: "adapter",
  } as never);

  const state = store.getState();
  const ev = pageToEvent(state.pages.row3, "unixs", null, state.databases["baas:db-1:events"].properties);
  assert.ok(ev, "expected calendar event for decoded unixs");

  const notices = captureNotices(() => {
    applyMoveDrag(
      ev,
      3,
      "unixs",
      (pageId, propId, value) => {
        commitCellEdit(store, pageId, propId, value);
      },
      () => null,
      {
        pages: state.pages,
        properties: state.databases["baas:db-1:events"].properties,
        databaseId: "baas:db-1:events",
      },
    );
  });

  assert.equal(notices.length, 0);
  assert.equal(store.getState().pages.row3.properties.unixs, 1715003100);
});

test("validatePropertyValue accepts finite numbers only on affinity date columns and commitCellEdit surfaces refusals", () => {
  const unixsProp = mapLiveColumn(unixsCol, MOUNT.dbId);
  const strictProp = mapLiveColumn(strictCol, MOUNT.dbId);

  assert.deepEqual(validatePropertyValue(1715003100, unixsProp), { ok: true, value: 1715003100 });
  assert.equal(validatePropertyValue(Number.NaN, unixsProp).ok, false);
  assert.equal(validatePropertyValue(1715003100, strictProp).ok, false);

  const store = createDatabaseStore();
  store.setState({
    databases: {
      "baas:db-1:events": {
        id: "baas:db-1:events",
        name: "events",
        icon: "",
        properties: { strict_dt: strictProp },
        titlePropertyId: "title",
        readOnly: false,
      },
    },
    views: {},
    pages: {
      row3: {
        id: "row3",
        databaseId: "baas:db-1:events",
        properties: { strict_dt: "2024-05-03T13:45:00" },
        createdAt: "",
        updatedAt: "",
      },
    },
    activeDbmsSource: "adapter",
  } as never);

  const notices = captureNotices(() => {
    commitCellEdit(store, "row3", "strict_dt", 1715003100);
  });

  assert.equal(store.getState().pages.row3.properties.strict_dt, "2024-05-03T13:45:00");
  assert.equal(notices.length, 1);
  assert.equal(notices[0].table, "events");
  assert.equal(notices[0].resolution, "unknown");
  assert.match(notices[0].message, /"Strict Dt" was not changed:/);
});
