/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-null-empty.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { decodeLiveValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import { diffLiveState } from "../../src/shared/notion-database-sys/src/store/live/liveStateDiff.ts";
import { inlineCommitValue } from "../../src/shared/notion-database-sys/src/components/views/table/cellRenderers/InlineInput.tsx";
import { renderCellContent, type CellRendererProps } from "../../src/shared/notion-database-sys/src/components/views/table/CellRenderer.tsx";

const MOUNT = { dbId: "db-1", table: "orders" };
const LIVE_DB = "baas:db-1:orders";
const propOf = (type: string) => ({ id: "p", name: "p", type }) as Parameters<typeof decodeLiveValue>[1];

/* ── Decode: NULL, '' and false are three different cells ─────────────────── */

test("decode keeps NULL as null and '' as '' for text, number, date, select, checkbox", () => {
  for (const type of ["text", "number", "date", "select", "checkbox"]) {
    assert.equal(decodeLiveValue(null, propOf(type), undefined, MOUNT), null, `${type}: NULL`);
    assert.equal(decodeLiveValue(undefined, propOf(type), undefined, MOUNT), null, `${type}: undefined`);
    assert.equal(decodeLiveValue("", propOf(type), undefined, MOUNT), "", `${type}: ''`);
  }
  assert.equal(decodeLiveValue(false, propOf("checkbox"), undefined, MOUNT), false);
  assert.equal(decodeLiveValue(true, propOf("checkbox"), undefined, MOUNT), true);
  // title is the page's name: it stays a string ('' for NULL) so every view
  // that reads the title property keeps a string to render.
  assert.equal(decodeLiveValue(null, propOf("title"), undefined, MOUNT), "");
});

/* ── Rendering fixtures ───────────────────────────────────────────────────── */

function cellProps(type: string, value: unknown, live: boolean): CellRendererProps {
  const databaseId = live ? LIVE_DB : "db-x";
  return {
    prop: { id: "p", name: "p", type } as CellRendererProps["prop"],
    page: {
      id: live ? `${LIVE_DB}:7` : "row-1",
      databaseId,
      properties: {},
      content: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      createdBy: "live",
      lastEditedBy: "live",
    } as CellRendererProps["page"],
    value: value as CellRendererProps["value"],
    isEditing: false,
    wrapContent: false,
    databaseId,
    onUpdate: () => undefined,
    onStopEditing: () => undefined,
    onOpenPage: () => undefined,
    onFormulaEdit: () => undefined,
    onPropertyConfig: () => undefined,
    tableRef: { current: null },
    storeApi: {} as never,
  };
}

const render = (type: string, value: unknown, live: boolean): string =>
  renderToStaticMarkup(React.createElement(React.Fragment, null, renderCellContent(cellProps(type, value, live))));

const NULL_WORD = '<span class="text-ink-muted">NULL</span>';

/* ── Live rendering ───────────────────────────────────────────────────────── */

test("live NULL draws the muted word NULL; live '' draws no word at all", () => {
  for (const type of ["text", "number", "date", "select", "url", "email", "phone"]) {
    const nullHtml = render(type, null, true);
    assert.ok(nullHtml.includes(NULL_WORD), `${type}: NULL word, got ${nullHtml}`);
    assert.ok(!nullHtml.includes("Empty"), `${type}: no Empty word`);
    const blankHtml = render(type, "", true);
    assert.ok(!blankHtml.includes("Empty"), `${type}: '' has no Empty word, got ${blankHtml}`);
    assert.ok(!blankHtml.includes("NULL"), `${type}: '' has no NULL word`);
  }
  // a live title holding '' (NULL decodes to '') is blank too, never "Empty"
  assert.ok(!render("title", "", true).includes("Empty"));
});

test("live number 0 still renders as a number, not as Empty", () => {
  const html = render("number", 0, true);
  assert.ok(html.includes("0"), `got ${html}`);
  assert.ok(!html.includes("Empty"));
});

test("live checkbox: NULL is mixed (a dash), false is unchecked, true is checked", () => {
  const mixed = render("checkbox", null, true);
  assert.ok(mixed.includes('aria-checked="mixed"'), `got ${mixed}`);
  assert.ok(mixed.includes('role="checkbox"'));
  assert.ok(mixed.includes("—"), "the indeterminate box draws a dash");
  assert.ok(render("checkbox", false, true).includes('aria-checked="false"'));
  assert.ok(render("checkbox", true, true).includes('aria-checked="true"'));
});

/* ── Non-live rendering stays byte for byte ───────────────────────────────── */

test("non-live text/number/date/url/select keep the legacy Empty markup exactly", () => {
  const textEmpty =
    '<div class="flex items-center gap-1"><div class="text-sm text-ink min-h-[20px] flex-1 min-w-0  truncate max-w-full"><span class="text-ink-muted">Empty</span></div></div>';
  assert.equal(render("text", null, false), textEmpty);
  assert.equal(render("text", "", false), textEmpty);
  assert.equal(
    render("number", null, false),
    '<div class="text-sm text-ink tabular-nums truncate"><span class="text-ink-muted">Empty</span></div>',
  );
  assert.equal(
    render("date", null, false),
    '<div class="text-sm text-ink-body truncate whitespace-nowrap"><span class="text-ink-muted">Empty</span></div>',
  );
  assert.equal(render("url", null, false), '<span class="text-ink-muted text-sm">Empty</span>');
  assert.equal(render("select", null, false), '<span class="text-ink-muted text-sm">Empty</span>');
});

test("non-live checkbox keeps the legacy box: no aria state, no dash", () => {
  const legacy =
    '<div class="flex items-center justify-center"><div class="w-4 h-4 rounded border-2 flex items-center justify-center cursor-pointer border-line-medium hover:border-hover-border-strong"></div></div>';
  assert.equal(render("checkbox", null, false), legacy);
  assert.equal(render("checkbox", false, false), legacy);
  assert.ok(!render("checkbox", true, false).includes("aria-checked"));
});

/* ── Editing: opening and closing without typing sends no write ───────────── */

test("an unchanged inline editor commits nothing; a real edit still commits", () => {
  assert.equal(inlineCommitValue("", "text", null), undefined, "NULL cell closed untouched");
  assert.equal(inlineCommitValue("", "text", ""), undefined, "'' cell closed untouched");
  assert.equal(inlineCommitValue("", "number", null), undefined);
  assert.equal(inlineCommitValue("5", "number", 5), undefined);
  assert.equal(inlineCommitValue("x", "text", null), "x");
  assert.equal(inlineCommitValue("", "text", "x"), "", "clearing text commits ''");
  assert.equal(inlineCommitValue("", "number", 5), null, "clearing a number commits NULL");
});

type AnyState = Parameters<typeof diffLiveState>[0];

function state(note: unknown): AnyState {
  return {
    databases: {
      [LIVE_DB]: {
        id: LIVE_DB, name: "Orders", titlePropertyId: "name",
        properties: {
          name: { id: "name", name: "Name", type: "title" },
          note: { id: "note", name: "Note", type: "text" },
        },
      },
    },
    pages: {
      [`${LIVE_DB}:7`]: {
        id: `${LIVE_DB}:7`, databaseId: LIVE_DB, properties: { name: "A", note },
        content: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
        createdBy: "live", lastEditedBy: "live",
      },
    },
    views: {},
  } as AnyState;
}

test("the write path: unchanged NULL/'' never diff; NULL ↔ '' are distinct edits", () => {
  assert.equal(diffLiveState(state(null), state(null), LIVE_DB).cellChanges.length, 0);
  assert.equal(diffLiveState(state(""), state(""), LIVE_DB).cellChanges.length, 0);
  assert.deepEqual(diffLiveState(state(""), state(null), LIVE_DB).cellChanges, [
    { table: "orders", pk: "7", column: "note", value: "" },
  ]);
  assert.deepEqual(diffLiveState(state(null), state(""), LIVE_DB).cellChanges, [
    { table: "orders", pk: "7", column: "note", value: null },
  ]);
});
