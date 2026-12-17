/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SystemAppMenu.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A program's tile menu, drawn only where the desktop can choose how a program opens (OR11):
// "Opens as…" hands main the id and main's own box asks and writes the answer, so no address ever
// leaves the page (OR17). The row says what an app opened from a web address keeps on disk (OR15);
// that is asked when the menu opens, never at launch.
import React from "react";
import { AppWindow, Ellipsis, EyeOff, Globe, X } from "lucide-react";

import { canTellStorage, hideSystemApp, removeFromSystemPath, systemAppStorage, webOpensAs, type SystemApp } from "@/features/marketplace/model/systemApps";
import { formatBytes } from "@/shared/chat/mediaProcessing";
import { MenuItem, PopoverMenu } from "@/shared/ui";

import { chooseHowProgramOpens } from "../model/privateFromProgram";

/** How a program leaves the shelf: one the owner added leaves the path, a system one is hidden. */
export const systemAppLeave = (app: SystemApp) => (app.removable
  ? { label: "Remove from your path", Icon: X, act: () => removeFromSystemPath(app.id) }
  : { label: "Hide from Apps", Icon: EyeOff, act: () => hideSystemApp(app.id, true) });

/** The line under "Opens as…": the site's host and its disk use, or "A program". An address main
 *  did not mint reads as the program, the same rule the opener follows. */
export function opensAsHint(app: SystemApp, bytes: number | null): string {
  const web = webOpensAs(app.opensAs);
  if (!web) return "A program";
  const host = new URL(web.origin).host;
  return bytes === null ? host : `${host} · ${formatBytes(bytes)} on this computer`;
}

/** `onPrivateAdded` re-reads the shelf when main offered a local address to Private apps. */
export const SystemAppMenuRows: React.FC<{ app: SystemApp; bytes: number | null; onClose: () => void; onPrivateAdded?: () => void }> = ({ app, bytes, onClose, onPrivateAdded = () => undefined }) => {
  const leave = systemAppLeave(app);
  const Way = webOpensAs(app.opensAs) ? Globe : AppWindow;
  return (
    <div className="w-[240px] p-1">
      <MenuItem icon={<Way size={16} aria-hidden="true" />} onClick={() => { onClose(); void chooseHowProgramOpens(app.id, onPrivateAdded); }}>
        <span className="block">Opens as…</span>
        <span className="block truncate text-xs text-[var(--osio-fg-muted)]">{opensAsHint(app, bytes)}</span>
      </MenuItem>
      <MenuItem icon={<leave.Icon size={16} aria-hidden="true" />} onClick={() => { onClose(); void leave.act(); }}>
        {leave.label}
      </MenuItem>
    </div>
  );
};

export const SystemAppMenu: React.FC<{ app: SystemApp; onPrivateAdded?: () => void }> = ({ app, onPrivateAdded }) => {
  const [open, setOpen] = React.useState(false);
  const [bytes, setBytes] = React.useState<number | null>(null);
  const anchorRef = React.useRef<HTMLSpanElement>(null);
  const close = React.useCallback(() => setOpen(false), []);
  const toggle = () => {
    if (!open && webOpensAs(app.opensAs) && canTellStorage()) void systemAppStorage(app.id).then(setBytes);
    setOpen(!open);
  };
  return (
    <>
      <span ref={anchorRef} className="absolute right-0 top-0 inline-flex">
        <button type="button" aria-label={`${app.name}: more`} aria-haspopup="menu" aria-expanded={open} title="More" onClick={toggle} className="osio-reveal rounded-md p-1 text-[var(--osio-fg-subtle)] opacity-0 transition-opacity hover:text-[var(--osio-fg-default)] focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100">
          <Ellipsis size={14} aria-hidden="true" />
        </button>
      </span>
      <PopoverMenu anchorRef={anchorRef} open={open} onClose={close} label={app.name} align="end">
        <SystemAppMenuRows app={app} bytes={bytes} onClose={close} onPrivateAdded={onPrivateAdded} />
      </PopoverMenu>
    </>
  );
};
