/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-column-style.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  mapLiveTable,
  setLiveColumnStyle,
} from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import {
  buildLiveDatabase,
  buildLiveViews,
} from "../../src/shared/notion-database-sys/src/store/live/liveStateBuilder.ts";
import type { LiveTableSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const col = (overrides: Record<string, unknown>) => ({
  native_type: "text",
  normalized_type: "text",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  ...overrides,
}) as LiveTableSchema["columns"][number];

const artists: LiveTableSchema = {
  name: "artists",
  primary_key: ["id"],
  columns: [
    col({ name: "id", nullable: false }),
    col({ name: "name", nullable: false }),
  ],
};

test("live column style preserves friendly defaults and exact engine names", () => {
  try {
    setLiveColumnStyle("friendly");
    const friendlyDatabase = buildLiveDatabase(artists, { dbId: "db", table: "artists" });
    const friendlyViews = buildLiveViews(friendlyDatabase);

    assert.equal(friendlyDatabase.name, "Artists");
    assert.deepEqual(Object.values(friendlyDatabase.properties).map((property) => property.name), ["Id", "Name"]);
    assert.deepEqual(
      friendlyViews["baas:db:artists#table"].visibleProperties,
      ["name", "id"],
    );

    setLiveColumnStyle("exact");
    const exactProperties = mapLiveTable(artists, "db").properties;
    const exactDatabase = buildLiveDatabase(artists, { dbId: "db", table: "artists" });
    const exactViews = buildLiveViews(exactDatabase);

    assert.deepEqual(Object.keys(exactProperties), ["id", "name"]);
    assert.equal(exactProperties.id.name, "id");
    assert.equal(exactProperties.name.name, "name");
    assert.equal(exactDatabase.name, "artists");
    assert.deepEqual(exactViews["baas:db:artists#table"].visibleProperties, ["id", "name"]);

    const snakeCamel: LiveTableSchema = {
      name: "mixed_columns",
      primary_key: ["snake_id"],
      columns: [
        col({ name: "snake_id", nullable: false }),
        col({ name: "camelCase", nullable: false }),
      ],
    };
    const mapped = mapLiveTable(snakeCamel, "db").properties;
    assert.equal(mapped.snake_id.name, "snake_id");
    assert.equal(mapped.camelCase.name, "camelCase");
    assert.equal(buildLiveDatabase(snakeCamel, { dbId: "db", table: "mixed_columns" }).name, "mixed_columns");
  } finally {
    setLiveColumnStyle("friendly");
  }
});
