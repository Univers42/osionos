/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   DockTabStrip.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The row of stacked LinkedIn-style chat tabs, left of the dock panel. The AI
 * panel (when open) stacks first; then each open conversation. State is read
 * from useDockStore so the strip stays in sync with the panel's open actions.
 *
 * The AI panel shows only when the app can answer: with no AI service
 * configured there is no tab, not a dead one.
 */

import React from 'react';

import { isAiConfigured } from '@/features/ai/api/aiClient';
import { useDockStore } from '../model/useDockStore';
import { aiDockTabVisible } from '../model/aiDockModel';
import { AiDockPanel } from './AiDockPanel';
import { DockChatTab } from './DockChatTab';

export const DockTabStrip: React.FC = () => {
  const openTabs = useDockStore((s) => s.openTabs);
  const minimized = useDockStore((s) => s.minimized);
  const focusedId = useDockStore((s) => s.focusedId);
  const aiOpen = useDockStore((s) => s.aiOpen);
  const focusTab = useDockStore((s) => s.focusTab);
  const minimizeTab = useDockStore((s) => s.minimizeTab);
  const closeTab = useDockStore((s) => s.closeTab);
  const toggleAi = useDockStore((s) => s.toggleAi);

  const aiVisible = aiDockTabVisible(isAiConfigured());
  if (!aiVisible && !aiOpen && openTabs.length === 0) return null;

  // min-w-0: on a phone the open chats and the launcher share the 100vw dock; without it the
  // strip keeps every chat's full 19rem and pushes the dock past the edge. Below 768px each
  // chat keeps its width (shrink-0) and the strip scrolls sideways, snapping one chat into
  // view: shrinking them instead left a 73px column wrapping one word per line.
  return (
    <div className="flex min-w-0 items-end gap-[var(--osio-space-3)] max-md:snap-x max-md:snap-mandatory max-md:overflow-x-auto max-md:[&>*]:shrink-0 max-md:[&>*]:snap-end">
      {aiOpen && aiVisible && <AiDockPanel onClose={toggleAi} />}
      {openTabs.map((tab) => (
        <DockChatTab
          key={tab.channelId}
          tab={tab}
          focused={focusedId === tab.channelId}
          minimized={minimized.has(tab.channelId)}
          onFocus={() => focusTab(tab.channelId)}
          onMinimize={() => minimizeTab(tab.channelId)}
          onClose={() => closeTab(tab.channelId)}
        />
      ))}
    </div>
  );
};
