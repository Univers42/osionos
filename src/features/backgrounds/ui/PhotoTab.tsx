/**
 * The picker's Photos tab (H3): an Upload tile through the H2 upload lane, the current photo,
 * and — where a credit line is drawn (page, workspace; HC16) — Unsplash search. A pick reports
 * the download to Unsplash, as its API terms ask, before the background is stored.
 */

import { useRef, useState, type FormEvent } from "react";

import { validateBackground } from "../../../../scripts/bridge-background-rules.mjs";
import type { Background, BackgroundScope } from "@/shared/lib/background/background";
import { uploadMedia } from "@/shared/lib/media/pageMediaUpload";
import { reportUnsplashDownload, searchUnsplashPickerAssets, type UnsplashPickerAsset } from "@/shared/lib/media/unsplash";

import { unsplashBackground } from "../model/unsplashBackground";

interface PhotoTabProps {
  readonly scope: BackgroundScope;
  readonly onPick: (background: Background) => void;
  readonly onStatus: (message: string) => void;
}

const failure = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

function UploadTile({ scope, onPick, onStatus }: PhotoTabProps) {
  const input = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    onStatus("Uploading…");
    try {
      const media = await uploadMedia(file, { name: file.name, origin: scope === "page" ? "page" : "library" });
      const background = { kind: "media", mediaId: media.url };
      if (!validateBackground(background, scope).ok) throw new Error("The upload cannot be used as a background.");
      onPick(background as Background);
      onStatus("Background uploaded.");
    } catch (error) {
      onStatus(failure(error, "Upload failed."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="h-12 w-full rounded-[var(--osio-radius-sm)] border border-dashed border-[var(--osio-border-strong)] text-xs text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)]"
      >
        {busy ? "Uploading…" : "Upload"}
      </button>
      <input
        ref={input}
        name="background-upload"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
    </>
  );
}

function UnsplashSearch({ onPick, onStatus }: Omit<PhotoTabProps, "scope">) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UnsplashPickerAsset[]>([]);
  const search = async (event: FormEvent) => {
    event.preventDefault();
    onStatus("Searching Unsplash…");
    try {
      const found = await searchUnsplashPickerAssets({ query, perPage: 12, orientation: "landscape" });
      setResults(found);
      onStatus(found.length ? `${found.length} photos.` : "No photos found.");
    } catch (error) {
      onStatus(failure(error, "Unsplash search failed."));
    }
  };
  const pick = (asset: UnsplashPickerAsset) => {
    const background = unsplashBackground(asset);
    if (!background) {
      onStatus("This photo cannot be used as a background.");
      return;
    }
    reportUnsplashDownload(asset.downloadLocation);
    onPick(background);
  };
  return (
    <div className="space-y-2">
      <form onSubmit={(event) => void search(event)} className="flex gap-2">
        <input
          name="background-unsplash-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search Unsplash"
          aria-label="Search Unsplash photos"
          className="h-8 min-w-0 flex-1 rounded-[var(--osio-radius-xs)] border border-[var(--osio-border-default)] bg-[var(--osio-bg-subtle)] px-2 text-sm"
        />
        <button type="submit" className="rounded-[var(--osio-radius-xs)] border border-[var(--osio-border-default)] px-2 text-sm hover:bg-[var(--osio-bg-hover)]">Search</button>
      </form>
      <div className="grid grid-cols-3 gap-2">
        {results.map((asset) => (
          <button key={asset.id} type="button" onClick={() => pick(asset)} title={asset.credit ?? asset.label} aria-label={`${asset.label}, photo by ${asset.author ?? "unknown"}`} className="h-14 overflow-hidden rounded-[var(--osio-radius-sm)] border border-[var(--osio-border-default)]">
            <img src={asset.previewUrl ?? asset.ref} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function PhotoTab(props: PhotoTabProps) {
  const credited = props.scope === "page" || props.scope === "workspace";
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2"><UploadTile {...props} /></div>
      {credited
        ? <UnsplashSearch onPick={props.onPick} onStatus={props.onStatus} />
        : <p className="text-xs text-[var(--osio-fg-muted)]">Unsplash photos can be set on pages and the workspace, where their credit is shown.</p>}
    </div>
  );
}
