import assert from "node:assert/strict";
import test from "node:test";
import { brazilPlayed, brazilResults, brazilSnapshot } from "../src/vct/brazil";
import { validScore } from "../src/worlds/model";

const name = (id: string | null) => brazilPlayed.teams.get(id ?? "")?.name;

test("the sixteen confirmed participants are the ones that played the Swiss stage", () => {
	const entrants = [
		...brazilSnapshot.open1,
		...brazilSnapshot.open2,
		...brazilSnapshot.invited,
	];
	assert.equal(entrants.length, 16);
	assert.deepEqual(
		new Set(brazilPlayed.standings.map(({ team }) => name(team))),
		new Set(entrants),
	);
});

test("the finished qualifier sends 2GAME to Kickoff and Elevate to the LCQ", () => {
	const { matches, standings, champion, runnerUp } = brazilPlayed;
	assert.equal(name(champion), "2GAME");
	assert.equal(name(runnerUp), "Elevate");
	assert.equal(standings.filter(({ wins }) => wins === 2).length, 8);
	assert.equal(standings.filter(({ losses }) => losses === 2).length, 8);
	assert.equal(matches.filter(({ stage }) => stage === "playoffs").length, 14);
	for (const { origin, score, bestOf } of matches) {
		assert.equal(origin, "real");
		assert.ok(score && validScore(score, bestOf));
	}
});

test("forfeits in the open qualifiers never become map scores", () => {
	assert.equal(
		brazilResults.find((match) => match.id === "open2-seed-2")?.outcome.kind,
		"forfeit",
	);
});
