/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-date-roundtrip.test.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  formatCalendarDate,
  parseCalendarDate,
} from "../../src/shared/notion-database-sys/src/store/live/calendarDate.ts";
import { encodeDateValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const DATE_COLUMN: LiveColumnSchema = {
  name: "start_date",
  native_type: "date",
  normalized_type: "date",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
};

test("calendar dates round-trip through local midnight and DATE encoding", () => {
  for (const text of ["2026-03-15", "2024-02-29", "1999-12-31", "2026-01-01"]) {
    const date = parseCalendarDate(text);
    assert.ok(date);
    assert.equal(date.getHours(), 0);
    const formatted = formatCalendarDate(date);
    assert.equal(formatted, text);
    assert.equal(encodeDateValue(formatted, DATE_COLUMN), text);
  }
});

test("picker midnight keeps its local calendar day", () => {
  const formatted = formatCalendarDate(new Date(2026, 2, 15));
  assert.equal(formatted, "2026-03-15");
  assert.equal(encodeDateValue(formatted, DATE_COLUMN), "2026-03-15");
});

test("timestamps preserve their instant", () => {
  const text = "2026-03-15T00:30:00.000Z";
  assert.equal(parseCalendarDate(text)?.toISOString(), text);
  assert.equal(encodeDateValue(text, { ...DATE_COLUMN, normalized_type: "datetime" }), text);
});
