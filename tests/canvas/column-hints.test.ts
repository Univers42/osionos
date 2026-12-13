/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   column-hints.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import type { Page, SchemaProperty } from "../../src/shared/notion-database-sys/src/component/types.ts";
import {
  HINT_MIN_VALUES, HINT_SAMPLE, hintColumns, noHints,
} from "../../src/shared/notion-database-sys/src/store/live/columnHints.ts";

const amount: SchemaProperty = {
  id: "amount", name: "Amount", type: "text", typeContract: { family: "text", affinity: "text" },
};

function page(value: unknown, index: number): Page {
  return {
    id: String(index), databaseId: "db", properties: { amount: value }, content: [],
    createdAt: "", updatedAt: "", createdBy: "", lastEditedBy: "",
  };
}

function hintFor(name: string, ...values: unknown[]) {
  return hintColumns({ amount: { ...amount, name } }, values.map(page)).get("amount");
}

function hints(...values: unknown[]) {
  return hintColumns({ amount }, values.map(page));
}

const five = (value: string) => Array<string>(HINT_MIN_VALUES).fill(value);

test("the narrowest numeric shape must fit every nonblank string", () => {
  assert.equal(hints(...five("12"), "-3", "0").get("amount"), "integer");
  assert.equal(hints(...five("12"), "12.50").get("amount"), "decimal");
  assert.equal(hints(...five("1999"), "31999").get("amount"), "integer");
  assert.equal(hints(null, "", "  ", ...five("12"), undefined, "2024").get("amount"), "integer");
  assert.equal(hints(...five("-0.125"), "2024").get("amount"), "decimal");
});

test("fewer matching values than the minimum give no hint", () => {
  assert.equal(hints(...Array<string>(HINT_MIN_VALUES - 1).fill("12"), "", null), noHints);
  assert.equal(hints(...five("12")).get("amount"), "integer");
});

test("four digits are a year only when the column name says year", () => {
  const years = five("2019");
  assert.equal(hintFor("Amount", ...years), "integer");
  for (const name of ["Year", "release_year", "releaseYear", "yr", "Année", "año", "Jahr"]) {
    assert.equal(hintFor(name, ...years), "year", name);
  }
  assert.equal(hintFor("lyrics", ...years), "integer");
});

test("a column named like a code gets no hint", () => {
  for (const name of ["Phone", "zip", "postal_code", "customerId", "SKU", "PIN"]) {
    assert.equal(hintFor(name, ...five("12")), undefined, name);
  }
  assert.equal(hintFor("Total", ...five("12")), "integer");
});

test("empty or incompatible samples share the empty map", () => {
  assert.equal(hints(), noHints);
  assert.equal(hints(null, "", "  "), noHints);
  for (const bad of ["007", " 12", "12abc", 12, "1234567890123456", "0.1234567890123456"]) {
    assert.equal(hints(...five("12"), bad), noHints);
  }
});

test("only text properties with a declared text family get hints", () => {
  const legacy: SchemaProperty = { id: amount.id, name: amount.name, type: "text" };
  for (const property of [
    { ...amount, type: "number" }, { ...amount, typeContract: { family: "integer" } }, legacy,
  ] satisfies SchemaProperty[]) {
    assert.equal(hintColumns({ property }, five("12").map(page)), noHints);
  }
});

test("only the first HINT_SAMPLE rows are read", () => {
  const values = Array<string>(HINT_SAMPLE).fill("12");
  values.push("bad");
  assert.equal(hints(...values).get("amount"), "integer");
  values[HINT_SAMPLE - 1] = "bad";
  assert.equal(hints(...values), noHints);
});
