/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useRootModeActions.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Explorer actions that ask main to flip a folder's edit grant (`makeReadOnly`) or a file's owner
// write bit (`makeFileReadOnly`, os-permissions-change P5). Any refusal becomes a fixed sentence.
import React from "react";

import type { NodeFsClient } from "../features/ide/vfs/nodeFsClient";

const MAKE_FILE_READ_ONLY_REFUSED = "Could not make this file read-only.";

type RootModeOptions = {
  client: Pick<NodeFsClient, "request">;
  rootId: string;
  setHeard(allowEdits: boolean): void;
  tell(line: string | null): void;
};

export function useRootModeActions({ client, rootId, setHeard, tell }: RootModeOptions) {
  const makeReadOnly = React.useCallback(() => void client.request("makeReadOnly", { root: rootId }).then(
    (answer) => { if (answer.allowEdits === false) setHeard(false); },
    // A refused switch leaves the folder editable and the menu still offering it: nothing to undo.
    () => undefined,
  ), [client, rootId, setHeard]);

  const makeFileReadOnly = React.useCallback((rel: string) => {
    void client.request("makeFileReadOnly", { root: rootId, rel }).then(
      (answer) => {
        if (answer.ok === true && answer.readOnly === true) tell(null);
        else tell(MAKE_FILE_READ_ONLY_REFUSED);
      },
      () => tell(MAKE_FILE_READ_ONLY_REFUSED),
    );
  }, [client, rootId, tell]);

  return { makeReadOnly, makeFileReadOnly };
}
