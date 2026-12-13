/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   civil-calendar.test.ts                             :+:      :+:    :+:   */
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
  civilFromDays,
  civilFromSeconds,
  daysFromCivil,
  daysInMonth,
  isValidCivil,
  secondsFromCivil,
  weekdayOf,
} from "../../src/shared/notion-database-sys/src/store/live/civilCalendar.ts";

test("daysFromCivil matches reference epoch offsets", () => {
  assert.equal(daysFromCivil(1970, 1, 1), 0);
  assert.equal(daysFromCivil(1970, 1, 2), 1);
  assert.equal(daysFromCivil(1969, 12, 31), -1);
  assert.equal(daysFromCivil(2000, 3, 1), 11017);
  assert.equal(daysFromCivil(2024, 2, 29), 19782);
  assert.equal(daysFromCivil(0, 1, 1), -719528);
  assert.equal(daysFromCivil(9999, 12, 31), 2932896);
});

test("civilFromDays round-trips every 17th day across 0000..9999", () => {
  for (let d = -719528; d <= 2932896; d += 17) {
    const civil = civilFromDays(d);
    assert.equal(daysFromCivil(civil.year, civil.month, civil.day), d);
    assert.equal(isValidCivil({ ...civil, hour: 0, minute: 0, second: 0 }), true);
  }
});

test("weekdayOf returns Monday=0 through Sunday=6", () => {
  assert.equal(weekdayOf(0), 3);
  assert.equal(weekdayOf(-1), 2);
  assert.equal(weekdayOf(19782), 3);
  assert.equal(weekdayOf(19813), 6);
});

test("daysInMonth handles leap years including year 0", () => {
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(1900, 2), 28);
  assert.equal(daysInMonth(2000, 2), 29);
  assert.equal(daysInMonth(0, 2), 29);
  assert.equal(daysInMonth(2023, 4), 30);
});

test("secondsFromCivil and civilFromSeconds round-trip and floor", () => {
  const s1 = { year: 2023, month: 11, day: 14, hour: 22, minute: 13, second: 20 };
  assert.equal(secondsFromCivil(s1), 1700000000);
  assert.deepEqual(civilFromSeconds(1700000000), s1);

  const s2 = { year: 1969, month: 12, day: 31, hour: 23, minute: 59, second: 59 };
  assert.equal(secondsFromCivil(s2), -1);
  assert.deepEqual(civilFromSeconds(-1), s2);
  assert.deepEqual(civilFromSeconds(-0.5), s2);
});

test("isValidCivil rejects out-of-range dates and times", () => {
  assert.equal(
    isValidCivil({ year: 2023, month: 2, day: 29, hour: 0, minute: 0, second: 0 }),
    false,
  );
  assert.equal(
    isValidCivil({ year: 2024, month: 13, day: 1, hour: 0, minute: 0, second: 0 }),
    false,
  );
  assert.equal(
    isValidCivil({ year: 2024, month: 1, day: 1, hour: 24, minute: 0, second: 0 }),
    false,
  );
  assert.equal(
    isValidCivil({ year: 10000, month: 1, day: 1, hour: 0, minute: 0, second: 0 }),
    false,
  );
});
