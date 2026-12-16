import assert from "node:assert/strict";
import test from "node:test";
import type { D1Database } from "@cloudflare/workers-types";
import type { LecSnapshot } from "@esports-simulator/api/lec/results";
import { syncLecResults } from "@esports-simulator/api/lec/sync";
import {
	lecRegular,
	lecSchedule,
	lecTeams,
} from "@esports-simulator/api/lec/winter";
import { createD1Store } from "@esports-simulator/db/d1/index";
import { latestVctResults } from "@esports-simulator/db/vct";
import { createTestRuntime } from "./runtime";

const start = new Date("2027-01-15T20:00:00Z");
const minutes = (value: number) => new Date(start.getTime() + value * 60_000);

function snapshot(now: Date, finished: boolean): LecSnapshot {
	const teamAt = (index: number) => {
		const team = lecTeams[index];
		assert.ok(team);
		return team;
	};
	return {
		collectedAt: now.toISOString(),
		matches: lecRegular.series.map(({ key, slots }, index) => {
			const [home, away] = slots.map((slot) =>
				teamAt(slot.from === "entrant" ? slot.index : -1),
			);
			assert.ok(home && away);
			const done = finished && index === 0;
			return {
				id: `source-${key}`,
				startTime: lecSchedule.get(key) ?? "",
				bestOf: 3,
				state: done ? "completed" : "unstarted",
				teams: [home, away],
				score: done ? [2, 1] : [0, 0],
			};
		}),
	};
}

test("LEC results are stored apart from VCT and reach the public API", async () => {
	const mf = await createTestRuntime();
	try {
		const db = createD1Store(
			(await mf.getD1Database("DB")) as unknown as D1Database,
		);
		const read = async () => {
			const response = await mf.dispatchFetch(
				"http://localhost/rpc/lec/winter",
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
		assert.equal((await syncLecResults(db, finished, start)).changed, true);
		assert.match(await read(), /source-vitality-giantx/);
		await assert.rejects(
			syncLecResults(db, async (now) => snapshot(now, false), minutes(5)),
			/removeu/,
		);
		assert.equal(
			(await syncLecResults(db, finished, minutes(2))).changed,
			false,
		);
		assert.equal(await latestVctResults(db, "kickoff"), undefined);
	} finally {
		await mf.dispose();
	}
});
