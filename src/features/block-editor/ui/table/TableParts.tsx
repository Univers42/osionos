/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   TableParts.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/02 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/02 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useCallback, useLayoutEffect, useRef } from "react";
import { GripVertical } from "lucide-react";

import type { TableBlockConfig, TableBlockPadding, TableBlockTextAlign } from "@/entities/block";
import { getTableAlignmentClassName, getTablePaddingClassName } from "@/entities/block/model/tableBlocks";
import { resolveInternalPageLinkTitle } from "@/entities/page/model/resolveInternalPageLinkTitle";
import { usePageStore } from "@/store/usePageStore";
import { parseInlineMarkdown } from "@osionos/markdown-engine";
import { resolveVariableInActivePage, useVariablesVersion } from "@/features/variables/ui/VariableChip";
import { normalizeInlineLinkHref } from "@osionos/markdown-engine/inline";
import type { CellCommit, CellFocusHandler, CellKeyHandler } from "./tableTypes";
import { openContentLink, paneIdOf } from "@/widgets/workspace-grid/model/openContentLink";

const CELL_PROPS = {
  contentEditable: "plaintext-only",
  suppressContentEditableWarning: true,
  role: "textbox",
  // -1 keeps cells out of the Tab order so Tab lands on the grid (navigate
  // mode); programmatic .focus() for edit mode still works.
  tabIndex: -1,
  "aria-multiline": true,
} satisfies React.HTMLAttributes<HTMLDivElement>;

interface TableDataRowProps {
  row: string[];
  rowIndex: number;
  columnCount: number;
  config: TableBlockConfig;
  textStyle?: React.CSSProperties;
  selectedCell: string | null;
  commitHandlers: CellCommit[];
  onColumnResize: (event: React.PointerEvent, columnIndex: number) => void;
  onRowResize: (event: React.PointerEvent, rowIndex: number) => void;
  onRowDragStart: (event: React.PointerEvent, rowIndex: number) => void;
  onRowMenuKey: (rowIndex: number, x: number, y: number) => void;
  onCellKeyDown: CellKeyHandler;
  onCellFocus: CellFocusHandler;
}

export const TableDataRow = React.memo(function TableDataRow({ row, rowIndex, columnCount, config, textStyle, selectedCell, commitHandlers, onColumnResize, onRowResize, onRowDragStart, onRowMenuKey, onCellKeyDown, onCellFocus }: Readonly<TableDataRowProps>) {
  const height = config.rowHeights?.[rowIndex];
  const rowStyle: React.CSSProperties = { height: toCssSize(height) };
  return <tr className={`group/row ${getRowClassName(rowIndex, config)}`} style={rowStyle}>{Array.from({ length: columnCount }, (_, columnIndex) => {
    const alignment = config.columnAlignments?.[columnIndex] ?? null;
    const isHeader = (config.headerRow !== false && rowIndex === 0) || (config.headerColumn === true && columnIndex === 0);
    const cellId = `${rowIndex}:${columnIndex}`;
    return (
      <td key={getCellKey(rowIndex, columnIndex)} id={`tcell-${rowIndex}-${columnIndex}`} role="gridcell" aria-selected={selectedCell === cellId ? "true" : undefined} aria-rowindex={rowIndex + 1} aria-colindex={columnIndex + 1} data-table-cell={cellId} className={`${getCellFrameClassName(config, alignment, rowIndex, columnIndex)}${selectedCell === cellId ? " z-[var(--osio-z-raised)] bg-[var(--osio-bg-muted)] outline outline-2 -outline-offset-1 outline-[var(--osio-accent)]" : ""}`} style={textStyle}>
        <EditableTableCell cellId={cellId} initialValue={row[columnIndex] ?? ""} rowIndex={rowIndex} columnIndex={columnIndex} alignment={alignment} onCommit={commitHandlers[columnIndex]} isHeader={isHeader} onKeyDown={onCellKeyDown} onFocus={onCellFocus} />
        {rowIndex === 0 ? <ColumnResizeDivider columnIndex={columnIndex} onPointerDown={onColumnResize} /> : null}
        {columnIndex === 0 ? <RowResizeDivider rowIndex={rowIndex} onPointerDown={onRowResize} /> : null}
        {columnIndex === 0 ? <RowDragHandle rowIndex={rowIndex} onPointerDown={onRowDragStart} onMenuKey={onRowMenuKey} /> : null}
      </td>
    );
  })}</tr>;
});

