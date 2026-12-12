/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-decode.bench.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  decodeWindowResponse,
  type WindowResponse,
} from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';
import { defineBench } from './harness.ts';

function buildMixedBlockJson(): string {
  const cols = Array.from({ length: 32 }, (_, c) => ({
    name: `col_${c}`,
    type: c < 4 ? 'bigint' : c < 8 ? 'float' : c < 12 ? 'date' : 'text',
  }));
  const rows = Array.from({ length: 256 }, (_, r) =>
    Array.from({ length: 32 }, (__, c) => {
      if (c < 4) return String(9_000_000_000_000_000_000n + BigInt(r * 32 + c));
      if (c < 8) return r * 0.125 + c;
      if (c < 12) return '2026-12-12';
      if (c === 12 && r % 10 === 0) return null;
      return `cell_value_${r}_${c}_payload`;
    }),
  );
  const payload: WindowResponse = {
    cols,
    rows,
    tags: [
      [1, 4, 'nan'],
      [12, 15, 'trunc:4096'],
    ],
    first_key: 'cursor:0',
    last_key: 'cursor:255',
    has_more: true,
    count: { n: 10_000_000, exact: false },
  };
  return JSON.stringify(payload);
}

// Budget B1 (DESIGN.md §3): JSON.parse + decode of one 256 x 32 mixed block <= 4 ms p99 (1.5 ms p50).
export const bench = defineBench('window decode (B1)', [
  {
    name: 'JSON.parse + decodeWindowResponse (256 x 32 mixed block)',
    budgetNs: 4_000_000,
    setup: () => {
      const wireJson = buildMixedBlockJson();
      return () => decodeWindowResponse(JSON.parse(wireJson) as WindowResponse);
    },
  },
]);
