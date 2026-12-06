import React, { useEffect, useRef, useState } from "react";
import { ProfilePhoto } from "@/shared/ui/atoms/ProfilePhoto";
import { Button } from "@/shared/ui";
import { useUserStore } from "@/features/auth";
import { useHovercardsEnabled } from "@/shared/config/useAppearance";
import { presenceLabel, type PresenceState } from "../model/peopleSocialModel";
import { usePersonSocial } from "./usePersonSocial";
import type { PersonSummary } from "./PeoplePeek";

const PRESENCE_DOT: Record<PresenceState, string> = {
  online: "bg-[var(--osio-success)]",
  away: "bg-[var(--osio-warning)]",
  dnd: "bg-[var(--osio-danger)]",
  invisible: "bg-[var(--osio-fg-subtle)]",
  offline: "bg-[var(--osio-fg-subtle)]",
};

/** The state is always written out: the dot alone would be colour-only. */
export const PresenceBadge: React.FC<{ state: PresenceState; note: string | null }> = ({ state, note }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--osio-fg-muted)]" data-presence={state}>
    <span aria-hidden className={`h-2 w-2 rounded-full ${PRESENCE_DOT[state]}`} />
    {presenceLabel(state)}{note ? ` · ${note}` : ""}
  </span>
);

/** Presence, status, counts and the follow button of one person. Renders nothing
 *  of its own when the build has no bridge, or for the viewer's own row. */
export const PersonCardBody: React.FC<{ person: PersonSummary }> = ({ person }) => {
  const viewerId = useUserStore((state) => state.activeUserId);
  const social = usePersonSocial(person.id, person.id !== viewerId);
  if (!social.available) return null;
  const { card, follow } = social;
  const status = card?.status ?? null;
  return (
    <div className="mt-3 space-y-2" data-person-card={person.id}>
      {card && <PresenceBadge state={card.presence.state} note={card.presence.customText} />}
      {status && (
        <div className="text-sm text-[var(--osio-fg-default)]" data-person-status>
          {status.emoji ? `${status.emoji} ` : ""}{status.text}{status.busy ? " (busy)" : ""}
        </div>
      )}
      {follow && (
        <div className="flex items-center gap-3">
          <Button tone={follow.following ? "default" : "primary"} aria-pressed={follow.following} onClick={social.toggle}>
            {follow.following ? "Following" : "Follow"}
          </Button>
          <span className="text-xs text-[var(--osio-fg-muted)]">
            {follow.followerCount} followers · {follow.followingCount} following
          </span>
        </div>
      )}
      {social.notice && <p role="status" className="text-xs text-[var(--osio-danger)]">{social.notice}</p>}
    </div>
  );
};

const HOVER_OPEN_MS = 150;
const HOVER_CLOSE_MS = 200;

/** A name that opens the person's card. With the hovercards preference on it opens
 *  on hover, and always on keyboard focus or click; Escape closes it. */
export const PeopleHovercard: React.FC<{ person: PersonSummary; children: React.ReactNode }> = ({ person, children }) => {
  const hoverEnabled = useHovercardsEnabled();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const later = (next: boolean, delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  };
  const now = (next: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") now(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <span ref={root} className="relative inline-block"
      onMouseEnter={hoverEnabled ? () => later(true, HOVER_OPEN_MS) : undefined}
      onMouseLeave={hoverEnabled ? () => later(false, HOVER_CLOSE_MS) : undefined}
      onFocus={() => now(true)}
      onBlur={(event) => { if (!root.current?.contains(event.relatedTarget as Node | null)) now(false); }}>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => now(true)}
        className="rounded-xs text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)]">
        {children}
      </button>
      {open && (
        <div role="dialog" aria-label={`${person.name}, profile`}
          className="absolute left-0 top-full z-[var(--osio-z-popover)] mt-1 w-72 rounded-lg border border-[var(--osio-overlay-border)] bg-[var(--osio-overlay-bg)] p-3 shadow-[var(--osio-menu-shadow)]">
          <div className="flex items-center gap-3">
            <ProfilePhoto src={person.avatar} className="h-10 w-10 rounded-full object-cover"
              fallback={<div aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--osio-bg-subtle)]">{person.name.charAt(0).toUpperCase()}</div>} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[var(--osio-fg-default)]">{person.name}</div>
              {person.headline && <div className="truncate text-xs text-[var(--osio-fg-muted)]">{person.headline}</div>}
            </div>
          </div>
          <PersonCardBody person={person} />
        </div>
      )}
    </span>
  );
};
