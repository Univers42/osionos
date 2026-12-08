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
}

/** Removing an app cannot be undone, so it asks once, in place, before it acts. No window.confirm. */
export const RemoveAppButton: React.FC<Props> = ({ onRemove, disabled }) => {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return <Button tone="danger-subtle" onClick={() => setConfirming(true)} disabled={disabled}>Remove app</Button>;
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Button tone="danger" onClick={() => { setConfirming(false); onRemove(); }} disabled={disabled}>Confirm remove app</Button>
      <Button tone="ghost" onClick={() => setConfirming(false)}>Keep it</Button>
    </span>
  );
};
