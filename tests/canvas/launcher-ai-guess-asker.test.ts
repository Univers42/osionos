/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-ai-guess-asker.test.ts                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS32, LS36, LS37, LS40, LS41, LS44: the renderer's AI guess asker. One ask per pause,
// every newer keystroke aborts the one in flight, a late or stale answer is dropped, and the
// session stops on the answers that mean the provider will not take more.

import assert from "node:assert/strict";
import test from "node:test";

import { createGuessAsker, type GuessSession } from "../../src/widgets/top-bar/model/launcher/guessAsker.ts";

interface Sent { text: string; queryId: number; signal: AbortSignal; settle: (value: { queryId: number; guess: string } | { code: string }) => void }

function rig(session: GuessSession = { stopped: false, quotaNoticed: false }) {
  let next = 1;
  const due = new Map<number, { run: () => void; ms: number }>();
  let clock = 0;
  const sent: Sent[] = [];
  const shown: string[] = [];
  const notices: string[] = [];
  const asker = createGuessAsker({
    session,
    timer: { set: (run, ms) => { due.set(next, { run, ms }); return next++; }, clear: (handle) => { due.delete(handle as number); } },
    now: () => clock,
    request: (text, queryId, signal) => new Promise((resolve, reject) => {
      sent.push({ text, queryId, signal, settle: (value) => ("code" in value ? reject(Object.assign(new Error(value.code), value)) : resolve(value)) });
    }),
    onCandidate: (_text, candidate) => shown.push(candidate),
    onNotice: (kind) => notices.push(kind),
  });
  return {
    asker, sent, shown, notices, session,
    pause: () => { const runs = [...due.values()]; due.clear(); for (const { run } of runs) run(); return runs.map(({ ms }) => ms); },
    tick: (ms: number) => { clock += ms; },
    settled: () => new Promise((resolve) => setImmediate(resolve)),
  };
}

const TEXT = "how to make pancakes";

test("LS36: nothing is sent before the 400 ms pause, then exactly the typed text and an id", async () => {
  const r = rig();
  r.asker.ask(TEXT);
  assert.equal(r.sent.length, 0);
  assert.deepEqual(r.pause(), [400]);
  assert.deepEqual(r.sent.map(({ text, queryId }) => [text, queryId]), [[TEXT, 1]]);
});

test("LS40: the answer becomes the typed text plus the guess, gray text only", async () => {
  const r = rig();
  r.asker.ask(TEXT);
  r.pause();
  r.sent[0].settle({ queryId: 1, guess: " with milk" });
  await r.settled();
  assert.deepEqual(r.shown, [`${TEXT} with milk`]);
});

test("LS37: the next keystroke aborts the guess in flight and its late answer is dropped", async () => {
  const r = rig();
  r.asker.ask(TEXT);
  r.pause();
  r.asker.ask(`${TEXT} w`);
  assert.equal(r.sent[0].signal.aborted, true);
  r.sent[0].settle({ queryId: 1, guess: " with milk" });
  await r.settled();
  assert.deepEqual(r.shown, []);
});

test("LS37: cancel (Esc, blur, close) aborts the fetch and clears the pending pause", async () => {
  const r = rig();
  r.asker.ask(TEXT);
  r.asker.cancel();
  assert.deepEqual(r.pause(), []);
  r.asker.ask(TEXT);
  r.pause();
  r.asker.cancel();
  assert.equal(r.sent[0].signal.aborted, true);
});

test("LS41: a guess that lands more than 1500 ms after the pause is dropped silently", async () => {
  const r = rig();
  r.asker.ask(TEXT);
  r.pause();
  r.tick(1501);
  r.sent[0].settle({ queryId: 1, guess: " with milk" });
  await r.settled();
  assert.deepEqual([r.shown, r.notices], [[], []]);
});

test("LS40: an answer for another id or an empty guess draws nothing", async () => {
  const r = rig();
  r.asker.ask(TEXT);
  r.pause();
  r.sent[0].settle({ queryId: 7, guess: " with milk" });
  r.asker.ask(TEXT);
  r.pause();
  r.sent[1].settle({ queryId: 2, guess: "" });
  await r.settled();
  assert.deepEqual(r.shown, []);
});

test("LS44: an auth refusal stops guessing for the session with one notice, never retried per keystroke", async () => {
  const r = rig();
  r.asker.ask(TEXT);
  r.pause();
  r.sent[0].settle({ code: "provider_auth" });
  await r.settled();
  r.asker.ask(`${TEXT} now`);
  assert.deepEqual([r.pause(), r.sent.length, r.notices, r.session.stopped], [[], 1, ["stop"], true]);
  const again = rig(r.session);
  again.asker.ask(TEXT);
  assert.deepEqual([again.pause(), again.notices], [[], []], "a new launcher keeps the session stop and says nothing twice");
});

test("LS38: the quota notice is shown once per session, and the next pause may ask again", async () => {
  const r = rig();
  for (let id = 1; id <= 2; id++) {
    r.asker.ask(`${TEXT}${" x".repeat(id)}`);
    r.pause();
    r.sent[id - 1].settle({ code: "guess_quota" });
    await r.settled();
  }
  assert.deepEqual([r.notices, r.sent.length], [["quota"], 2]);
});

test("LS42: a failed guess draws nothing and logs nothing", async () => {
  const r = rig();
  const logged: unknown[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log };
  console.error = console.warn = console.log = (...args: unknown[]) => { logged.push(args); };
  try {
    for (const code of ["too_slow", "provider_error", "provider_unreachable", "guess_off"]) {
      r.asker.ask(`${TEXT} ${code}`);
      r.pause();
      r.sent.at(-1)!.settle({ code });
    }
    await r.settled();
  } finally {
    Object.assign(console, original);
  }
  assert.deepEqual([r.shown, r.notices, logged], [[], [], []]);
});
