/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-window-query.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { matchesPropertyFilter } from "../../src/shared/notion-database-sys/src/lib/filter/evaluateFilter.ts";
import type { SchemaProperty } from "../../src/shared/notion-database-sys/src/types/database.ts";
import { planWindowQuery } from "../../src/shared/notion-database-sys/src/store/window/liveWindowQuery.ts";

type Inputs = Parameters<typeof planWindowQuery>[0];
type Condition = Inputs["filters"][number];
const properties = {
  name: { id: "name", type: "title" },
  price: { id: "price", type: "number" },
} as const;
const plain: Inputs = { filters: [], sorts: [], search: "", properties };
function condition(propertyId: string, operator: Condition["operator"], value?: unknown) {
  return { propertyId, operator, value };
}

test("text comparisons escape literal LIKE characters and negate whole clauses", () => {
  const cases: [Condition["operator"], string, unknown][] = [
    ["contains", "50%_off\\", { name: { $ilike: "%50\\%\\_off\\\\%" } }],
    ["not_contains", "a", { $or: [{ name: { $null: true } }, { $not: { name: { $ilike: "%a%" } } }] }],
    ["starts_with", "a", { name: { $ilike: "a%" } }],
    ["ends_with", "a", { name: { $ilike: "%a" } }],
    ["equals", "a", { name: { $ilike: "a" } }],
    ["not_equals", "a", { $or: [{ name: { $null: true } }, { $not: { name: { $ilike: "a" } } }] }],
  ];
  for (const [operator, value, expected] of cases) {
    const plan = planWindowQuery({ ...plain, filters: [condition("name", operator, value)] });
    assert.deepEqual(plan.filter, expected);
    assert.deepEqual(plan.clientSide, []);
  }
});

test("number operators send finite numbers", () => {
  const cases: [Condition["operator"], string][] = [
    ["equals", "$eq"], ["not_equals", "$ne"], ["greater_than", "$gt"],
    ["less_than", "$lt"], ["greater_than_or_equal", "$gte"], ["less_than_or_equal", "$lte"],
  ];
  for (const [operator, op] of cases) {
    const filters = [condition("price", operator, "12.5")];
    const clause = { price: { [op]: 12.5 } };
    // An empty cell is "not equal" to any number in the app; SQL alone would drop it.
    const expected = op === "$ne" ? { $or: [{ price: { $null: true } }, clause] } : clause;
    assert.deepEqual(planWindowQuery({ ...plain, filters }).filter, expected);
  }
});

test("empty, nonempty and checkbox predicates need no value", () => {
  const columns = { ...properties, done: { id: "done", type: "checkbox" } } as const;
  const empty = { $or: [{ name: { $null: true } }, { name: "" }] };
  const missing = { price: { $null: true } };
  const cases: [Condition, unknown][] = [
    [condition("name", "is_empty"), empty],
    [condition("name", "is_not_empty"), { $not: empty }],
    [condition("price", "is_empty"), missing],
    [condition("price", "is_not_empty"), { $not: missing }],
    [condition("done", "is_checked"), { done: true }],
    [condition("done", "is_not_checked"), { done: false }],
  ];
  for (const [filter, expected] of cases) {
    const plan = planWindowQuery({ ...plain, properties: columns, filters: [filter] });
    assert.deepEqual(plan.filter, expected);
    assert.deepEqual(plan.clientSide, []);
  }
});

test("search joins the filter group once and preserves its conjunction", () => {
  const filters = [condition("name", "equals", "A"), condition("price", "greater_than", 2)];
  const input = { ...plain, filters, search: "a_" };
  const terms = [{ name: { $ilike: "A" } }, { price: { $gt: 2 } }];
  const search = { $or: [{ name: { $ilike: "%a\\_%" } }] };
  const plan = planWindowQuery(input);
  assert.deepEqual(plan.filter, { $and: [...terms, search] });
  assert.deepEqual(plan.clientSide, []);
  assert.deepEqual(planWindowQuery({ ...input, filterConjunction: "or" }).filter,
    { $and: [{ $or: terms }, search] });
});

test("plain and equal plans reuse keys while order and filter changes invalidate cursors", () => {
  const base = planWindowQuery(plain);
  assert.equal(base.filter, undefined);
  assert.deepEqual(base.order, []);
  assert.deepEqual(base.clientSide, []);
  assert.equal(base.key, planWindowQuery({ ...plain }).key);
  const sorts = [
    { propertyId: "price", direction: "desc" }, { propertyId: "name", direction: "asc" },
  ] as const;
  const sorted = planWindowQuery({ ...plain, sorts });
  assert.deepEqual(sorted.order, [["price", "desc"], ["name", "asc"]]);
  assert.notEqual(sorted.key, base.key);
  assert.notEqual(sorted.key, planWindowQuery({ ...plain, sorts: [...sorts].reverse() }).key);
  const input = { ...plain, sorts, search: "x" };
  const key = planWindowQuery(input).key;
  assert.notEqual(sorted.key, key);
  assert.equal(key, planWindowQuery({ ...input, sorts: sorts.map(s => ({ ...s })) }).key);
});

