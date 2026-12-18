import assert from "node:assert/strict";
import test from "node:test";
import { type BracketSeries, simulateBracket } from "../src/formats/bracket";
import { confirmShared } from "../src/formats/share";
import {
	openSharedLec,
	sharedLecPicks,
	sharedLecState,
	shareLec,
} from "../src/lec/share";
import { emptyLecPicks, simulateLec } from "../src/lec/winter";
import { kickoffFormat, kickoffRegions, kickoffs } from "../src/vct/kickoff";
import { openSharedKickoff, shareKickoff } from "../src/vct/kickoff-share";
import type { Score } from "../src/worlds/model";

/** Goes through every possible score of a series. */
function variedScores() {
	let turn = 0;
	return ({ bestOf }: BracketSeries): Score => {
		const target = Math.ceil(bestOf / 2);
		const lost = turn % target;
		return turn++ % 3 ? [target, lost] : [lost, target];
	};
}
const noReal = { regular: {}, playoffs: {}, opponent: null };
const entrants = kickoffs.americas.teams.map(({ id }) => id);

test("a shared Kickoff opens with the same series, complete or not", () => {
	for (const region of kickoffRegions) {
		const teams = kickoffs[region].teams.map(({ id }) => id);
		const empty = { entrants: teams, real: {}, picks: {} };
		const full = simulateBracket(kickoffFormat, empty, variedScores());
		const fill = variedScores();
		const partial = simulateBracket(kickoffFormat, empty, (series) =>
			series.round === "Rodada 1" ? fill(series) : undefined,
		);
		for (const { series, picks } of [full, partial]) {
			const code = shareKickoff(region, series);
			assert.match(code, /^p[0-9a-z]+$/);
			assert.deepEqual(openSharedKickoff(region, code)?.picks, picks);
		}
	}
});

test("a shared LEC season keeps the table, the opponent choice and the playoffs", () => {
	for (const opponent of [3, 4] as const) {
		const season = simulateLec(
			{ real: noReal, picks: { ...emptyLecPicks, opponent } },
			variedScores(),
		);
		const shared = openSharedLec(shareLec(season));
		assert.ok(shared);
		assert.deepEqual(sharedLecPicks(shared), season.picks);
		assert.deepEqual(
			simulateLec(sharedLecState(shared, noReal)).placements,
			season.placements,
		);
	}
});

test("cut, edited or foreign codes never open as another simulation", () => {
	const { series } = simulateBracket(
		kickoffFormat,
		{ entrants, real: {}, picks: {} },
		variedScores(),
	);
	const code = shareKickoff("americas", series);
	for (let length = 0; length < code.length; length++)
		assert.equal(openSharedKickoff("americas", code.slice(0, length)), null);
	for (const other of [
		`${code}0`,
		code.replace(/[1-6]/, "0"),
		code.toUpperCase(),
		"x".repeat(code.length),
	])
		assert.equal(openSharedKickoff("americas", other), null);
	assert.equal(openSharedKickoff("emea", code), null);
	assert.equal(openSharedLec(code), null);
});

test("results stay as they were sent and only count as official when confirmed", () => {
	const real = {
		"u1-1": {
			teams: [entrants[0] ?? "", entrants[1] ?? ""] as [string, string],
			score: [2, 0] as Score,
		},
	};
	const { series } = simulateBracket(kickoffFormat, {
		entrants,
		real,
		picks: {},
	});
	const shared = openSharedKickoff(
		"americas",
		shareKickoff("americas", series),
	);
	assert.ok(shared);
	assert.deepEqual(confirmShared(shared, real), { real, picks: {} });
	assert.deepEqual(confirmShared(shared, {}), { real: {}, picks: real });
	const changed = { "u1-1": { ...real["u1-1"], score: [0, 2] as Score } };
	assert.deepEqual(confirmShared(shared, changed), { real: {}, picks: real });
});
