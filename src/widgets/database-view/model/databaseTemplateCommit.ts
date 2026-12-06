// groot ADR 0087 B1: registers a new database and commits its template state BEFORE the page
// opens, so the first render finds the laid-out view (withRequestedDatabase leaves a known
// database with a view alone). Reached only through a dynamic import, like
// templateDatabaseInstantiate.ts, to keep the known-database store out of the warm chunk.

import type { DatabaseReference } from "@/store/useDatabaseStore";
import { useDatabaseStore } from "@/store/useDatabaseStore";
import { isKnownDatabaseWritable, useKnownDatabaseStateStore, whenKnownDatabaseReady } from "./knownDatabaseState";
import { KnownDatabaseReadOnlyError } from "./knownDatabaseReadOnlyError";
import { databaseTemplateState, type DatabaseTemplateId } from "./databaseTemplateState";

/** Throws KnownDatabaseReadOnlyError before anything is registered when the store refuses writes. */
export async function createTemplateDatabase(template: DatabaseTemplateId, name: string): Promise<DatabaseReference> {
  await whenKnownDatabaseReady();
  if (!isKnownDatabaseWritable()) throw new KnownDatabaseReadOnlyError();
  const reference = useDatabaseStore.getState().createInlineDatabase(name);
  const fresh = databaseTemplateState(template, { ...reference, name });
  const store = useKnownDatabaseStateStore.getState();
  const { state } = store;
  store.replaceState({
    ...state,
    databases: { ...state.databases, ...fresh.databases },
    pages: { ...state.pages, ...fresh.pages },
    views: { ...state.views, ...fresh.views },
  });
  return reference;
}
