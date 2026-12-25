import assert from "node:assert/strict";
import test from "node:test";
import { URL } from "node:url";
import { Response } from "miniflare";
import { createTestRuntime } from "./runtime";

test("the scheduled Worker only collects from GRID and LoL Esports", async () => {
	const hosts = new Set<string>();
	const mf = await createTestRuntime(undefined, ({ url }) => {
		hosts.add(new URL(url).hostname);
		return new Response("unavailable", { status: 503 });
	});
	try {
		const worker = await mf.getWorker();
		const { outcome } = await worker.scheduled({ cron: "*/5 * * * *" });
		assert.equal(outcome, "exception");
		assert.deepEqual([...hosts].sort(), ["api-op.grid.gg", "lolesports.com"]);
	} finally {
		await mf.dispose();
	}
});
