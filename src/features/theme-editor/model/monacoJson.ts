/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   monacoJson.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/26 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/26 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The JSON language service for the theme editor. The IDE's Monaco is built
// without language services (ide/model/monacoRuntime.ts, which also routes the
// `json` worker label); this module registers JSON and the colour picker, and it
// is reached only from the theme editor's lazy chunk, so the IDE and the warm
// path never load it.

import "@/features/ide/model/monacoRuntime";

import "monaco-editor/features/colorPicker/register";
import { jsonDefaults, type DiagnosticsOptions } from "monaco-editor/languages/features/json/register";

type SchemaAssociation = NonNullable<DiagnosticsOptions["schemas"]>[number];

/** One schema per open theme model, keyed by model URI, so one tab's schema never replaces another's. */
const schemas = new Map<string, SchemaAssociation>();

/** Validates and completes the model at `modelUri` against `schema`. Comments and trailing commas are errors, as the bridge's JSON parser refuses them. */
export function setJsonSchema(modelUri: string, schemaUri: string, schema: object): void {
  schemas.set(modelUri, { uri: schemaUri, fileMatch: [modelUri], schema });
  jsonDefaults.setDiagnosticsOptions({ validate: true, allowComments: false, enableSchemaRequest: false, schemas: [...schemas.values()] });
}
