// The app reaches a files frame by a name it holds (a file key, a machine id), not by a window: a
// message for a frame that is not listening yet waits for it (ruling workbench WB3).
import assert from "node:assert/strict";
import test from "node:test";

import { createFrameMailbox } from "@/features/machines/model/frameMailbox";

test("a message for a listening frame is posted at once", () => {
  const box = createFrameMailbox<string>();
  const got: string[] = [];
  box.register("a", (message) => got.push(message));
  box.send("a", "one");
  assert.deepEqual(got, ["one"]);
});

test("a message for a frame not listening yet waits, in order, and is posted once", () => {
  const box = createFrameMailbox<string>();
  box.send("a", "one");
  box.send("a", "two");
  const got: string[] = [];
  box.register("a", (message) => got.push(message));
  const again: string[] = [];
  box.register("a", (message) => again.push(message));
  assert.deepEqual([got, again], [["one", "two"], []]);
});

test("a frame that left stops receiving, and a newer one with the same name keeps its place", () => {
  const box = createFrameMailbox<string>();
  const old: string[] = [];
  const fresh: string[] = [];
  const leaveOld = box.register("a", (message) => old.push(message));
  box.register("a", (message) => fresh.push(message));
  leaveOld();
  box.send("a", "one");
  assert.deepEqual([old, fresh], [[], ["one"]]);
});

test("names do not cross, and a waiting queue keeps only the newest few", () => {
  const box = createFrameMailbox<number>();
  for (let n = 0; n < 20; n++) box.send("a", n);
  const got: number[] = [];
  const other: number[] = [];
  box.register("b", (message) => other.push(message));
  box.register("a", (message) => got.push(message));
  assert.deepEqual([got, other], [[12, 13, 14, 15, 16, 17, 18, 19], []]);
});
