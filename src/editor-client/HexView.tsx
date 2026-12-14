/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   HexView.tsx                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A file's bytes as a read-only hex grid, the way VS Code's hex editor shows them: only the rows in
// view are in the DOM, so an 8 MiB file is ~20 rows, not half a million. No Monaco here, so the grid
// renders (and is tested) without a browser.
import React from "react";

import {
  asciiOf,
  bytesPerRowFor,
  describeByte,
  hexByte,
  hexOfRange,
  formatOffset,
  nextSelection,
  parseOffset,
  rowCount,
  visibleRows,
} from "../features/ide/model/hexRows";

const ROW_HEIGHT = 20;
const OVERSCAN = 4;
// Before the grid is measured (and in a server render) it shows as many rows as this would hold.
const FIRST_VIEWPORT = 480;
const MUTED = "text-[var(--osio-code-fg-muted,var(--osio-code-fg))]";
const BAR_INPUT = "h-5 w-28 rounded-[var(--osio-radius-control)] border border-[var(--osio-code-border)] bg-[var(--osio-code-bg)] px-1 font-mono text-[var(--osio-code-fg)]";
const BAR_BTN = "inline-flex h-5 shrink-0 items-center rounded-[var(--osio-radius-control)] px-1.5 hover:bg-[var(--osio-code-btn-hover)]";

type Selection = { anchor: number; focus: number };

const inRange = (selection: Selection, offset: number) =>
  offset >= Math.min(selection.anchor, selection.focus) && offset <= Math.max(selection.anchor, selection.focus);

type Viewport = { width: number; height: number };

function useViewport(ref: React.RefObject<HTMLDivElement | null>, initialWidth: number): Viewport {
  const [size, setSize] = React.useState<Viewport>({ width: initialWidth, height: FIRST_VIEWPORT });
  React.useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => setSize({ width: node.clientWidth, height: node.clientHeight || FIRST_VIEWPORT }));
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

type ByteRowProps = { bytes: Uint8Array; row: number; perRow: number; idBase: string; selection: Selection; onPick: (offset: number, extend: boolean) => void };

const ByteRow: React.FC<ByteRowProps> = ({ bytes, row, perRow, idBase, selection, onPick }) => {
  const start = row * perRow;
  const slice = Array.from(bytes.subarray(start, start + perRow));
  const pick = (offset: number) => (event: React.MouseEvent) => onPick(offset, event.shiftKey);
  const tone = (offset: number) => (inRange(selection, offset) ? "bg-[var(--osio-code-selection)] text-[var(--osio-code-fg)]" : "");
  return (
    <div role="row" aria-rowindex={row + 1} className="absolute left-0 flex h-5 items-center gap-4 whitespace-pre px-3" style={{ top: row * ROW_HEIGHT }}>
      <span role="rowheader" className={MUTED}>{formatOffset(start)}</span>
      <span className="flex gap-1">
        {slice.map((byte, index) => (
          <span
            key={index}
            id={`${idBase}-b${start + index}`}
            role="gridcell"
            aria-selected={inRange(selection, start + index)}
            className={`${index === perRow / 2 ? "ml-2 " : ""}cursor-default px-px ${tone(start + index)}`}
            onMouseDown={pick(start + index)}
          >
            {hexByte(byte)}
          </span>
        ))}
      </span>
      <span role="gridcell" aria-label={`Text of row ${formatOffset(start)}`}>
        {slice.map((byte, index) => <span key={index} className={tone(start + index)} onMouseDown={pick(start + index)}>{asciiOf(byte)}</span>)}
      </span>
    </div>
  );
};

