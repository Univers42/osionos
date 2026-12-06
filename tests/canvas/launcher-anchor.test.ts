/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-anchor.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The in-place launcher's grown field (ADR 0012): centred on the top-bar field,
// clear of the menubar, inside the viewport, never narrower than the field.

import assert from "node:assert/strict";
import test from "node:test";

import { anchorBox } from "../../src/widgets/top-bar/model/launcherAnchor.ts";

const field = (left: number, width: number) => ({ left, top: 6, width, height: 28 });

test("grows symmetrically from the field's centre when there is room", () => {
  const box = anchorBox({ field: field(560, 320), viewportWidth: 1440, leftBound: 300 });
  assert.equal(box.width, 680);
  assert.equal(box.left + box.width / 2, 560 + 160);
  assert.equal(box.top, 6 + 14 - 20);
});

test("stops at the menubar and at the viewport edge, then narrows", () => {
  const box = anchorBox({ field: field(400, 300), viewportWidth: 1024, leftBound: 380 });
  assert.equal(box.left, 388);
  assert.equal(box.left + box.width, 1016);
});

test("never narrower than the field it grows from", () => {
  const box = anchorBox({ field: field(100, 700), viewportWidth: 820, leftBound: 0 });
  assert.ok(box.left <= 100 && box.left + box.width >= 800);
});
