// A BaaS fetch wrapper that charges each call a fixed latency and records how deep in the
// request's chain of awaits it sits: depth = 1 + the deepest call that had already finished
// when it started. Calls fired together (Promise.all) share a depth, so the maximum depth is
// the number of serial round trips a request waits on, the cost that grows with Kong/PostgREST
// latency and does not show in a zero-latency mock.
// Caveat: depth is inferred from completion order, not from the real await graph: a call that
// starts after an UNRELATED call finished is counted one deeper than it truly depends. With one
// request in flight (how the test and the bench use it) the two agree.

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export function withBaasLatency(fetchImpl, { latencyMs = 0 } = {}) {
	const calls = [];
	let finishedDepth = 0;
	async function timedFetch(url, init = {}) {
		const call = { url: String(url), method: init.method ?? 'GET', depth: finishedDepth + 1 };
		calls.push(call);
		if (latencyMs > 0) await sleep(latencyMs);
		const response = await fetchImpl(url, init);
		finishedDepth = Math.max(finishedDepth, call.depth);
		return response;
	}
	return {
		fetchImpl: timedFetch,
		calls,
		depth: () => calls.reduce((deepest, call) => Math.max(deepest, call.depth), 0),
		reset() {
			calls.length = 0;
			finishedDepth = 0;
		},
	};
}
