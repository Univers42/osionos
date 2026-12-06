/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WorkspaceSwitcher.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/04/03 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/11 05:03:33 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, FileText, Kanban, LayoutGrid, MessageSquare, PenSquare, Table } from 'lucide-react';
import { IconValueView } from "@osionos/ui/atoms/IconValueView";
import { useUserStore } from '@/features/auth';
import { useWorkspaceInvitesStore } from '@/store/settings';
import { pendingInvitesBadge } from '@/features/settings/people/inviteInboxModel';
import { useClickOutside, useEscapeKey } from '@/shared/ui';
import { createDatabasePageInPrivateWorkspace } from '@/entities/page/model/createDatabasePage';
import type { DatabaseTemplateId } from '@/widgets/database-view/model/databaseTemplateState';
import { chatTab } from '@/widgets/workspace-grid/model/layoutPersist';
import { useWorkspaceLayout } from '@/widgets/workspace-grid/model/workspaceLayout';
import { captureOpenOrigin, openCreatedPage } from '@/widgets/workspace-grid/model/createdPageOpen';

// Lazy + deep path (NOT the auth barrel): the account-switcher popover (~37KB)
// only mounts on click, so it must not be stapled to the warm entry chunk.
const UserSwitcherPanel = lazy(() =>
  import('@/features/auth/ui/UserSwitcherPanel').then((m) => ({ default: m.UserSwitcherPanel })),
);
// The invite decision is opened by the ?invite= boot link or a pending row, so it
// has to have a host even when the switcher menu is closed. Lazy, same reason.
const InviteDecisionDialog = lazy(() =>
  import('@/features/auth/ui/InviteDecisionDialog').then((m) => ({ default: m.InviteDecisionDialog })),
);
import { usePageStore } from '@/store/usePageStore';
import {
  getCollectionEmojiValue,
} from '@/shared/ui/assets/collectionEmoji';
import { useWorkspaceConfigStore, workspaceConfigKey } from '@/shared/config/workspaceConfigStore';

interface Props {
  onNewPage?: () => void;
}

/**
 * The header button at the very top of the sidebar.
 * Shows: [avatar] [workspace name] [compose button] [chevron dropdown]
 * Matches osionos's exact layout: 32px height, 6px radius, 6px margin top, 8px margin inline.
 */
