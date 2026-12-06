import { useUserStore } from '@/features/auth';
import { notifyTemplateFailure } from '@/store/pageCreateFeedback';
import { useDatabaseStore, type DatabaseReference } from '@/store/useDatabaseStore';
import { usePageStore } from '@/store/usePageStore';
import type { DatabaseTemplateId } from '@/widgets/database-view/model/databaseTemplateState';
import { rememberDatabaseWorkspace } from '@/widgets/database-view/model/objectDatabaseWorkspaces';
import { captureOpenOrigin, openCreatedPage } from '@/widgets/workspace-grid/model/createdPageOpen';

export interface CreateDatabasePageOptions {
  /** Starting layout; "table" (the default) keeps the plain synchronous path. */
  template?: DatabaseTemplateId;
  /** Create inside this page instead of at the top of the private workspace. */
  parent?: { id: string; workspaceId: string };
}

/** Registers the database; a laid-out template commits its state first (dynamic import keeps it off the warm chunk). */
async function registerDatabase(title: string, template: DatabaseTemplateId): Promise<DatabaseReference | null> {
  if (template === 'table') return useDatabaseStore.getState().createInlineDatabase(title);
  try {
    const { createTemplateDatabase } = await import('@/widgets/database-view/model/databaseTemplateCommit');
    return await createTemplateDatabase(template, title);
  } catch (err) {
    return notifyTemplateFailure(err);
  }
}

/**
 * The one path that creates a full-page database: the slash menu, the sidebar compose menu
 * and the launcher all land here, so a database always gets its store entry, its workspace
 * binding and its open tab.
 */
export async function createDatabasePageInPrivateWorkspace(
  title = 'Untitled database',
  options: CreateDatabasePageOptions = {},
): Promise<{ id: string } | null> {
  const session = useUserStore.getState().activeSession();
  const workspaceId = options.parent?.workspaceId ?? session?.privateWorkspaces[0]?._id;
  if (!workspaceId) return null;

  const jwt = session?.accessToken ?? '';
  const databaseReference = await registerDatabase(title, options.template ?? 'table');
  if (!databaseReference) return null;
  rememberDatabaseWorkspace(databaseReference.databaseId, workspaceId);
  const origin = captureOpenOrigin();
  const page = await usePageStore
    .getState()
    .addDatabasePage(workspaceId, title, jwt, databaseReference.databaseId, options.parent?.id);

  if (!page) return null;

  openCreatedPage({
    id: page._id,
    workspaceId,
    kind: 'database',
    title: page.title,
    icon: page.icon,
    databaseId: page.databaseId ?? databaseReference.databaseId,
  }, origin);

  return { id: page._id };
}
