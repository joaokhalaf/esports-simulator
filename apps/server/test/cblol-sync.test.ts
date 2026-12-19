import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { URL } from "node:url";
import type { D1Database } from "@cloudflare/workers-types";
import type { CblolSnapshot } from "@esports-simulator/api/cblol/results";
import { syncCblolResults } from "@esports-simulator/api/cblol/sync";
import { createD1Store } from "@esports-simulator/db/d1/index";
import { latestVctResults } from "@esports-simulator/db/vct";
import { createTestRuntime } from "./runtime";

const start = new Date("2027-01-23T17:00:00Z");
const minutes = (value: number) => new Date(start.getTime() + value * 60_000);
const cup2026: CblolSnapshot = JSON.parse(
	readFileSync(
		new URL(
			"../../../packages/api/test/fixtures/cblol-cup-2026.json",
			import.meta.url,
		),
		"utf8",
	),
);
const snapshot = (now: Date, finished: boolean): CblolSnapshot => ({
	collectedAt: now.toISOString(),
	matches: cup2026.matches.map((match, index) =>
		finished && index === 0
			? match
			: { ...match, state: "unstarted", score: [0, 0] },
	),
});

test("Copa CBLOL results are stored apart and reach the public API", async () => {
	const mf = await createTestRuntime();
	try {
		const db = createD1Store(
			(await mf.getD1Database("DB")) as unknown as D1Database,
		);
		const read = async () => {
			const response = await mf.dispatchFetch(
				"http://localhost/rpc/cblol/cup",
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: '{"json":{}}',
				},
			);
			assert.equal(response.status, 200);
			return response.text();
		};
		assert.match(await read(), /"snapshot":null/);
		const finished = async (now: Date) => snapshot(now, true);
		assert.equal((await syncCblolResults(db, finished, start)).changed, true);
		assert.ok((await read()).includes(cup2026.matches[0]?.id ?? "missing"));
		await assert.rejects(
			syncCblolResults(db, async (now) => snapshot(now, false), minutes(5)),
			/removeu/,
		);
		assert.equal(
			(await syncCblolResults(db, finished, minutes(2))).changed,
			false,
		);
		assert.equal(await latestVctResults(db, "lec-winter-2027"), undefined);
	} finally {
		await mf.dispose();
	}
});
