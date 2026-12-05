import React, { useState } from "react";

import { BOTS, botPortraitUrl, type BotKey } from "@/shared/config/bots";

interface Props {
  bot: BotKey;
  size?: number;
  /** Absent: decorative. Present: the portrait is announced as an image with this name. */
  label?: string;
}

/** A robot's round portrait on its identity tint; its first letter if the picture is missing. */
export const BotPortrait: React.FC<Props> = ({ bot, size = 28, label }) => {
  const [failed, setFailed] = useState(false);
  const name = BOTS.find((b) => b.key === bot)?.name ?? bot;
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <span
      data-bot={bot}
      {...a11y}
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.45)) }}
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold leading-none"
    >
      {failed ? (
        name.charAt(0)
      ) : (
        <img src={botPortraitUrl(bot)} width={size} height={size} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />
      )}
    </span>
  );
};
