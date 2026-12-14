/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ReadOnlyText.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A file that is text but not UTF-8, decoded in the encoding the person or the detector chose and
// shown read-only: saving it back from a decoded string would rewrite it as UTF-8 and change bytes
// the person never touched.
import React from "react";

import { languageForFileName } from "../features/ide/model/ideLanguages";
import { useMonacoEditor } from "../features/ide/ui/useMonacoEditor";
import "../features/ide/ui/monacoEditor.css";
import { decodeAs, encodingLabel, type EncodingId } from "../features/ide/vfs/textEncodings";

const ignore = () => undefined;

export const ReadOnlyText: React.FC<{ bytes: Uint8Array; encoding: EncodingId; name: string; fileKey: string; uri: string }> = ({ bytes, encoding, name, fileKey, uri }) => {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const text = React.useMemo(() => decodeAs(bytes, encoding), [bytes, encoding]);
  const language = languageForFileName(name, /^.*/.exec(text)?.[0]);
  const readInitialText = React.useCallback(() => text, [text]);
  // Its own model and owner per encoding, so the editable tab's model (same file) is never shared.
  const editorRef = useMonacoEditor(hostRef, {
    pageId: `${fileKey}#read-only`,
    blockId: encoding,
    monacoId: language.monacoId,
    uri: `${uri}#${encoding}`,
    readInitialText,
    onSave: ignore,
    onStatus: ignore,
    onRun: ignore,
    onFormat: ignore,
  });
  React.useEffect(() => {
    editorRef.current?.updateOptions({ readOnly: true, readOnlyMessage: { value: `Read-only: ${encodingLabel(encoding)}. Saving would rewrite it as UTF-8.` } });
  }, [editorRef, encoding]);
  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden" />;
};
