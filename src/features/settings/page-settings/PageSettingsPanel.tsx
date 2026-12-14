/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PageSettingsPanel.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/22 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/22 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useRef, useState } from 'react';
import { Copy, FileDown, FileText, FileX, Globe, Import, Trash2 } from 'lucide-react';

import { usePageStore } from '@/store/usePageStore';
import { TRANSLATION_LANGUAGES, fontSampleClass, fontSampleStyle, usePageActions } from '@/entities/page';
import { extraPageFont } from '@/shared/config/pageFontCatalog';
import { Button, Dropdown, Toggle } from '@/shared/ui';
import { ConfirmModal } from '../ui/ConfirmModals';
import { EmptyState, Section, SettingRow } from '../ui/settingsKit';
import { runMaybeAsync } from '../model/settingsCalls';

export const PageSettingsPanel = () => {
  // Settings is a tab, and focusing it clears activePage; the page it configures
  // is then the one read last, still in the tree.
  const activePage = usePageStore((state) => state.activePage
    ?? state.recents.find((recent) => recent.kind === 'page' && state.pageById(recent.id))
    ?? null);
  const title = usePageStore((state) => (activePage ? state.pageById(activePage.id)?.title : undefined)) || 'Untitled';
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmTrash, setConfirmTrash] = useState(false);
  const actions = usePageActions(activePage?.id ?? '', activePage?.workspaceId ?? '');
  const extraFont = extraPageFont(actions.config.font);

  if (!activePage) {
    return <EmptyState icon={<FileX size={16} />} title="No page open" hint="Open a page to see its settings." />;
  }

  function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) runMaybeAsync(actions.importFile(file));
  }

  return (
    <>
      <SettingRow title="Page" description={title} />
      <Section title="Style">
        <div className={`grid gap-2 ${extraFont ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
          {(['default', 'serif', 'mono'] as const).map((font) => (
            <Button key={font} glass={false} className={`justify-start ${actions.config.font === font ? 'border-[var(--osio-accent)]' : ''}`} onClick={() => runMaybeAsync(actions.setFont(font))}>
              <span className={`text-base ${fontSampleClass(font)}`}>Ag</span>{font[0].toUpperCase() + font.slice(1)}
            </Button>
          ))}
          {extraFont && (
            <Button aria-pressed data-font={extraFont.id} glass={false} className="justify-start border-accent" onClick={() => runMaybeAsync(actions.setFont(extraFont.id))}>
              <span className="text-base" style={fontSampleStyle(extraFont.id)}>Ag</span>{extraFont.label}
            </Button>
          )}
        </div>
      </Section>
      <Section title="Actions">
        <SettingRow title={<span className="inline-flex items-center gap-2"><Copy size={16} />Copy link</span>} description="Ctrl+Alt+L" action={<Button onClick={() => runMaybeAsync(actions.copyLink())}>Copy</Button>} />
        <SettingRow title={<span className="inline-flex items-center gap-2"><FileText size={16} />Copy page contents</span>} action={<Button onClick={() => runMaybeAsync(actions.copyContents())}>Copy</Button>} />
        <SettingRow title={<span className="inline-flex items-center gap-2"><Copy size={16} />Duplicate</span>} description="Ctrl+D" action={<Button onClick={() => runMaybeAsync(actions.duplicate())}>Duplicate</Button>} />
        <SettingRow title={<span className="inline-flex items-center gap-2"><Trash2 size={16} />Move to Trash</span>} action={<Button tone="danger-subtle" onClick={() => setConfirmTrash(true)}>Move</Button>} />
        <SettingRow title={<span className="inline-flex items-center gap-2"><Globe size={16} />Present</span>} description="Beta · Ctrl+Alt+P" action={<Toggle checked={actions.config.presentationMode} onChange={() => runMaybeAsync(actions.present())} label="Present" />} />
        <SettingRow title={<span className="inline-flex items-center gap-2"><Globe size={16} />Translate</span>} action={<div className="flex gap-2"><Dropdown label="Translate language" value={actions.translateLocale} options={TRANSLATION_LANGUAGES.map((language) => ({ value: language.locale, label: language.label }))} onChange={actions.setTranslateLocale} align="end" width="auto" /><Button onClick={() => runMaybeAsync(actions.translate())}>Translate</Button></div>} />
        <SettingRow title={<span className="inline-flex items-center gap-2"><Import size={16} />Import</span>} action={<><input name="import-file" ref={importInputRef} type="file" accept=".json,.md,.markdown,.txt" className="hidden" onChange={handleImport} /><Button onClick={() => importInputRef.current?.click()}>Import</Button></>} />
        <SettingRow title={<span className="inline-flex items-center gap-2"><FileDown size={16} />Export</span>} action={<Button onClick={() => runMaybeAsync(actions.exportPage())}>Export</Button>} />
      </Section>
      <Section title="Page switches"><SettingRow title="Small text" action={<Toggle checked={actions.config.smallText} onChange={() => runMaybeAsync(actions.toggleSmallText())} label="Small text" />} /><SettingRow title="Full width" action={<Toggle checked={actions.config.fullWidth} onChange={() => runMaybeAsync(actions.toggleFullWidth())} label="Full width" />} /><SettingRow title="Table of contents" action={<Toggle checked={actions.config.showOutline} onChange={() => runMaybeAsync(actions.toggleOutline())} label="Table of contents" />} /><SettingRow title="Page properties" action={<Toggle checked={actions.config.showProperties} onChange={() => runMaybeAsync(actions.toggleProperties())} label="Page properties" />} /><SettingRow title="Lock page" action={<Toggle checked={actions.config.locked} onChange={() => runMaybeAsync(actions.toggleLock())} label="Lock page" />} /></Section>
      <Section title="History & connections">
        <SettingRow title="Updates & analytics" description={`Actions ${actions.config.analytics.actions} · Copies ${actions.config.analytics.copies}`} action={<Button onClick={actions.openAnalytics}>Open</Button>} />
        <SettingRow title="Version history" description={`${actions.versions.length} saved versions`} action={<Button onClick={actions.openVersionHistory}>Open</Button>} />
        <SettingRow title="Notify me" action={<Toggle checked={actions.config.notifications.comments} onChange={() => runMaybeAsync(actions.toggleNotifications())} label="Notify me" />} />
        <SettingRow title="Connections" description={actions.config.connections.length ? actions.config.connections.map((connection) => connection.name).join(', ') : 'None'} action={<Button onClick={() => runMaybeAsync(actions.manageConnections())}>Manage</Button>} />
        <p className="pt-3 text-xs text-[var(--osio-fg-subtle)]">Word count: {actions.wordCount} words · {actions.editedLabel}</p>
      </Section>
      {confirmTrash && (
        <ConfirmModal
          title="Move to Trash"
          message="This page moves to the Trash. You can restore it from there."
          actionLabel="Move to Trash"
          danger
          onConfirm={() => actions.moveToTrash()}
          onClose={() => setConfirmTrash(false)}
        />
      )}
    </>
  );
};
