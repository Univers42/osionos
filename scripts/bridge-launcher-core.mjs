/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-launcher-core.mjs                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The `launcher` settings section (H5): per-account aliases, quicklinks and workflow
 * automations. A patch is shape-checked whole and refused (422) on the first bad entry,
 * so the section never holds what the launcher would drop on read. The app keeps the
 * same bounds in launcherPrefs.ts and workflow.ts. A quicklink must resolve to an
 * http(s) URL once `{query}` is filled (ruling HC42). Command ids are only checked for
 * shape here: the registry that knows them is in the app, which drops unknown ones
 * with a notice (ruling HC38).
 */

export const LAUNCHER_SECTION = 'launcher';

const WORD = /^[a-z0-9][a-z0-9._-]{0,31}$/i;
const LIMITS = { aliases: 64, quicklinks: 32, automations: 64, steps: 20 };

function invalid(message) {
	return Object.assign(new Error(message), { status: 422, code: 'invalid_body' });
}

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

function text(value, max, what) {
	if (typeof value !== 'string' || !value.trim() || value.length > max) throw invalid(`${what} must be a string of 1 to ${max} characters.`);
	return value;
}

function word(value, what) {
	if (typeof value !== 'string' || !WORD.test(value)) throw invalid(`${what} must be one word of letters, digits, dots or dashes.`);
	return value;
}

function checkAlias(entry) {
	if (!isRecord(entry)) throw invalid('An alias must be an object.');
	return { alias: word(entry.alias, 'An alias'), commandId: text(entry.commandId, 120, 'An alias command') };
}

function isHttpTemplate(template) {
	try {
		const { protocol } = new URL(template.replace(/\{query\}/g, 'q'));
		return protocol === 'http:' || protocol === 'https:';
	} catch {
		return false;
	}
}

function checkQuicklink(entry) {
	if (!isRecord(entry)) throw invalid('A quicklink must be an object.');
	const template = text(entry.template, 2048, 'A quicklink template');
	if (!isHttpTemplate(template)) throw invalid('A quicklink must open an http or https URL.');
	return { id: text(entry.id, 64, 'A quicklink id'), name: text(entry.name, 60, 'A quicklink name'), keyword: word(entry.keyword, 'A quicklink keyword'), template };
}

function checkStep(step) {
	if (!isRecord(step) || step.type !== 'run_command') throw invalid('A workflow step must run a command.');
	return { type: 'run_command', commandId: text(step.commandId, 120, 'A workflow step command') };
}

function checkAutomation(entry) {
	if (!isRecord(entry) || !isRecord(entry.trigger) || !Array.isArray(entry.actions)) throw invalid('An automation needs a trigger and actions.');
	if (entry.actions.length === 0 || entry.actions.length > LIMITS.steps) throw invalid(`A workflow has 1 to ${LIMITS.steps} steps.`);
	const { type, combo, when } = entry.trigger;
	if (type !== 'keyboard' || typeof combo !== 'string' || combo.length > 64 || typeof when !== 'string' || when.length > 32) {
		throw invalid('An automation trigger must be a keyboard combo.');
	}
	return {
		id: text(entry.id, 64, 'An automation id'),
		name: text(entry.name, 80, 'An automation name'),
		enabled: entry.enabled === true,
		trigger: { type, combo, when },
		actions: entry.actions.map(checkStep),
	};
}

const CHECKS = { aliases: checkAlias, quicklinks: checkQuicklink, automations: checkAutomation };

// The web search engine (ADR 0110 BD7) is one template, not a list. The bridge checks its
// shape only; the app and the desktop refuse a private host again before any search.
function checkSearchEngine(value) {
	const template = text(value, 2048, 'The web search engine');
	const authority = /^https:\/\/([^/?#]*)/i.exec(template)?.[1] ?? '';
	let parsed = null;
	try {
		parsed = new URL(template.replace(/\{query\}/g, 'q'));
	} catch {
		parsed = null;
	}
	if (!template.includes('{query}') || !authority || /[{}]/.test(authority) || parsed?.protocol !== 'https:') {
		throw invalid('The web search engine must be an https address with {query} in it.');
	}
	return template;
}

const SCALARS = { searchEngine: checkSearchEngine };

/** The patch with every list checked; null clears a key. */
export function normaliseLauncherPatch(body) {
	const patch = {};
	for (const [key, value] of Object.entries(body)) {
		if (Object.hasOwn(SCALARS, key)) {
			patch[key] = value === null ? null : SCALARS[key](value);
			continue;
		}
		const check = CHECKS[key];
		if (!check) throw invalid(`The launcher section has no "${key}" key.`);
		if (value === null) {
			patch[key] = null;
			continue;
		}
		if (!Array.isArray(value) || value.length > LIMITS[key]) throw invalid(`${key} must be a list of at most ${LIMITS[key]} entries.`);
		patch[key] = value.map(check);
	}
	return patch;
}
