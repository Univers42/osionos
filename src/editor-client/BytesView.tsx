/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   BytesView.tsx                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A file the editor cannot edit as UTF-8: its bytes in hex or its text in a chosen encoding, both
// read-only, with what the detector decided said in the status bar so a wrong guess is visible and
// one choice away from being corrected.
import React from "react";

import { detectedValue, type Detected } from "../features/ide/vfs/detectContent";
import { ENCODINGS, encodingLabel, type EncodingId } from "../features/ide/vfs/textEncodings";
import { HexView } from "./HexView";

// Loaded on first use: the hex path, and node tests of it, never pull in Monaco.
const ReadOnlyText = React.lazy(() => import("./ReadOnlyText").then((module) => ({ default: module.ReadOnlyText })));

type Mode = { kind: "hex" } | { kind: "text"; encoding: EncodingId };

const BAR_BTN = "inline-flex h-5 shrink-0 items-center rounded-[var(--osio-radius-control)] px-1.5 " +
  "hover:bg-[var(--osio-code-btn-hover)] hover:text-[var(--osio-code-fg)]";
const SELECT = "min-w-0 h-5 rounded-[var(--osio-radius-control)] border border-[var(--osio-code-border)] bg-[var(--osio-code-bg)] text-[var(--osio-code-fg)]";
const BADGE = "shrink-0 rounded-[var(--osio-radius-control)] border border-[var(--osio-code-border)] px-1 leading-4";
const HEX = "hex";

const firstMode = (detected: Detected, startInHex: boolean): Mode =>
  startInHex || detected.kind === "binary" ? { kind: "hex" } : { kind: "text", encoding: detected.encoding };

export const BytesView: React.FC<{
  bytes: Uint8Array;
  detected: Detected;
  rel: string;
  fileKey: string;
  uri: string;
  // Present when the file also opens editable: UTF-8 and "Open as text" go back to that editor.
  onEdit?: () => void;
  startInHex?: boolean;
}> = ({ bytes, detected, rel, fileKey, uri, onEdit, startInHex = false }) => {
  const [mode, setMode] = React.useState<Mode>(() => firstMode(detected, startInHex));
  const selectId = React.useId();
  const name = rel.split("/").at(-1) ?? rel;
  const reopen = (value: string) => {
    if (value === HEX) return setMode({ kind: "hex" });
    if (value === "utf-8" && onEdit) return onEdit();
    return setMode({ kind: "text", encoding: value as EncodingId });
  };
  const asText = () => (onEdit ? onEdit() : setMode({ kind: "text", encoding: detected.kind === "text" ? detected.encoding : "utf-8" }));

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--osio-code-bg)] text-[var(--osio-code-fg)]">
      <div className="min-h-0 flex-1">
        {mode.kind === "hex"
          ? <HexView bytes={bytes} name={name} />
          : <React.Suspense fallback={null}><ReadOnlyText key={mode.encoding} bytes={bytes} encoding={mode.encoding} name={name} fileKey={fileKey} uri={uri} /></React.Suspense>}
      </div>
      {/* One line at any pane width: only the path, the detection and the picker shrink, and the
          picker's visible label gives way below 36rem (the select keeps it as its name). */}
      <div className="@container flex h-6 shrink-0 items-center gap-2 overflow-hidden whitespace-nowrap border-t border-[var(--osio-code-border)] px-3 text-xs text-[var(--osio-code-comment,var(--osio-code-fg))]">
        <span className="min-w-0 flex-1 truncate" title={rel}>{rel}</span>
        <span className="min-w-0 truncate" title={`Detected: ${detectedValue(detected)}`}><span className="sr-only">Detected: </span>{detectedValue(detected)}</span>
        <span role="status" className={BADGE}>Read-only<span className="sr-only">{`: ${mode.kind === "hex" ? "hex" : encodingLabel(mode.encoding)}`}</span></span>
        {mode.kind === "hex"
          ? <button type="button" className={BAR_BTN} onClick={asText}>Open as text</button>
          : <button type="button" className={BAR_BTN} onClick={() => setMode({ kind: "hex" })}>Hex</button>}
        <label htmlFor={selectId} className="shrink-0 @max-xl:sr-only">Reopen with encoding</label>
        <select id={selectId} className={SELECT} value={mode.kind === "hex" ? HEX : mode.encoding} onChange={(event) => reopen(event.target.value)}>
          {ENCODINGS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          <option value={HEX}>Hex</option>
        </select>
      </div>
    </div>
  );
};
