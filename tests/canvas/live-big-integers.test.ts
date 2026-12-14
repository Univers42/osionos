/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-big-integers.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*   Created: 2026/12/12 01:41:09 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:41:09 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { compareValues } from "../../src/shared/notion-database-sys/src/lib/filter/compareValues.ts";
import { parseLiveJson } from "../../src/shared/notion-database-sys/src/store/live/liveJson.ts";
import {
  decodeLiveValue,
  encodeLiveValue,
  toNumberValue,
} from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import { formatLiveNumber } from "../../src/shared/notion-database-sys/src/utils/format.ts";
import { decodeLivePlaceValue } from "../../src/shared/notion-database-sys/src/store/live/liveViewPresets.ts";
import { buildLiveState } from "../../src/shared/notion-database-sys/src/store/live/liveStateBuilder.ts";
import { parseLivePageId, type LiveTableSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const mount = { dbId: "db", table: "orders" };
const numberProperty = { id: "int_val", name: "int_val", type: "number" } as Parameters<typeof decodeLiveValue>[1];

test("live JSON preserves unsafe integer tokens and otherwise matches JSON.parse", () => {
  for (const text of [
    "9007199254740993",
    "-9007199254740993",
    "9223372036854775807",
  ]) {
    assert.equal(parseLiveJson(text), text);
  }
  for (const text of ["9007199254740991", "42", "1.5", "1e21", '"9007199254740993"']) {
    assert.deepEqual(parseLiveJson(text), JSON.parse(text));
  }
  assert.deepEqual(
    parseLiveJson('{"n":9007199254740993,"a":[9007199254740992,-42],"f":1.5}'),
    { n: "9007199254740993", a: ["9007199254740992", -42], f: 1.5 },
  );
});

test("live number decode, encode, format keep exact digit strings", () => {
  assert.equal(decodeLiveValue("9007199254740993", numberProperty, undefined, mount), "9007199254740993");
  assert.equal(toNumberValue("9007199254740993"), "9007199254740993");
  assert.equal(formatLiveNumber("9007199254740993", true), "9007199254740993");
  assert.equal(encodeLiveValue("9007199254740993", numberProperty), "9007199254740993");
  assert.equal(decodeLiveValue("9007199254740991", numberProperty, undefined, mount), 9007199254740991);
});

test("large primary key retains the same page id digits", () => {
  const table: LiveTableSchema = {
    name: "orders",
    primary_key: ["int_val"],
    columns: [{ name: "int_val", native_type: "int8", normalized_type: "bigint", nullable: false,
      default: null, enum_values: null, references: null, inferred: false }],
  };
  const source = { dbId: "db", engine: "postgresql", capabilities: null, tables: [table] };
  const state = buildLiveState(source, mount, { orders: [{ int_val: "9007199254740993" }] });
  const pageId = Object.keys(state.pages)[0];
  assert.equal(parseLivePageId(pageId)?.pk, "9007199254740993");
});

test("exact integer sort compares by numeric length and text", () => {
  const values: unknown[] = ["9007199254740993", "9007199254740992", 5, "-9007199254740993"];
  assert.deepEqual(
    values.sort((a, b) => compareValues(a, b, "asc")),
    ["-9007199254740993", 5, "9007199254740992", "9007199254740993"],
  );
});

// Caveat: wall-clock timing on a shared machine.
test("sorting 100 000 plain numbers with compareValues stays under 150 ms", () => {
  const values = Array.from({ length: 100_000 }, (_, i) => (i * 2654435761) % 100_000);
  const t0 = performance.now();
  values.sort((a, b) => compareValues(a, b, "asc"));
  assert.ok(performance.now() - t0 < 150, "sort 100k plain numbers");
  assert.equal(values[0], 0);
});

test("exact decimal and mixed numstring sort preserves numeric order without altering text strings", () => {
  const values: unknown[] = ["-2.5", "10.25", "9.5", -3, "12345678901234.123456", "12345678901234.123455"];
  assert.deepEqual(
    values.sort((a, b) => compareValues(a, b, "asc")),
    [-3, "-2.5", "9.5", "10.25", "12345678901234.123455", "12345678901234.123456"],
  );
  assert.ok(compareValues("9007199254740993", 9007199254740992, "asc") > 0);
  // Non-canonical text ("007", "1e3") keeps localeCompare numeric collation rather than exact number parsing.
  assert.ok(compareValues("007", "008", "asc") < 0);
  assert.ok(compareValues("1e3", "2", "asc") < 0);
});

test("numeric coercion preserves decimal text whenever the JS double rounds it", () => {
  assert.equal(toNumberValue("99999999999999.999999"), "99999999999999.999999");
  assert.equal(toNumberValue("12345678901234.123456"), "12345678901234.123456");
  assert.equal(toNumberValue("-0.1234567890123456789"), "-0.1234567890123456789");
});

test("numeric coercion still converts exact and canonical numeric text", () => {
  assert.equal(toNumberValue("12.50"), 12.5);
  assert.equal(toNumberValue("0.1"), 0.1);
  assert.equal(toNumberValue("1e3"), 1000);
  assert.equal(toNumberValue("007"), 7);
  assert.equal(toNumberValue("9007199254740993"), "9007199254740993");
  assert.equal(toNumberValue("9007199254740992"), 9007199254740992);
});

test("number encoding and decoding preserve exact decimal text", () => {
  assert.equal(
    encodeLiveValue("99999999999999.999999", numberProperty),
    "99999999999999.999999",
  );
  assert.equal(
    decodeLiveValue("12345678901234.123456", numberProperty, undefined, mount),
    "12345678901234.123456",
  );
  assert.equal(decodeLiveValue(1.5, numberProperty, undefined, mount), 1.5);
});

test("live places reject missing or nonnumeric coordinates", () => {
  for (const lat of ["", null, "abc"]) {
    assert.equal(decodeLivePlaceValue({ lat, lng: 0 }, mount), null);
  }
  assert.equal(decodeLivePlaceValue({ lat: 0, lng: "   " }, mount), null);
});

test("live places convert decimal coordinates to numbers and preserve zero", () => {
  assert.deepEqual(decodeLivePlaceValue({ lat: "48.856614", lng: "2.352222" }, mount), {
    lat: 48.856614, lng: 2.352222, address: "",
  });
  const place = decodeLivePlaceValue({ lat: "48.85661400000000123", lng: 0 }, mount);
  assert.ok(place && Number.isFinite(place.lat) && Math.abs(place.lat - 48.856614) < 1e-12);
  assert.deepEqual(decodeLivePlaceValue({ lat: 0, lng: 0 }, mount), {
    lat: 0, lng: 0, address: "",
  });
});
