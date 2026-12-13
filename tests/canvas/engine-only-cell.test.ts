/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   engine-only-cell.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 20:35:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 20:35:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NumberStepInput } from "../../src/shared/notion-database-sys/src/components/views/table/cellRenderers/NumberStepInput.tsx";
import {
  resolveColumnTool, type ColumnTool, type ToolView,
} from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import {
  commitNumberText, isLockedNumber, usesNumberEditor,
} from "../../src/shared/notion-database-sys/src/store/live/numberCellEdit.ts";

type Contract = NonNullable<LiveColumnSchema["contract"]>;

function resolve(typeContract: Contract, view: ToolView = { mode: "raw" }) {
  const tool = resolveColumnTool({ typeContract }, view);
  assert.ok(tool);
  return tool;
}

function markup(value: number | string, tool: ColumnTool) {
  return renderToStaticMarkup(React.createElement(NumberStepInput, {
    value, tool, nullable: true, label: "Id", tableRef: React.createRef<HTMLDivElement>(),
    onChange: () => assert.fail("unexpected write"), onStop: () => assert.fail("unexpected stop"),
  }));
}

test("engineOnly tools refuse edits while identity tools allow them", () => {
  const alwaysRaw = resolve({ family: "integer", auto: "identity_always" }, { mode: "raw" });
  const alwaysSmart = resolve({ family: "integer", auto: "identity_always" }, { mode: "smart" });
  const identityRaw = resolve({ family: "integer", auto: "identity" }, { mode: "raw" });
  const identitySmart = resolve({ family: "integer", auto: "identity" }, { mode: "smart" });

  assert.equal(isLockedNumber(3, alwaysRaw), true);
  assert.equal(isLockedNumber(3, alwaysSmart), true);
  assert.equal(isLockedNumber(3, identityRaw), false);
  assert.equal(isLockedNumber(3, identitySmart), false);

  assert.deepEqual(commitNumberText("5", 3, alwaysRaw, false), { kind: "unchanged" });
  assert.deepEqual(commitNumberText("5", 3, alwaysSmart, false), { kind: "unchanged" });
  assert.deepEqual(commitNumberText("5", 3, identityRaw, false), { kind: "write", value: 5 });
  assert.deepEqual(commitNumberText("5", 3, identitySmart, false), { kind: "write", value: 5 });
});

test("engineOnly number cells render read-only in both raw and smart modes", () => {
  for (const mode of ["raw", "smart"] as const) {
    const tool = resolve({ family: "integer", auto: "identity_always" }, { mode });
    assert.equal(usesNumberEditor("number", tool), true);
    const html = markup(42, tool);
    assert.match(html, /<input[^>]*readonly/i);
    assert.match(html, /value="42"/);
    assert.doesNotMatch(html, /<button/);
    assert.doesNotMatch(html, /role="spinbutton"/);
  }
});
