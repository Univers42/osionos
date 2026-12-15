// Compiled by run-tasks-model.test.ts, never run (groot ADR 0109 U4, WB44): the runTask request
// carries a root, a task index and the list hash, and the compiler refuses one that adds text.
import { runTaskRequest, type RunTaskRequest } from "../../../src/editor-client/tasksModel.ts";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

export const exact: Same<RunTaskRequest, { root: string; id: number; listHash: string }> = true;
export const built: RunTaskRequest = runTaskRequest("r1", 0, "a".repeat(64));
// @ts-expect-error a request has no room for the command line
export const withCommand: RunTaskRequest = { root: "r1", id: 0, listHash: "h", command: "rm -rf ~" };
// @ts-expect-error a task is named by its index, never by its label
export const byLabel: RunTaskRequest = { root: "r1", id: "build", listHash: "h" };
