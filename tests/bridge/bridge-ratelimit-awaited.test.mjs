/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-ratelimit-awaited.test.mjs                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// takeToken's shared stage is the promise it returns: a call that is not awaited keeps
// only the per-process bucket, which is the doubling ruling BL4 removes. Every call in
// scripts/ must await it, or be one of the named sites that handles the promise itself.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const SCRIPTS = new URL('../../scripts/', import.meta.url);
const HANDLED = [
	/^export function takeToken\(/, // the definition
	/const bucket = \(key, perHour\) => takeToken\(/, // bridge-ide-sandbox: each bucket() is awaited
	/sharedTake = takeToken\(/, // bridge-ide-exec: sync upgrade handler, refusal closes the socket
];

it('every takeToken call in scripts/ is awaited', () => {
	const unawaited = [];
	for (const name of readdirSync(SCRIPTS).filter((file) => file.endsWith('.mjs'))) {
		readFileSync(new URL(name, SCRIPTS), 'utf8').split('\n').forEach((line, index) => {
			if (!/\btakeToken\(/.test(line) || /\bawait takeToken\(/.test(line)) return;
			if (HANDLED.some((pattern) => pattern.test(line.trim()))) return;
			unawaited.push(`${name}:${index + 1}`);
		});
	}
	assert.deepEqual(unawaited, []);
});
