/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   UserIconSettings.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useState } from "react";
import { FileCode2, FileText, Folder, FolderOpen } from "lucide-react";

import { Button, Input, Select } from "@/shared/ui";
import type { FileIconRef } from "@/shared/file-kinds/types";
import { isEmoji, matchKey, type Match, type Override } from "@/shared/file-kinds/userOverrides";
import { importPack } from "@/shared/file-kinds/userPacks/importPack";
import { readPack } from "@/shared/file-kinds/userPacks/manifest";
import { editLibrary } from "@/shared/file-kinds/userPacks/store";
import { requestModern, type readLibrary } from "@/shared/file-kinds/userPacks/library";
import { SettingRow } from "../ui/settingsKit";

type Look = ReturnType<typeof readLibrary>;
type Save = (edit: Parameters<typeof editLibrary>[0]) => void;
const fields = { extension: "Extension", name: "File name", folder: "Folder name" };
const blank: Override = { match: "extension", value: "", source: "emoji", icon: "" };
const glyphs = { "file-code": FileCode2, "file-text": FileText, folder: Folder, "folder-open": FolderOpen };

function Preview({ icon }: { icon: FileIconRef }) {
  if (icon.kind === "image") return <img alt="" aria-hidden="true" loading="lazy" width={20} height={20} src={icon.url} />;
  if (icon.kind === "emoji") return <span aria-hidden="true">{icon.char}</span>;
  const Glyph = glyphs[icon.glyph];
  return <Glyph size={20} aria-hidden="true" />;
}

type EditorProps = { look: Look; row: Override; patch: (change: Partial<Override>) => void };

function Picker({ look, row, patch }: EditorProps) {
  const [query, search] = useState("");
  const needsModern = row.source === "active" && look.needsModern;
  React.useEffect(() => { if (needsModern) requestModern(); }, [needsModern]);
  const icons = row.source === "active" ? look.icons : look.packs.find(({ id }) => id === row.source)?.icons;
  const matches = React.useMemo(() => {
    const term = query.toLowerCase();
    return icons ? Array.from(icons).filter(([key]) => key.toLowerCase().includes(term)) : [];
  }, [icons, query]);
  return <>
    <Select name="file-icon-source" aria-label="Icon source" value={row.source}
      onChange={(event) => { patch({ source: event.target.value, icon: "" }); search(""); }}>
      <option value="emoji">Emoji</option>
      <option value="active">Active pack</option>
      {look.packs.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </Select>
    {row.source === "emoji"
      ? <Input name="file-icon-emoji" aria-label="Your emoji" placeholder="Emoji" value={row.icon} onChange={(event) => patch({ icon: event.target.value.trim() })} />
      : <div className="space-y-2 sm:col-span-2">
        <Input name="file-icon-search" aria-label="Search icons" placeholder="Search icons" value={query} onChange={(event) => search(event.target.value)} />
        <div className="flex max-h-40 flex-wrap gap-1 overflow-y-auto p-1">
          {matches.map(([key, icon]) => <Button key={key} tone="ghost" size="sm" title={key} aria-label={key}
            aria-pressed={row.icon === key} onClick={() => patch({ icon: key })} className="w-9 px-0 aria-pressed:ring-2">
            <Preview icon={icon} />
          </Button>)}
          {!matches.length && <span>No matching icons</span>}
        </div>
      </div>}
  </>;
}

function Rules({ look, save }: { look: Look; save: Save }) {
  const [row, setRow] = useState(blank);
  const [editing, edit] = useState<Override>();
  const { overrides } = look.library;
  const patch = (change: Partial<Override>) => setRow({ ...row, ...change });
  const reset = () => { setRow(blank); edit(undefined); };
  const value = matchKey(row.match, row.value);
  const source = row.source === "active" ? look.icons : look.packs.find(({ id }) => id === row.source)?.icons;
  const valid = value && (row.source === "emoji" ? isEmoji(row.icon) : source?.has(row.icon));
  const submit = () => {
    const keep = overrides.filter((item) => item !== editing && (item.match !== row.match || item.value !== value));
    save({ overrides: [...keep, { ...row, value }] });
    reset();
  };
  return <div className="space-y-3 text-sm">
    <SettingRow stack title="Your icons" description="One icon for an extension, a file name or a folder name. It wins over the icon pack." />
    <div className="grid gap-2 sm:grid-cols-2">
      <Select name="file-icon-match" aria-label="Match type" value={row.match}
        onChange={(event) => patch({ match: event.target.value as Match })}>
        {Object.entries(fields).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select>
      <Input name="file-icon-value" aria-label={fields[row.match]} placeholder={fields[row.match]} value={row.value}
        onChange={(event) => patch({ value: event.target.value })} />
      <Picker look={look} row={row} patch={patch} />
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button tone="primary" disabled={!valid} onClick={submit}>{editing ? "Save icon" : "Add icon"}</Button>
        {editing && <Button onClick={reset}>Cancel</Button>}
      </div>
    </div>
    {!!overrides.length && <ul className="space-y-1">
      {overrides.map((item) => <li key={JSON.stringify([item.match, item.value])} className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 break-all">{fields[item.match]} {item.value} · {item.icon}</span>
        <Button size="sm" onClick={() => { edit(item); setRow(item); }}>Edit</Button>
        <Button size="sm" onClick={() => { save({ overrides: overrides.filter((other) => other !== item) }); reset(); }}>Remove</Button>
      </li>)}
    </ul>}
    {!!overrides.length && <Button onClick={() => { save({ overrides: [] }); reset(); }}>Reset all</Button>}
  </div>;
}

export function UserIconSettings({ look, report }: { look: Look; report: (message: string) => void }) {
  const folder = React.useRef<HTMLInputElement>(null);
  const files = React.useRef<HTMLInputElement>(null);
  const save: Save = (edit) => { void editLibrary(edit).then(() => report(""), (error: unknown) => report(String(error))); };
  const load = async (input: HTMLInputElement) => {
    const selected = Array.from(input.files ?? []);
    input.value = "";
    if (!selected.length) return;
    try {
      const pack = await importPack(selected);
      const { name, missing } = readPack(pack);
      await editLibrary({ add: pack });
      report(missing.size ? "Missing icons, using fallbacks for " + Array.from(missing).join(", ") : "Imported " + name);
    } catch (error) {
      report(String(error));
    }
  };
  return <>
    <SettingRow stack title="Import an icon set…" description="Choose manifest.json and SVG files. Your sets and overrides stay on this device and do not sync." action={
      <div className="flex flex-wrap gap-2 max-sm:flex-col">
        <Input hidden name="file-icon-folder" ref={folder} aria-label="Icon folder" type="file" multiple {...{ webkitdirectory: "" }} onChange={(e) => void load(e.currentTarget)} />
        <Input hidden name="file-icon-files" ref={files} aria-label="Icon files" type="file" multiple accept=".svg,.json" onChange={(e) => void load(e.currentTarget)} />
        <Button onClick={() => folder.current?.click()}>Choose folder</Button>
        <Button onClick={() => files.current?.click()}>Choose files</Button>
      </div>
    } />
    {look.packs.map(({ id, name }) => <div key={id} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="break-all">{name}</span>
      <Button aria-pressed={id === look.imported?.id} onClick={() => save({ active: id })}>{id === look.imported?.id ? "Selected" : "Use set"}</Button>
      <Button aria-label={"Remove " + name} onClick={() => save({ remove: id })}>Remove</Button>
    </div>)}
    <Rules look={look} save={save} />
  </>;
}
