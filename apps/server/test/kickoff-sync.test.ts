import assert from "node:assert/strict";
import test from "node:test";
import type { D1Database } from "@cloudflare/workers-types";
import {
	kickoffFormat,
	kickoffRegions,
	kickoffs,
} from "@esports-simulator/api/vct/kickoff";
import type { KickoffSnapshot } from "@esports-simulator/api/vct/kickoff-results";
import { syncKickoffResults } from "@esports-simulator/api/vct/kickoff-sync";
import { createD1Store } from "@esports-simulator/db/d1/index";
import { latestVctResults } from "@esports-simulator/db/vct";
import { createTestRuntime } from "./runtime";

const start = new Date("2027-01-14T20:00:00Z");
const minutes = (value: number) => new Date(start.getTime() + value * 60_000);

function snapshot(now: Date, finished: boolean): KickoffSnapshot {
	return {
		collectedAt: now.toISOString(),
		matches: kickoffRegions.flatMap((region) =>
			kickoffFormat.series.map(({ key, bestOf }) => {
				const opening = key === "u1-1";
				const [a, b] = kickoffs[region].teams;
				assert.ok(a && b);
				return {
					id: `${region}-${key}`,
					region,
					startTime: start.toISOString(),
					bestOf: bestOf === 5 ? 5 : 3,
					state: opening && finished ? "completed" : "unstarted",
					teams: opening ? [a, b] : [null, null],
					score: opening && finished ? [2, 1] : [0, 0],
				};
			}),
		),
	};
}

test("Kickoff results are cached, survive source failures and reach the public API", async () => {
	const mf = await createTestRuntime();
	try {
		const db = createD1Store(
			(await mf.getD1Database("DB")) as unknown as D1Database,
		);
		const read = async () => {
			const response = await mf.dispatchFetch(
				"http://localhost/rpc/vct/kickoff",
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
		assert.equal((await syncKickoffResults(db, finished, start)).changed, true);
		assert.match(await read(), /americas-u1-1/);

		const unreachable = async () => {
			throw new Error("offline");
		};
		assert.equal(
			(await syncKickoffResults(db, unreachable, minutes(2))).changed,
			false,
		);
		const saved = await latestVctResults(db, "kickoff");
		await assert.rejects(
			syncKickoffResults(db, unreachable, minutes(5)),
			/offline/,
		);
		await assert.rejects(
			syncKickoffResults(db, async (now) => snapshot(now, false), minutes(5)),
			/removeu/,
		);
		assert.deepEqual(await latestVctResults(db, "kickoff"), saved);
		assert.equal(await latestVctResults(db, "lec-winter-2027"), undefined);
		assert.equal(
			(await syncKickoffResults(db, finished, minutes(5))).changed,
			true,
		);
	} finally {
		await mf.dispose();
	}
});