function RowDragHandle({ rowIndex, onPointerDown, onMenuKey }: Readonly<{ rowIndex: number; onPointerDown: (event: React.PointerEvent, rowIndex: number) => void; onMenuKey: (rowIndex: number, x: number, y: number) => void }>) {
  // Pointer-drag is handled in onPointerDown; a keyboard activation (Enter/Space
  // -> click with detail 0) opens the actions menu anchored to the grip.
  return (
    <button
      type="button"
      data-table-handle
      aria-haspopup="menu"
      aria-label={`Row ${rowIndex + 1} options — drag to reorder`}
      onPointerDown={(event) => onPointerDown(event, rowIndex)}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); const rect = event.currentTarget.getBoundingClientRect(); onMenuKey(rowIndex, rect.right + 4, rect.top); } }}
      className="absolute left-0.5 top-1/2 z-[var(--osio-z-raised)] pointer-events-none group-hover/table:pointer-events-auto focus-visible:pointer-events-auto flex h-6 w-6 min-h-[24px] min-w-[24px] -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-md bg-[var(--osio-bg-surface)]/90 text-[var(--osio-fg-muted)] osio-reveal opacity-0 shadow-[var(--osio-shadow-sm)] transition-opacity hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)] group-hover/table:opacity-50 group-hover/row:opacity-100 active:cursor-grabbing"
    >
      <GripVertical size={14} />
    </button>
  );
}

interface EditableTableCellProps {
  cellId: string;
  initialValue: string;
  rowIndex: number;
  columnIndex: number;
  alignment: TableBlockTextAlign;
  onCommit: CellCommit;
  isHeader: boolean;
  onKeyDown: CellKeyHandler;
  onFocus: CellFocusHandler;
}

const INTERNAL_PAGE_LINK_PREFIX = "page://";

function getInternalPageIdFromHref(href: string): string | null {
  return href.startsWith(INTERNAL_PAGE_LINK_PREFIX)
    ? href.slice(INTERNAL_PAGE_LINK_PREFIX.length)
    : null;
}

interface NavigablePage {
  _id: string;
  workspaceId: string;
  databaseId?: string | null;
  title: string;
  icon?: string | null;
}

function openPageById(pageId: string | null | undefined): boolean {
  if (!pageId) return false;
  const page = usePageStore.getState().pageById(pageId) as NavigablePage | null;
  if (!page) return false;
  usePageStore.getState().openPage({
    id: page._id,
    workspaceId: page.workspaceId,
    kind: page.databaseId ? "database" : "page",
    title: page.title,
    icon: page.icon ?? undefined,
    databaseId: page.databaseId,
  });
  return true;
}

function renderCellHtml(value: string): string {
  if (!value) return "";
  return parseInlineMarkdown(value, {
    editorChrome: true,
    externalLinks: true,
    resolveInternalLinkTitle: resolveInternalPageLinkTitle,
    resolveVariable: resolveVariableInActivePage,
  });
}

