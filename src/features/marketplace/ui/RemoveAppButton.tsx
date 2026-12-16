/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   RemoveAppButton.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/08 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useState } from "react";

import { Button } from "@osionos/ui/atoms/Button";

interface Props {
  onRemove: () => void;
  disabled?: boolean;
  /** What else goes with the app, said before the owner confirms. */
  note?: string;
}

/** Removing an app cannot be undone, so it asks once, in place, before it acts. No window.confirm. */
export const RemoveAppButton: React.FC<Props> = ({ onRemove, disabled, note }) => {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return <Button tone="danger-subtle" onClick={() => setConfirming(true)} disabled={disabled}>Remove app</Button>;
  }
  return (
    <span className="inline-flex items-center gap-2">
      {note ? <span role="note" className="max-w-56 text-xs text-[var(--osio-fg-muted)]">{note}</span> : null}
      <Button tone="danger" onClick={() => { setConfirming(false); onRemove(); }} disabled={disabled}>Confirm remove app</Button>
      <Button tone="ghost" onClick={() => setConfirming(false)}>Keep it</Button>
    </span>
  );
};