// initialWidth is the grid's width before it is measured; 0 (unknown) starts with 16-byte rows.
export const HexView: React.FC<{ bytes: Uint8Array; name: string; initialWidth?: number }> = ({ bytes, name, initialWidth = 0 }) => {
  const gridRef = React.useRef<HTMLDivElement>(null);
  const { width, height: viewport } = useViewport(gridRef, initialWidth);
  const perRow = bytesPerRowFor(width);
  const idBase = React.useId().replace(/:/g, "");
  const [scrollTop, setScrollTop] = React.useState(0);
  const [selection, setSelection] = React.useState<Selection>({ anchor: 0, focus: 0 });
  const [jump, setJump] = React.useState("");
  const [jumpRefused, setJumpRefused] = React.useState(false);
  const total = rowCount(bytes.length, perRow);
  const { first, last } = visibleRows({ scrollTop, viewport, rowHeight: ROW_HEIGHT, total, overscan: OVERSCAN });
  const pageRows = Math.max(1, Math.floor(viewport / ROW_HEIGHT) - 1);

  const reveal = React.useCallback((offset: number) => {
    const node = gridRef.current;
    if (!node) return;
    const top = Math.floor(offset / perRow) * ROW_HEIGHT;
    if (top < node.scrollTop) node.scrollTop = top;
    else if (top + ROW_HEIGHT > node.scrollTop + node.clientHeight) node.scrollTop = top + ROW_HEIGHT - node.clientHeight;
  }, [perRow]);

  // Runs on a new selection and on a resize that changes the row width, which moves every byte to
  // another row.
  React.useEffect(() => reveal(selection.focus), [reveal, selection.focus]);

  const select = (offset: number, extend: boolean) =>
    setSelection((current) => ({ anchor: extend ? current.anchor : offset, focus: offset }));

  const copy = React.useCallback(() => {
    if (bytes.length === 0) return;
    void navigator.clipboard?.writeText(hexOfRange(bytes, selection.anchor, selection.focus)).catch(() => undefined);
  }, [bytes, selection]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
      event.preventDefault();
      copy();
      return;
    }
    const next = bytes.length === 0 ? null : nextSelection(event.key, selection.focus, bytes.length, { row: perRow, pageRows });
    if (next === null) return;
    event.preventDefault();
    select(next, event.shiftKey);
  };

  const goTo = (event: React.FormEvent) => {
    event.preventDefault();
    const offset = parseOffset(jump, bytes.length);
    setJumpRefused(offset === null);
    if (offset === null) return;
    select(offset, false);
    gridRef.current?.focus();
  };

  const count = Math.abs(selection.focus - selection.anchor) + 1;
  const rows: number[] = [];
  for (let row = first; row <= last; row += 1) rows.push(row);

  return (
    <div className="flex h-full min-h-0 flex-col font-mono text-xs">
      <div
        ref={gridRef}
        role="grid"
        aria-label={`Bytes of ${name}, read-only`}
        aria-readonly="true"
        aria-rowcount={total}
        aria-colcount={perRow + 2}
        aria-activedescendant={bytes.length > 0 ? `${idBase}-b${selection.focus}` : undefined}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        className="relative min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-1 focus-visible:ring-[var(--osio-code-caret)]"
      >
        <div style={{ height: total * ROW_HEIGHT }} />
        {rows.map((row) => <ByteRow key={row} bytes={bytes} row={row} perRow={perRow} idBase={idBase} selection={selection} onPick={select} />)}
      </div>
      <div className="@container flex h-7 shrink-0 items-center gap-2 overflow-hidden whitespace-nowrap border-t border-[var(--osio-code-border)] px-3">
        <form onSubmit={goTo} className="flex shrink-0 items-center gap-1">
          <label htmlFor={`${idBase}-goto`} className={`${MUTED} @max-md:sr-only`}>Go to offset</label>
          <input
            id={`${idBase}-goto`}
            value={jump}
            placeholder="0x0"
            aria-invalid={jumpRefused}
            onChange={(event) => { setJump(event.target.value); setJumpRefused(false); }}
            className={BAR_INPUT}
          />
        </form>
        <button type="button" className={BAR_BTN} onClick={copy} disabled={bytes.length === 0} title="Copy the selected bytes as hex (Ctrl+C)">Copy hex</button>
        <span role="status" className="min-w-0 flex-1 truncate">
          {jumpRefused ? `No offset ${jump.trim()} in ${bytes.length} bytes` : bytes.length === 0 ? "0 bytes" : `${describeByte(bytes, selection.focus)}${count > 1 ? ` · ${count} bytes selected` : ""}`}
        </span>
      </div>
    </div>
  );
};
