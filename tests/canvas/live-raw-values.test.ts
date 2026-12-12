/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-raw-values.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 01:11:22 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:11:22 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { decodeLiveValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import { setLiveColumnStyle } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import { formatLiveNumber } from "../../src/shared/notion-database-sys/src/utils/format.ts";

const MOUNT = { dbId: "db-1", table: "episodes" };
const numberProperty = { id: "air_date", name: "air_date", type: "number" } as Parameters<typeof decodeLiveValue>[1];

test("number properties preserve raw text and numeric coercion", () => {
  assert.equal(decodeLiveValue("2002-01-21", numberProperty, undefined, MOUNT), "2002-01-21");
  assert.equal(decodeLiveValue("42", numberProperty, undefined, MOUNT), 42);
  assert.equal(decodeLiveValue(42, numberProperty, undefined, MOUNT), 42);
  // '' is engine data distinct from NULL — it must survive the decode (nullempty).
  assert.equal(decodeLiveValue("", numberProperty, undefined, MOUNT), "");
  assert.equal(decodeLiveValue(null, numberProperty, undefined, MOUNT), null);
});

test("live exact numbers print raw digits and strings stay verbatim", () => {
  try {
    setLiveColumnStyle("exact");
    assert.equal(formatLiveNumber(1899, true), "1899");
    assert.equal(formatLiveNumber(1234567.5, true), "1234567.5");
    assert.equal(formatLiveNumber("2002-01-21", true), "2002-01-21");

    setLiveColumnStyle("friendly");
    assert.equal(formatLiveNumber(1899, true), (1899).toLocaleString());
    assert.equal(formatLiveNumber(1234567.5, true), (1234567.5).toLocaleString());

    setLiveColumnStyle("exact");
    assert.equal(formatLiveNumber(1899, false), (1899).toLocaleString());
  } finally {
    setLiveColumnStyle("friendly");
  }
});
