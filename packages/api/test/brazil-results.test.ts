import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { officialBrazil } from "../src/vct/brazil-results";
import { validateVctSnapshot, vctIsStale } from "../src/vct/results";

const snapshot = validateVctSnapshot(
	JSON.parse(
		readFileSync(
			new URL("./fixtures/vlr-brazil-final.json", import.meta.url),
			"utf8",
		),
	),
);

test("the finished Brazilian qualifier becomes a locked official bracket", () => {
	const result = officialBrazil(snapshot);
	assert.ok(result);
	assert.equal(result.teams.get(result.champion ?? "")?.name, "2GAME");
	assert.equal(result.teams.get(result.runnerUp ?? "")?.name, "Elevate");
	assert.equal(result.matches.length, 34);
	assert.ok(result.matches.every(({ origin }) => origin === "real"));
	assert.equal(result.standings.filter(({ losses }) => losses === 2).length, 8);
	const playoffTeams = new Set(
		result.matches
			.filter(({ stage }) => stage === "playoffs")
			.flatMap(({ teams }) => teams),
	);
	assert.deepEqual(playoffTeams, new Set(result.qualified));
});

test("an unfinished, incomplete or unrecognized tournament is never shown as official", () => {
	const [first, ...rest] = snapshot.matches;
	assert.ok(first);
	for (const matches of [
		[],
		rest,
		[{ ...first, status: "live" as const }, ...rest],
		[{ ...first, outcome: { kind: "unavailable" as const } }, ...rest],
		[
			{
				...first,
				outcome: {
					kind: "reported-score" as const,
					score: [1, 0] as [number, number],
				},
			},
			...rest,
		],
		[
			{ ...first, teams: ["Time novo", first.teams[1]] as [string, string] },
			...rest,
		],
	])
		assert.equal(officialBrazil({ ...snapshot, matches }), null);
});

test("collected results only look stale after a collection was missed", () => {
	const collectedAt = "2026-12-16T04:05:00Z";
	assert.equal(
		vctIsStale(collectedAt, new Date("2026-12-17T04:10:00Z")),
		false,
	);
	assert.equal(vctIsStale(collectedAt, new Date("2026-12-17T05:00:00Z")), true);
	const during = "2026-11-21T12:00:00Z";
	assert.equal(vctIsStale(during, new Date("2026-11-21T12:10:00Z")), false);
	assert.equal(vctIsStale(during, new Date("2026-11-21T12:30:00Z")), true);
});
