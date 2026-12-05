import React, { useRef } from "react";

import { BOTS, teamBots } from "@/shared/config/bots";
import { BotPortrait } from "./BotPortrait";

interface Props {
  /** The general assistant, drawn by the caller (the binocle), first in the row. */
  lead: React.ReactNode;
  /** The agent ids the service offers; a robot whose agent is missing is not shown. */
  offered?: readonly string[];
  /** The agent of the next run; null is the general assistant. */
  selected?: string | null;
  /** Absent: the team is decoration and nothing in it is a control. */
  onSelect?: (agentId: string | null) => void;
  /** Small, overlapping, unnamed portraits for a welcome screen. */
  compact?: boolean;
}

const ASSISTANT = BOTS.find((bot) => bot.key === "assistant");
const NAV_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

/** Arrow keys walk the row the way Tab does; Home and End jump to its ends. */
function moveFocus(event: React.KeyboardEvent<HTMLDivElement>) {
  if (!NAV_KEYS.has(event.key)) return;
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  event.preventDefault();
  const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (at + step + buttons.length) % buttons.length;
  buttons[next].focus();
}

/**
 * The lean toward the pointer: one handler on the row writes two custom
 * properties at most once a frame; no React state, so no re-render.
 */
function usePointerLean() {
  const frame = useRef(0);
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const row = event.currentTarget;
    const { clientX, clientY } = event;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const box = row.getBoundingClientRect();
      row.style.setProperty("--lean-x", (((clientX - box.left) / box.width) * 2 - 1).toFixed(3));
      row.style.setProperty("--lean-y", (((clientY - box.top) / box.height) * 2 - 1).toFixed(3));
    });
  };
  const onPointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    event.currentTarget.style.removeProperty("--lean-x");
    event.currentTarget.style.removeProperty("--lean-y");
  };
  return { onPointerMove, onPointerLeave };
}

/** Binocle and the robots that answer as agents; each one picks who answers next. */
export const BotTeam: React.FC<Props> = ({ lead, offered, selected = null, onSelect, compact = false }) => {
  const lean = usePointerLean();
  const team = teamBots(compact ? undefined : offered ?? []);
  if (compact || !onSelect) {
    return (
      <div aria-hidden="true" className="osio-bot-team osio-bot-team--compact">
        <span className="osio-bot-team__item osio-bot-team__lead" style={{ "--bot-i": 0 } as React.CSSProperties}>{lead}</span>
        {team.map(({ bot }, index) => (
          <span key={bot.key} className="osio-bot-team__item" style={{ "--bot-i": index + 1 } as React.CSSProperties}>
            <BotPortrait bot={bot.key} size={30} />
          </span>
        ))}
      </div>
    );
  }
  const members = [{ key: "assistant", name: ASSISTANT?.name ?? "Assistant", role: ASSISTANT?.role ?? "", agentId: null as string | null, face: lead }]
    .concat(team.map(({ bot, agentId }) => ({ key: bot.key, name: bot.name, role: bot.role, agentId, face: <BotPortrait bot={bot.key} size={44} /> })));
  return (
    <div role="group" aria-label="Who answers" className="osio-bot-team" onKeyDown={moveFocus} {...lean}>
      {members.map((member, index) => (
        <button
          key={member.key}
          type="button"
          aria-label={`Ask the ${member.name} — ${member.role}`}
          aria-pressed={member.agentId === selected}
          onClick={() => onSelect(member.agentId)}
          style={{ "--bot-i": index } as React.CSSProperties}
          className={`osio-bot-team__item${member.agentId === null ? " osio-bot-team__lead" : ""}`}
        >
          <span className="osio-bot-team__face">{member.face}</span>
          <span aria-hidden="true" className="osio-bot-team__name">{member.name}</span>
        </button>
      ))}
    </div>
  );
};
