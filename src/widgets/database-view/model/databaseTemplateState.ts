// groot ADR 0087 B1: the starting layouts "New database" offers. Pure: the caller owns the
// ids and commits the state (databaseTemplateCommit.ts). The view keeps the registry's view
// id whatever its type, because the sidebar and the opened tab address the database by it.

import type { NotionState } from "@notion-db/object-database";

export type DatabaseTemplateId = "table" | "board" | "calendar" | "gallery";

export const DATABASE_TEMPLATES: readonly { id: DatabaseTemplateId; label: string }[] = [
  { id: "table", label: "Table" },
  { id: "board", label: "Board" },
  { id: "calendar", label: "Calendar" },
  { id: "gallery", label: "Gallery" },
];

export interface DatabaseTemplateIds {
  databaseId: string;
  viewId: string;
  name: string;
}

type Database = NotionState["databases"][string];
type View = NotionState["views"][string];
type Properties = Database["properties"];

const STATUS_OPTIONS = [
  { id: "not-started", value: "Not started", color: "bg-surface-muted text-ink-strong" },
  { id: "in-progress", value: "In progress", color: "bg-accent-subtle text-accent-text-bold" },
  { id: "done", value: "Done", color: "bg-success-surface-medium text-success-text-tag" },
];

/** The properties and view settings each template adds to the title column. */
function templateShape(template: DatabaseTemplateId, databaseId: string): { properties: Properties; view: Partial<View> } {
  const statusId = `${databaseId}-status`;
  const dateId = `${databaseId}-date`;
  switch (template) {
    case "board":
      return {
        properties: { [statusId]: { id: statusId, name: "Status", type: "select", options: STATUS_OPTIONS } },
        view: { grouping: { propertyId: statusId }, settings: { colorColumns: true, cardSize: "medium" } },
      };
    case "calendar":
      return {
        properties: { [dateId]: { id: dateId, name: "Date", type: "date" } },
        view: { settings: { showWeekends: true, showCalendarAs: "month", showCalendarBy: dateId } },
      };
    case "gallery":
      return { properties: {}, view: { settings: { cardSize: "medium", cardPreview: "none", showPageIcon: true } } };
    case "table":
      return { properties: {}, view: { settings: {} } };
  }
}

/** One database, one view and one empty row, laid out as `template`. */
export function databaseTemplateState(template: DatabaseTemplateId, ids: DatabaseTemplateIds): NotionState {
  const { databaseId, viewId } = ids;
  const titlePropertyId = `${databaseId}-title`;
  const rowId = `${databaseId}-row-1`;
  const shape = templateShape(template, databaseId);
  const properties: Properties = { [titlePropertyId]: { id: titlePropertyId, name: "Name", type: "title" }, ...shape.properties };
  const label = DATABASE_TEMPLATES.find((entry) => entry.id === template)?.label ?? "Table";
  const now = new Date().toISOString();
  return {
    databases: {
      [databaseId]: { id: databaseId, name: ids.name.trim() || "Untitled database", icon: "📋", titlePropertyId, properties },
    },
    pages: {
      [rowId]: {
        id: rowId, databaseId, properties: { [titlePropertyId]: "" }, content: [],
        createdAt: now, updatedAt: now, createdBy: "You", lastEditedBy: "You",
      },
    },
    views: {
      [viewId]: {
        id: viewId, databaseId, name: label, type: template, filters: [], filterConjunction: "and", sorts: [],
        visibleProperties: Object.keys(properties), settings: {}, ...shape.view,
      },
    },
  };
}
