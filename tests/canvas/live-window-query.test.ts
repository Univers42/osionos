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
  const search = { $or: [{ name: { $ilike: "%a\\_%" } }, { price: { $ilike: "%a\\_%" } }] };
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
