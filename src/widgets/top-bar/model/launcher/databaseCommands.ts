// groot ADR 0087 B1: "New database" in each starting layout, and "New database in <page>" while
// a page is open. Eager, so the "in <page>" row follows the active tab; the caller supplies the
// open page and the create call (sources.ts), which keeps this file free of stores.

import type { CreateDatabasePageOptions } from "@/entities/page/model/createDatabasePage";
import { DATABASE_TEMPLATES } from "@/widgets/database-view/model/databaseTemplateState";

import type { PaletteCommand } from "../commands";

export interface DatabaseCommandDeps {
  currentPage: () => { id: string; workspaceId: string; title: string } | null;
  create: (options: CreateDatabasePageOptions) => void;
}

const GROUP = "File";

export function databaseCommands(deps: DatabaseCommandDeps): PaletteCommand[] {
  const commands: PaletteCommand[] = DATABASE_TEMPLATES.map(({ id, label }) => ({
    id: `database:new:${id}`,
    label: id === "table" ? "New database" : `New database: ${label}`,
    group: GROUP,
    keywords: ["database", "create", label.toLowerCase()],
    run: () => deps.create({ template: id }),
  }));
  const page = deps.currentPage();
  if (page) {
    commands.push({
      id: "database:new:in-page",
      label: `New database in ${page.title.trim() || "Untitled"}`,
      group: GROUP,
      keywords: ["database", "create", "inline"],
      run: () => deps.create({ template: "table", parent: { id: page.id, workspaceId: page.workspaceId } }),
    });
  }
  return commands;
}
