/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LibraryPanel.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/22 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/22 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from 'react';
import { FileText, Image as ImageIcon, Inbox, Trash2, Upload } from 'lucide-react';

import { useUserStore } from '@/features/auth';
import { useAssetLibraryStore, type AccountAsset } from '@/shared/config/assetLibraryStore';
import { libraryCounts, libraryEntries, mediaLinkProps, type LibraryEntry } from '@/shared/lib/media/libraryEntries';
import { MEDIA_KINDS, type MediaKind } from '@/shared/lib/media/mediaKinds';
import { removeMediaWithUndo } from '@/shared/lib/media/mediaRemoval';
import { Button, IconButton } from '@/shared/ui';
import { ConfirmModal } from '../ui/ConfirmModals';
import { DataTable, EmptyState, MiniTabs, Section } from '../ui/settingsKit';
import { formatBytes } from '../model/settingsFiles';
import { keepInLibrary } from '../model/keepInLibrary';
import { useLibraryMedia } from './useLibraryMedia';

const EMPTY_ASSETS: AccountAsset[] = [];
const ALL = 'All';

function EntryPreview({ entry }: Readonly<{ entry: LibraryEntry }>) {
  if (entry.kind === 'image') return <img src={entry.href} alt="" loading="lazy" className="h-10 w-14 rounded-xs object-cover" />;
  return <span className="flex h-10 w-14 items-center justify-center rounded-xs bg-[var(--osio-bg-subtle)]"><FileText size={16} /></span>;
}

export const LibraryPanel = () => {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const activeUserId = useUserStore((s) => s.activeUserId) || 'anonymous';
  const assets = useAssetLibraryStore((s) => s.assetsByUser[activeUserId] ?? EMPTY_ASSETS);
  const removeAsset = useAssetLibraryStore((s) => s.removeAsset);
  const media = useLibraryMedia(activeUserId);
  const [removing, setRemoving] = React.useState<AccountAsset | null>(null);
  const [tab, setTab] = React.useState(ALL);
  const [hidden, setHidden] = React.useState<readonly string[]>([]);

  const entries = React.useMemo(() => libraryEntries(media.items.filter((item) => !hidden.includes(item.url)), assets), [media.items, assets, hidden]);
  const counts = libraryCounts(entries);
  const activeKind = MEDIA_KINDS.find((spec) => spec.label === tab)?.kind as MediaKind | undefined;
  const shown = activeKind ? entries.filter((entry) => entry.kind === activeKind) : entries;
  const images = entries.filter((entry) => entry.kind === 'image');
  const tabs = [{ label: ALL, count: counts.all }, ...MEDIA_KINDS.map((spec) => ({ label: spec.label, count: counts[spec.kind] }))];

  function removeOnline(entry: LibraryEntry) {
    const setHiddenTo = (on: boolean) => setHidden((current) => (on ? [...current, entry.id] : current.filter((id) => id !== entry.id)));
    removeMediaWithUndo({ url: entry.id, name: entry.name }, { hide: () => setHiddenTo(true), restore: () => setHiddenTo(false) });
  }

  async function handleLibraryUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const uploads = Array.from(event.target.files ?? []);
    event.target.value = '';
    let sent = false;
    for (const file of uploads) sent = (await keepInLibrary(activeUserId, file)) === 'bridge' || sent;
    if (sent) await media.reload();
  }

  const rows = shown.map((entry) => [
    <div key={entry.id} className="flex min-w-0 items-center gap-3">
      <EntryPreview entry={entry} />
      <div className="min-w-0">
        <a {...mediaLinkProps(entry)} className="block truncate font-medium hover:underline">{entry.name}</a>
        <div className="truncate text-xs text-[var(--osio-fg-muted)]">{entry.mimeType || entry.local?.origin}</div>
      </div>
    </div>,
    MEDIA_KINDS.find((spec) => spec.kind === entry.kind)?.label ?? entry.kind,
    entry.local ? formatBytes(entry.size) : formatBytes(entry.size || undefined),
    <IconButton key={`${entry.id}-remove`} label={entry.local ? 'Remove asset' : 'Remove file'} onClick={() => (entry.local ? setRemoving(entry.local) : removeOnline(entry))}><Trash2 size={16} /></IconButton>,
  ]);

  return (
    <>
      <Section title="Account imports">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MiniTabs active={tab} onChange={setTab} tabs={tabs} />
          <div>
            <input name="library-file" ref={fileInputRef} type="file" multiple className="hidden" onChange={handleLibraryUpload} />
            <Button onClick={() => fileInputRef.current?.click()}><Upload size={16} /> Add import</Button>
          </div>
        </div>
        {media.status === 'error' && <p role="status" className="mt-3 text-xs text-osio-fg-muted">Files kept online could not be listed. Files on this device are shown.</p>}
        {shown.length > 0 ? (
          <DataTable className="mt-4" headers={['Asset', 'Type', 'Size', '']} rows={rows} />
        ) : (
          <EmptyState className="mt-4" icon={<Inbox size={16} />} title="No imported assets yet" hint="Use Add import to keep files here." />
        )}
        {media.hasMore && <Button className="mt-3" onClick={() => void media.loadMore()}>Load more</Button>}
      </Section>
      <Section title="Photos">
        {images.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {images.map((entry) => (
              <a key={entry.id} {...mediaLinkProps(entry)} className="overflow-hidden rounded-lg border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)]">
                <img src={entry.href} alt="" loading="lazy" className="h-28 w-full object-cover" />
                <div className="truncate px-3 py-2 text-xs font-medium text-[var(--osio-fg-default)]">{entry.name}</div>
              </a>
            ))}
          </div>
        ) : (
          <EmptyState icon={<ImageIcon size={16} />} title="No photos yet" hint="Images you add above show up here." />
        )}
      </Section>
      {removing && <ConfirmModal title="Remove asset" message={`Remove ${removing.name} from your library? Pages that already use it keep their own copy.`} actionLabel="Remove" danger onConfirm={() => removeAsset(activeUserId, removing.id)} onClose={() => setRemoving(null)} />}
    </>
  );
};
