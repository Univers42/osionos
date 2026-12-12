/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-float-display.test.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*   Created: 2026/12/12 01:41:09 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:41:09 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { setLiveColumnStyle } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import { formatLiveNumber } from "../../src/shared/notion-database-sys/src/utils/format.ts";

beforeEach(t => {
  const localize = Number.prototype.toLocaleString;
  t.mock.method(Number.prototype, "toLocaleString", function (
    this: number, locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions,
  ) {
    return localize.call(this, locales ?? "en-US", options);
  });
});

const examples: readonly [number, string, string][] = [
  [0.1 + 0.2, "0.30000000000000004", "0.3"],
  [1.2345678901234567, "1.2345678901234567", "1.235"],
  [0.0000012345678901234567, "0.0000012345678901234567", "0"],
  [5e-324, "5e-324", "0"],
  [1e-7, "1e-7", "0"],
  [-0, "-0", "-0"],
  [Number.MAX_VALUE, "1.7976931348623157e+308", "179,769,313,486,231,570" + ",000".repeat(97)],
  [1234567.25, "1,234,567.25", "1,234,567.25"],
  [100, "100", "100"],
  [1e21, "1e+21", "1,000,000,000,000,000,000,000"],
];

test("friendly live numbers preserve every digit and group plain decimals", () => {
  for (const [value, expected] of examples) {
    assert.equal(formatLiveNumber(value, true), expected);
    assert.equal(formatLiveNumber(Object.is(value, -0) ? "-0.0" : String(value), true), expected);
  }
});

test("ordinary rows retain default locale rounding and notation", () => {
  for (const [value, , expected] of examples) {
    assert.equal(formatLiveNumber(value, false), expected);
  }
});

test("exact live numbers keep their original string representation", () => {
  try {
    setLiveColumnStyle("exact");
    for (const [value] of examples) assert.equal(formatLiveNumber(value, true), String(value));
    assert.equal(formatLiveNumber("1234.500", true), "1234.500");
  } finally {
    setLiveColumnStyle("friendly");
  }
});

test("2,000 seeded doubles round-trip without adding digits", () => {
  let seed = 0x42c0ffee;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  }
  for (let i = 0; i < 2000; i++) {
    const exponent = i % 2 === 0 ? Math.floor(random() * 601) - 300 : Math.floor(random() * 27) - 6;
    const value = (random() < 0.5 ? -1 : 1) * (1 + 9 * random()) * 10 ** exponent;
    const text = formatLiveNumber(value, true).replaceAll(",", "");
    assert.equal(text, String(value));
    assert.ok(Object.is(Number(text), value), text);
  }
});
