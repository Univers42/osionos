/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   monacoLanguages.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/09/19 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/09/19 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { IDE_LANGUAGES } from "./ideLanguages";
import { languages } from "./monacoRuntime";

// Every grammar is made known to Monaco in one step, and none is fetched by it. Monaco's
// `register.all` registers each of its languages with a lazy tokens-provider factory, so a
// grammar is its own chunk, loaded the first time a model (or a fenced block inside a
// Markdown or HTML model) of that language is tokenized. Ours (ideMonarch.ts) are registered
// in the same shape. Knowing every id up front is what lets a ```toml fence in a README take
// its colors: Monarch embeds a language by name, and only one that is registered.
// Cost when the first editor opens: one 16 kB chunk of register calls (4.2 kB gzip, production
// build 2026-12-14); the JavaScript loaded up front is unchanged.
// JSON is ours on purpose: Monaco's JSON language brings a worker and IntelliSense, and this
// editor's completion comes from the sandbox LSP only.
const OWN_GRAMMARS = ["json", "toml", "haskell", "erlang", "groovy", "makefile", "conf", "dotenv", "ignore", "diff", "asm"];

function registerOwnGrammars(): void {
  const definition = async (id: string) => (await import("./ideMonarch")).MONARCH_DEFINITIONS[id];
  for (const id of OWN_GRAMMARS) {
    languages.register({ id });
    languages.registerTokensProviderFactory(id, { create: async () => (await definition(id)).language });
    languages.onLanguageEncountered(id, async () => languages.setLanguageConfiguration(id, (await definition(id)).conf));
  }
  // A fence names its language the way people type it (```bash, ```yml, ```rs, ```tf) and Monaco
  // knows only `sh`, `yaml`, `rust`: a language also answers to our id and to its extensions.
  for (const language of IDE_LANGUAGES) languages.register({ id: language.monacoId, aliases: [language.id, ...language.extensions] });
}

let registered: Promise<void> | undefined;

/** Make every grammar known to Monaco (once). Resolves when a model can be switched to any
 *  language id; an unknown id and "plaintext" leave the file editable, uncolored. */
export function registerMonacoLanguages(): Promise<void> {
  registered ??= import("monaco-editor/languages/definitions/register.all").then(registerOwnGrammars);
  return registered;
}