test("unsupported columns and values name the property while unfinished filters are ignored", () => {
  for (const type of ["date", "select", "multi_select", "relation", "formula", "id"] as const) {
    const columns = { field: { id: "field", type } };
    const filters = [condition("field", type === "date" ? "is_before" : "equals", "2026-01-01")];
    const plan = planWindowQuery({ ...plain, properties: columns, filters });
    assert.ok(plan.clientSide.some(reason => reason.includes("field")));
  }
  for (const value of ["bad", " ", Infinity, NaN, "1e500"]) {
    const filters = [condition("price", "equals", value)];
    assert.match(planWindowQuery({ ...plain, filters }).clientSide.join(), /price/);
  }
  const filters = [condition("gone", "contains", "x"), condition("price", "contains", "x")];
  const reasons = planWindowQuery({ ...plain, filters }).clientSide;
  assert.match(reasons.join(), /gone/);
  assert.match(reasons.join(), /price/);
  assert.deepEqual(planWindowQuery({ ...plain, filters: [condition("gone", "equals")] }),
    planWindowQuery(plain));
});

test("search looks in stored values, skips unsearchable columns and respects the limits", () => {
  const mixed = {
    name: { id: "name", type: "text" }, born: { id: "born", type: "date" },
    done: { id: "done", type: "checkbox" }, raw: { id: "raw", type: "id" },
    owner: { id: "owner", type: "relation" },
  } as const;
  const found = planWindowQuery({ ...plain, search: "x", properties: mixed });
  assert.deepEqual(found.filter, { $or: [{ name: { $ilike: "%x%" } }, { born: { $ilike: "%x%" } }] });
  assert.deepEqual(found.clientSide, []);
  const none = planWindowQuery({ ...plain, search: "x", properties: { done: mixed.done } });
  assert.match(none.clientSide.join(), /Search/);
  const columns: Record<string, { id: string; type: "text" }> = {};
  for (let i = 0; i < 40; i++) columns[i] = { id: String(i), type: "text" };
  const input = { ...plain, search: "x", properties: columns };
  assert.deepEqual(planWindowQuery(input).clientSide, []);
  columns.extra = { id: "extra", type: "text" };
  assert.ok(planWindowQuery(input).clientSide.length);
  const sorts = Array.from({ length: 9 }, () => ({ propertyId: "name", direction: "asc" as const }));
  assert.match(planWindowQuery({ ...plain, sorts }).clientSide.join(), /name/);
  const filters = Array.from({ length: 16 }, () => condition("name", "is_not_empty"));
  assert.ok(planWindowQuery({ ...plain, filters }).clientSide.length);
});

type Cell = string | null;
type Predicate = { $null: true } | { $eq: string } | { $in: string[] } | { $ilike: string };
type Tree = { $or: Tree[] } | { $not: Tree } | { field: Predicate | "" };

function evaluate(tree: Tree, cell: Cell): boolean | null {
  if ("$or" in tree) {
    const results = tree.$or.map(child => evaluate(child, cell));
    return results.includes(true) || (results.includes(null) ? null : false);
  }
  if ("$not" in tree) {
    const result = evaluate(tree.$not, cell);
    return result === null ? null : !result;
  }
  const op = tree.field;
  if (op !== "" && "$null" in op) return cell === null;
  if (cell === null) return null;
  if (op === "") return cell === "";
  if ("$eq" in op) return cell === op.$eq;
  if ("$in" in op) return op.$in.includes(cell);
  const ascii = (s: string) => s.replace(/[A-Z]/g, c => c.toLowerCase());
  return ascii(cell) === ascii(op.$ilike.replace(/\\(.)/g, "$1"));
}

const cells = [
  null, "", "+", "-", "Done", "DONE", "Open", "open", "a_%", "a12",
  "2026-01-01", "2026-01-01T00:00:00.000Z", "2026-01-02T00:00:00",
];
const absent = { field: { $null: true } };
const empty = { $or: [absent, { field: "" }] };

function checkRows(field: SchemaProperty, filter: Condition, expected: unknown) {
  const plan = planWindowQuery({ ...plain, properties: { field }, filters: [filter] });
  assert.deepEqual(plan.clientSide, []);
  assert.deepEqual(plan.filter, expected);
  assert.deepEqual(
    cells.filter(cell => evaluate(plan.filter as Tree, cell) === true),
    cells.filter(cell => matchesPropertyFilter(cell, filter, field)),
  );
}