const EditableTableCell = React.memo(function EditableTableCell({ cellId, initialValue, rowIndex, columnIndex, alignment, onCommit, isHeader, onKeyDown, onFocus }: Readonly<EditableTableCellProps>) {
  const cellRef = useRef<HTMLDivElement | null>(null);
  const initialValueRef = useRef(initialValue);
  const variablesVersion = useVariablesVersion(initialValue);

  useLayoutEffect(() => {
    initialValueRef.current = initialValue;
    const node = cellRef.current;
    if (!node || document.activeElement === node) return;
    const targetHtml = renderCellHtml(initialValue);
    if (node.innerHTML !== targetHtml) {
      node.innerHTML = targetHtml;
    }
  }, [cellId, initialValue, variablesVersion]);

  // Event-time read of the uncontrolled contentEditable (onBlur/keydown —
  // never during render); the analyzer cannot prove call sites.
  const commitFromNode = useCallback((flush = false) => onCommit(cellRef.current?.textContent ?? "", flush), [onCommit]);

  const handleFocus = useCallback(() => {
    onFocus(cellId);
    const node = cellRef.current;
    if (node && node.firstElementChild !== null) {
      node.textContent = initialValueRef.current;
      const selection = globalThis.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(node);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }, [cellId, onFocus]);

  const handleBlur = useCallback(() => {
    commitFromNode(true);
    const node = cellRef.current;
    if (node) {
      const text = node.textContent ?? "";
      node.innerHTML = renderCellHtml(text);
    }
  }, [commitFromNode]);

  const handleMouseDown = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (event.metaKey || event.ctrlKey) {
      return;
    }
    const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
    if (anchor) {
      const href = anchor.getAttribute("href");
      if (href) {
        const normalizedHref = normalizeInlineLinkHref(href);
        const internalPageId = getInternalPageIdFromHref(normalizedHref);
        if (internalPageId) {
          if (openPageById(internalPageId)) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
        }
        event.preventDefault();
        event.stopPropagation();
        openContentLink(normalizedHref, event, paneIdOf(anchor));
        return;
      }
    }
    const mention = target.closest(".page-mention-placeholder") as HTMLElement | null;
    if (mention) {
      const pageId = mention.dataset.pageId;
      if (openPageById(pageId)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
  }, []);

  // onInput/onBlur call commitFromNode — an event-time contentEditable read
  // (never during render); the analyzer anchors its diagnostic here.
  // eslint-disable-next-line react-hooks/refs -- ref read during render is deliberate; a fix changes timing (osionos#341)
  return React.createElement("div", {
    ref: cellRef,
    ...CELL_PROPS,
    "aria-label": `Row ${rowIndex + 1}, column ${columnIndex + 1}`,
    "data-table-cell-id": cellId,
    className: ["min-h-8 w-full bg-transparent outline-none", "whitespace-pre-wrap break-words", getTableAlignmentClassName(alignment), isHeader ? "font-medium" : ""].join(" "),
    onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => onKeyDown(event, rowIndex, columnIndex),
    onFocus: handleFocus,
    onBlur: handleBlur,
    onInput: () => commitFromNode(false),
    onMouseDown: handleMouseDown,
  });
}, areCellsEqual);

function ColumnResizeDivider({ columnIndex, onPointerDown }: Readonly<{ columnIndex: number; onPointerDown: (event: React.PointerEvent, columnIndex: number) => void }>) {
  return <div data-table-handle className="absolute right-0 top-0 z-[var(--osio-z-raised)] h-full w-[6px] cursor-col-resize before:absolute before:right-0 before:top-0 before:h-full before:w-px before:bg-transparent hover:before:bg-[var(--osio-accent)]" onPointerDown={(event) => onPointerDown(event, columnIndex)} />;
}

function RowResizeDivider({ rowIndex, onPointerDown }: Readonly<{ rowIndex: number; onPointerDown: (event: React.PointerEvent, rowIndex: number) => void }>) {
  return <div data-table-handle className="absolute bottom-0 left-0 z-[var(--osio-z-raised)] h-[6px] w-full cursor-row-resize before:absolute before:bottom-0 before:left-0 before:h-px before:w-full before:bg-transparent hover:before:bg-[var(--osio-accent)]" onPointerDown={(event) => onPointerDown(event, rowIndex)} />;
}

export function createColumnStyles(columnCount: number, config: TableBlockConfig): React.CSSProperties[] {
  return Array.from({ length: columnCount }, (_, columnIndex) => {
    const width = config.columnWidths?.[columnIndex];
    return { minWidth: config.minColumnWidth, width: toCssSize(width), maxWidth: config.wrap ? config.maxColumnWidth : undefined };
  });
}

function toCssSize(value: number | undefined): string { return value == null ? "auto" : `${value}px`; }

export function getColumnKey(columnIndex: number): string { return `col-${columnIndex}`; }
function getCellKey(rowIndex: number, columnIndex: number): string { return `cell-${rowIndex}-${columnIndex}`; }
export function getRowKey(rowIndex: number): string { return `row-${rowIndex}`; }

function getRowClassName(rowIndex: number, config: TableBlockConfig): string {
  const classes = [];
  if (config.headerRow !== false && rowIndex === 0) classes.push("bg-[var(--osio-bg-subtle)] font-medium");
  if (config.stripedRows && rowIndex > 0 && rowIndex % 2 === 0) classes.push("bg-[var(--osio-bg-subtle)]/50");
  return classes.join(" ");
}

function getFirstCellPaddingClassName(padding: TableBlockPadding | undefined): string {
  switch (padding) {
    case "compact":
      return "pl-7 pr-2 py-1";
    case "comfortable":
      return "pl-8 pr-4 py-2.5";
    default:
      return "pl-7 pr-3 py-1.5";
  }
}

function getCellFrameClassName(config: TableBlockConfig, alignment: TableBlockTextAlign, rowIndex: number, columnIndex: number): string {
  const paddingClass = columnIndex === 0 ? getFirstCellPaddingClassName(config.cellPadding) : getTablePaddingClassName(config.cellPadding);
  return ["relative text-[var(--osio-fg-default)] align-top focus-within:bg-[var(--osio-bg-hover)]", paddingClass, getTableAlignmentClassName(alignment), config.wrap === false ? "whitespace-nowrap" : "whitespace-normal break-words", config.showBorders === false ? "" : "border-b border-r border-[var(--osio-db-line-soft)] last:border-r-0", config.headerColumn && columnIndex === 0 ? "font-medium bg-[var(--osio-bg-subtle)]" : "", config.headerRow !== false && rowIndex === 0 ? "font-medium" : ""].filter(Boolean).join(" ");
}

function areCellsEqual(previous: Readonly<EditableTableCellProps>, next: Readonly<EditableTableCellProps>): boolean {
  return previous.cellId === next.cellId && previous.initialValue === next.initialValue && previous.rowIndex === next.rowIndex && previous.columnIndex === next.columnIndex && previous.alignment === next.alignment && previous.onCommit === next.onCommit && previous.onKeyDown === next.onKeyDown && previous.onFocus === next.onFocus && previous.isHeader === next.isHeader;
}
