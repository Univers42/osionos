/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   temporal-fraction.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  backspaceFractionDigit,
  formatFraction,
  pushFractionDigit,
  stepFraction,
} from "../../src/shared/notion-database-sys/src/store/live/temporalFraction.ts";
import {
  commitDecision,
  commitTemporal,
} from "../../src/shared/notion-database-sys/src/store/live/temporalCellEdit.ts";
import {
  readTemporalCell,
  readZonedTemporalCell,
  writeTemporalCell,
} from "../../src/shared/notion-database-sys/src/store/live/temporalEncoding.ts";

test("pushFractionDigit fills left to right and wraps to index 0 once full", () => {
  let fraction = "000000";
  let cursor = 0;
  for (const digit of ["1", "2", "3", "4", "5", "6"]) {
    const res = pushFractionDigit(fraction, cursor, digit);
    assert.equal(res.handled, true);
    fraction = res.fraction;
    cursor = res.cursor;
  }
  assert.equal(fraction, "123456");
  assert.equal(cursor, 6);

  const wrapped = pushFractionDigit(fraction, cursor, "9");
  assert.deepEqual(wrapped, { fraction: "923456", cursor: 1, handled: true });
});

test("pushFractionDigit ignores non-digit keys and empty-width fraction", () => {
  for (const key of ["a", ".", "-", " ", "Enter", "12", ""]) {
    assert.deepEqual(pushFractionDigit("123456", 2, key), {
      fraction: "123456",
      cursor: 2,
      handled: false,
    });
  }
  assert.deepEqual(pushFractionDigit("", 0, "5"), {
    fraction: "",
    cursor: 0,
    handled: false,
  });
});

test("backspaceFractionDigit clears the last typed digit to 0", () => {
  const afterTwo = pushFractionDigit("123456", 0, "8");
  const afterThree = pushFractionDigit(afterTwo.fraction, afterTwo.cursor, "9");
  assert.equal(afterThree.fraction, "893456");
  assert.equal(afterThree.cursor, 2);

  const bs1 = backspaceFractionDigit(afterThree.fraction, afterThree.cursor);
  assert.deepEqual(bs1, { fraction: "803456", cursor: 1, handled: true });

  const bs2 = backspaceFractionDigit(bs1.fraction, bs1.cursor);
  assert.deepEqual(bs2, { fraction: "003456", cursor: 0, handled: true });

  const bsAtStart = backspaceFractionDigit(bs2.fraction, bs2.cursor);
  assert.deepEqual(bsAtStart, { fraction: "003456", cursor: 0, handled: false });
});

test("stepFraction wraps up and down without carrying into seconds", () => {
  assert.equal(stepFraction("", 1), "");
  assert.equal(stepFraction("", -1), "");
  assert.equal(stepFraction("999999", 1), "000000");
  assert.equal(stepFraction("000000", -1), "999999");
  assert.equal(stepFraction("123456", 1), "123457");
  assert.equal(stepFraction("123456", -1), "123455");
});

test("1-digit and 7-digit fractions behave consistently", () => {
  assert.equal(stepFraction("9", 1), "0");
  assert.equal(stepFraction("0", -1), "9");
  assert.deepEqual(pushFractionDigit("0", 0, "4"), { fraction: "4", cursor: 1, handled: true });
  assert.deepEqual(pushFractionDigit("4", 1, "7"), { fraction: "7", cursor: 1, handled: true });

  assert.equal(stepFraction("9999999", 1), "0000000");
  assert.equal(stepFraction("0000000", -1), "9999999");
  let frac7 = "0000000";
  let cur7 = 0;
  for (const d of ["7", "6", "5", "4", "3", "2", "1"]) {
    const res = pushFractionDigit(frac7, cur7, d);
    frac7 = res.fraction;
    cur7 = res.cursor;
  }
  assert.equal(frac7, "7654321");
  assert.equal(formatFraction(frac7), ".7654321");
  assert.equal(formatFraction(""), "");
});

test("saving keeps existing fraction when unedited and writes new fraction when edited", () => {
  const timeCell = readTemporalCell("13:45:10.123456", "time");
  assert.ok(timeCell && timeCell.encoding === "text");
  assert.equal(writeTemporalCell(timeCell, { ...timeCell.fields, hour: 14 }), "14:45:10.123456");
  assert.deepEqual(
    commitTemporal(timeCell, timeCell.fields, "13:45:10.123456", "654321"),
    { kind: "write", value: "13:45:10.654321" },
  );

  const zoned = readZonedTemporalCell("2026-06-09T13:45:10.123456+02:00", () => 0);
  assert.ok(zoned && zoned.encoding === "zoned_text");
  assert.deepEqual(
    commitDecision({
      cell: zoned,
      column: null,
      kind: "datetime",
      draft: zoned.fields,
      fraction: "000789",
      userChanged: true,
      original: "2026-06-09T13:45:10.123456+02:00",
    }),
    { kind: "write", value: "2026-06-09T13:45:10.000789+02:00" },
  );
});