test("single and multiple option picks preserve loose equality and NULL under negation", () => {
  const cases: [unknown, unknown][] = [
    ["+", { field: { $eq: "+" } }],
    [["+", "-"], { field: { $in: ["+", "-"] } }],
    ["Done", { field: { $ilike: "Done" } }],
    ["a_%", { field: { $ilike: "a\\_\\%" } }],
    [["Done", "Open"], { $or: [{ field: { $ilike: "Done" } }, { field: { $ilike: "Open" } }] }],
  ];
  for (const type of ["status", "select"] as const) {
    const options = [{ id: "Done", value: "Done", color: "green" }];
    const field = { id: "field", name: "Field", type, options };
    for (const [value, match] of cases) {
      checkRows(field, condition("field", "equals", value), match);
      checkRows(field, condition("field", "not_equals", value), { $or: [absent, { $not: match }] });
    }
  }
});

test("date and option emptiness distinguish NULL and blank from real values", () => {
  for (const type of ["date", "select", "status"] as const) {
    const field = { id: "field", name: "Field", type };
    checkRows(field, condition("field", "is_empty"), empty);
    checkRows(field, condition("field", "is_not_empty"), { $not: empty });
  }
});

function refused(field: Inputs["properties"][string], filter: Condition) {
  const plan = planWindowQuery({ ...plain, properties: { field }, filters: [filter] });
  assert.equal(plan.filter, undefined);
  assert.ok(plan.clientSide.some(reason => reason.includes("field") && reason.includes(filter.operator)));
}

test("a date display preference cannot establish a storage format or time zone", () => {
  const day = "2026-01-01";
  for (const dateIncludeTime of [true, false]) {
    const field = { id: "field", type: "date", dateIncludeTime } as const;
    for (const op of ["equals", "is_before", "is_after", "is_on_or_before", "is_on_or_after"] as const) {
      refused(field, condition("field", op, day));
    }
    refused(field, condition("field", "is_between", { start: day, end: "2026-01-02" }));
    refused(field, condition("field", "is_relative_to_today"));
  }
});

test("unsafe option coercions, aliases and substring operators stay local", () => {
  const field = { id: "field", type: "select" } as const;
  for (const value of ["01", "2026-01-01", "É", "K", ["Done", "1"], false]) {
    refused(field, condition("field", "equals", value));
  }
  refused(field, condition("field", "contains", "Done"));
  const options = [{ id: "d", value: "Done", color: "green" }];
  refused({ ...field, options }, condition("field", "not_equals", "d"));
  checkRows({ ...field, name: "Field", options }, condition("field", "is_empty"), empty);
  const blank = [{ id: "d", value: "", color: "green" }];
  refused({ ...field, options: blank }, condition("field", "is_empty"));
});

test("OR counts the NULL and negation nodes of option lists", () => {
  const field = { id: "field", type: "status" } as const;
  const pick = condition("field", "not_equals", ["Open", "Done"]);
  const filters = Array.from({ length: 10 }, () => pick);
  const input = { ...plain, properties: { field }, filters, filterConjunction: "or" } as const;
  const group = { $or: [{ field: { $ilike: "Open" } }, { field: { $ilike: "Done" } }] };
  const term = { $or: [absent, { $not: group }] };
  assert.deepEqual(planWindowQuery(input).filter, { $or: filters.map(() => term) });
  filters.push(condition("field", "is_empty"));
  assert.deepEqual(planWindowQuery(input).clientSide, []);
  filters.push(condition("field", "equals", "+"));
  assert.deepEqual(planWindowQuery(input).clientSide, ["Filter exceeds 64 nodes"]);
});

test("a derived property has no engine column: search skips it, a sort on it is refused", () => {
  const withPlace = { ...properties, __place: { id: "__place", type: "place" } } as Inputs["properties"];
  const found = planWindowQuery({ ...plain, search: "x", properties: withPlace });
  assert.deepEqual(found.filter, planWindowQuery({ ...plain, search: "x" }).filter);
  assert.deepEqual(found.clientSide, []);
  const sorted = planWindowQuery({ ...plain, properties: withPlace, sorts: [{ propertyId: "__place", direction: "asc" }] });
  assert.match(sorted.clientSide.join(), /Cannot sort __place/);
});

test("search compares a number column whole, and only when the query is a number", () => {
  assert.deepEqual(planWindowQuery({ ...plain, search: "12" }).filter,
    { $or: [{ name: { $ilike: "%12%" } }, { price: { $eq: 12 } }] });
  assert.deepEqual(planWindowQuery({ ...plain, search: "12a" }).filter, { $or: [{ name: { $ilike: "%12a%" } }] });
  const numbersOnly = planWindowQuery({ ...plain, search: "x", properties: { price: properties.price } });
  assert.equal(numbersOnly.filter, undefined);
  assert.match(numbersOnly.clientSide.join(), /Search/);
});