export const WorkspaceSwitcher: React.FC<Props> = ({ onNewPage }) => {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  const persona         = useUserStore(s => s.activePersona());
  const session         = useUserStore(s => s.activeSession());
  const jwt             = useUserStore(s => s.activePageJwt() ?? '');
  const activeWorkspace = useUserStore(s => s.activeWorkspace());
  const workspaceName   = activeWorkspace?.name ?? session?.privateWorkspaces[0]?.name ?? 'My Workspace';
  const addPage         = usePageStore(s => s.addPage);
  const renameWorkspace = useUserStore(s => s.renameWorkspace);
  const activeUserId    = useUserStore(s => s.activeUserId);
  const pendingInvites  = useWorkspaceInvitesStore(s => s.mine.length);
  const fetchMine       = useWorkspaceInvitesStore(s => s.fetchMine);
  const openedInviteId  = useWorkspaceInvitesStore(s => s.openedInviteId);
  const closeInvite     = useWorkspaceInvitesStore(s => s.closeInvite);
  const badge           = pendingInvitesBadge(pendingInvites);

  // Once after sign-in, and again when the menu opens. No polling loop (N26).
  useEffect(() => {
    if (activeUserId) void fetchMine();
  }, [activeUserId, fetchMine]);
  useEffect(() => {
    if (open) void fetchMine();
  }, [open, fetchMine]);
  // Icon precedence: durable workspace config (Settings → Workspace → Icon) → session record.
  const configIcon = useWorkspaceConfigStore(s =>
    activeUserId && activeWorkspace ? s.configs[workspaceConfigKey(activeUserId, activeWorkspace._id)]?.icon : undefined);
  const workspaceIcon = configIcon ?? activeWorkspace?.icon;
  const [renaming, setRenaming] = useState(false);
  const canRename = !!activeWorkspace && activeWorkspace.ownerId === activeUserId;

  function commitRename(value: string) {
    const name = value.trim();
    if (name && activeWorkspace && name !== activeWorkspace.name) void renameWorkspace(activeWorkspace._id, name);
    setRenaming(false);
  }

  const firstWsId = activeWorkspace?._id ?? session?.privateWorkspaces[0]?._id ?? '';

  async function handleNewPage() {
    if (onNewPage) { onNewPage(); return; }
    if (!firstWsId) return;
    const origin = captureOpenOrigin();
    const page = await addPage(firstWsId, 'Untitled', jwt);
    if (page) openCreatedPage({ id: page._id, workspaceId: firstWsId, kind: 'page', title: page.title }, origin);
  }

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  React.useEffect(() => {
    if (open) setAnchorEl(anchorRef.current);
    else setAnchorEl(null);
  }, [open]);

  // Split compose control: the pen makes a page as before, the chevron offers
  // the other things the sidebar can create.
  const [composeOpen, setComposeOpen] = useState(false);
  const composeRef = useRef<HTMLDivElement>(null);
  useClickOutside(composeRef, () => setComposeOpen(false), composeOpen);
  useEscapeKey(() => setComposeOpen(false), composeOpen);

  async function createPageFromCompose() {
    setComposeOpen(false);
    await handleNewPage();
  }

  function createChatFromCompose() {
    setComposeOpen(false);
    useWorkspaceLayout.getState().openTab(chatTab());
  }

  async function createDatabaseFromCompose(template: DatabaseTemplateId) {
    setComposeOpen(false);
    await createDatabasePageInPrivateWorkspace(undefined, { template });
  }

  const composeItems = [
    { id: 'page', label: 'Page', Icon: FileText, run: createPageFromCompose },
    { id: 'chat', label: 'Chat', Icon: MessageSquare, run: createChatFromCompose },
    { id: 'database', label: 'Database', Icon: Table, run: () => createDatabaseFromCompose('table') },
    { id: 'database-board', label: 'Board database', Icon: Kanban, run: () => createDatabaseFromCompose('board') },
    { id: 'database-calendar', label: 'Calendar database', Icon: CalendarDays, run: () => createDatabaseFromCompose('calendar') },
    { id: 'database-gallery', label: 'Gallery database', Icon: LayoutGrid, run: () => createDatabaseFromCompose('gallery') },
  ];

  return (
    <div ref={anchorRef} className="relative mx-2 mt-1.5 mb-1.5">
      <div className="flex items-center h-8 w-full">
        {/* Workspace name (single-click opens switcher; double-click renames) */}
        <div
          role="button"
          tabIndex={0}
          // The 2nd click of a double-click must not toggle: its pointerdown already closed the
          // panel as an outside click, and reopening it steals focus from the rename input.
          onClick={(event) => { if (!renaming && event.detail < 2) setOpen(o => !o); }}
          onKeyDown={(event) => { if (!renaming && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); setOpen(o => !o); } }}
          className={[
            'flex items-center gap-2 flex-1 min-w-0 h-8 px-2 rounded-[6px]',
            'transition-colors duration-(--osio-dur-fast) cursor-pointer select-none',
            open ? 'bg-[var(--osio-bg-muted)]' : 'hover:bg-[var(--osio-bg-hover)]',
          ].join(' ')}
        >
          {/* Avatar (rounded square, like osionos) */}
          <span className="flex items-center justify-center w-[22px] h-[22px] shrink-0 rounded-xs text-base leading-none">
            <IconValueView
              value={workspaceIcon ?? persona?.emoji ?? getCollectionEmojiValue('package')}
              size={18}
            />
          </span>

          {renaming ? (
            <input name="workspace-name"
              autoFocus
              defaultValue={workspaceName}
              aria-label="Workspace name"
              onClick={(event) => event.stopPropagation()}
              onBlur={(event) => commitRename(event.target.value)}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Enter') commitRename((event.target as HTMLInputElement).value);
                else if (event.key === 'Escape') setRenaming(false);
              }}
              className="flex-1 min-w-0 rounded-xs px-1 bg-transparent text-base font-semibold text-[var(--osio-fg-default)] leading-5 outline-none ring-1 ring-[var(--osio-accent)]"
            />
          ) : (
            <span
              onDoubleClick={(event) => { if (canRename) { event.stopPropagation(); setOpen(false); setRenaming(true); } }}
              title={canRename ? 'Double-click to rename' : undefined}
              className="flex-1 text-base font-semibold text-[var(--osio-fg-default)] truncate text-left leading-5"
            >
              {workspaceName}
            </span>
          )}

          {badge && (
            <span
              title={badge.ariaLabel}
              className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--osio-accent)] px-1 text-2xs font-semibold text-[var(--osio-accent-fg)]"
            >
              {/* aria-label on a plain span is not announced; the count reads as the sentence. */}
              <span aria-hidden="true">{badge.count}</span>
              <span className="sr-only">{badge.ariaLabel}</span>
            </span>
          )}
        </div>

        {/* Right-side buttons */}
        <div className="flex items-center gap-0.5 ml-auto">
          {/* New page / compose split control */}
          <div ref={composeRef} className="relative flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleNewPage}
              className={[
                'flex items-center justify-center w-7 h-7 rounded-xs shrink-0',
                'text-[var(--osio-fg-default)] hover:bg-[var(--osio-bg-hover)]',
                'transition-colors duration-(--osio-dur-fast) cursor-pointer',
              ].join(' ')}
              title="New page"
            >
              <PenSquare size={18} />
            </button>
            <button
              type="button"
              aria-label="New…"
              aria-haspopup="menu"
              aria-expanded={composeOpen}
              onClick={() => setComposeOpen(value => !value)}
              className={[
                'flex items-center justify-center w-5 h-7 rounded-xs shrink-0',
                'text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)]',
                'transition-colors duration-(--osio-dur-fast) cursor-pointer',
              ].join(' ')}
              title="New"
            >
              <ChevronDown size={13} />
            </button>
            {composeOpen && (
              <div
                data-testid="compose-menu"
                className="osio-surface-overlay absolute right-0 top-full z-[var(--osio-z-popover)] mt-1 w-52 p-1"
              >
                {composeItems.map(({ id, label, Icon, run }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void run()}
                    className="osio-menu-item"
                    style={{ height: 'var(--osio-control-h-md)' }}
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--osio-fg-muted)]"><Icon size={16} /></span>
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dropdown chevron */}
          <button
            type="button"
            aria-label="More workspace options"
            aria-expanded={open}
            onClick={() => setOpen(o => !o)}
            className={[
              'flex items-center justify-center w-6 h-7 rounded-xs shrink-0',
              'text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)]',
              'transition-all duration-(--osio-dur-fast) cursor-pointer',
            ].join(' ')}
            title="More options"
          >
            <ChevronDown
              size={14}
              className={[
                'transition-transform duration-(--osio-dur-fast)',
                open ? 'rotate-180' : '',
              ].join(' ')}
            />
          </button>
        </div>
      </div>

      {open && (
        <Suspense fallback={null}>
          <UserSwitcherPanel onClose={() => setOpen(false)} anchorElement={anchorEl} />
        </Suspense>
      )}

      {openedInviteId && (
        <Suspense fallback={null}>
          <InviteDecisionDialog key={openedInviteId} inviteId={openedInviteId} onClose={closeInvite} />
        </Suspense>
      )}
    </div>
  );
};
