import assert from "node:assert/strict";
import test from "node:test";
import { type BracketSeries, simulateBracket } from "../src/formats/bracket";
import {
	type KickoffRegion,
	kickoffFormat,
	kickoffRegions,
	kickoffs,
} from "../src/vct/kickoff";
import {
	type KickoffMatch,
	resolveKickoff,
	validateKickoffSnapshot,
} from "../src/vct/kickoff-results";
import { normalizeKickoff } from "../src/vct/kickoff-sync";

const qualifiers: Record<string, string> = { latam: "900", lcq: "901" };

function played(region: KickoffRegion): {
	series: BracketSeries[];
	matches: KickoffMatch[];
} {
	const teams = kickoffs[region].teams;
	const { series } = simulateBracket(
		kickoffFormat,
		{ entrants: teams.map(({ id }) => id), real: {}, picks: {} },
		({ key, bestOf }) =>
			key.length % 2 ? [Math.ceil(bestOf / 2), 1] : [0, Math.ceil(bestOf / 2)],
	);
	const sourceTeam = (id: string | null) => {
		const team = teams.find((item) => item.id === id);
		assert.ok(team);
		return {
			sourceId: team.sourceId || (qualifiers[team.id] ?? ""),
			name: team.sourceId ? team.name : `Real ${team.id}`,
			code: team.code,
			image: "",
		};
	};
	return {
		series,
		matches: series.map(({ key, bestOf, teams: [a, b], score }, index) => {
			assert.ok(score);
			const swap = index % 2 === 1;
			return {
				id: `${region}-${key}`,
				region,
				startTime: new Date(Date.UTC(2027, 0, 14 + index)).toISOString(),
				bestOf: bestOf === 5 ? 5 : 3,
				state: "completed",
				teams: swap
					? [sourceTeam(b), sourceTeam(a)]
					: [sourceTeam(a), sourceTeam(b)],
				score: swap ? [score[1], score[0]] : score,
			};
		}),
	};
}

for (const region of kickoffRegions)
	test(`${region} results land in the right series, in any order and orientation`, () => {
		const { series, matches } = played(region);
		const resolved = resolveKickoff(region, [...matches].reverse());
		assert.equal(resolved.unplaced, 0);
		for (const { key, teams, score } of series) {
			assert.deepEqual(resolved.real[key], { teams, score }, key);
			assert.equal(resolved.scheduled[key]?.id, `${region}-${key}`);
		}
	});

test("qualifier slots take the real team as soon as its opening match is published", () => {
	const { matches } = played("americas");
	const opening = matches.map(
		(match, index): KickoffMatch => ({
			...match,
			state: "unstarted",
			teams: index < 4 ? match.teams : [null, null],
			score: [0, 0],
		}),
	);
	const { teams, real, scheduled } = resolveKickoff("americas", opening, {
		latam: "9z Globant",
		lcq: "YFP",
	});
	assert.equal(teams.find(({ id }) => id === "latam")?.name, "Real latam");
	assert.equal(teams.find(({ id }) => id === "lcq")?.sourceId, "901");
	assert.deepEqual(real, {});
	assert.deepEqual(Object.keys(scheduled), ["u1-1", "u1-2", "u1-3", "u1-4"]);
});

test("a live score is shown but never decides a series", () => {
	const { matches } = played("emea");
	const live = matches.map(
		(match, index): KickoffMatch => ({
			...match,
			state: index === 0 ? "inProgress" : "unstarted",
			score: index === 0 ? [1, 0] : [0, 0],
			teams: index === 0 ? match.teams : [null, null],
		}),
	);
	const { real, scheduled } = resolveKickoff("emea", live);
	assert.deepEqual(real, {});
	assert.deepEqual(scheduled["u1-1"]?.score, [1, 0]);
});

test("official results that contradict the bracket are reported, not forced in", () => {
	const { matches } = played("emea");
	const [first, second, ...rest] = matches;
	assert.ok(first && second);
	const wrong = [
		{ ...first, teams: [first.teams[0], second.teams[0]] } as KickoffMatch,
		second,
		...rest,
	];
	const { unplaced, real } = resolveKickoff("emea", wrong);
	assert.ok(unplaced > 0);
	assert.equal(real["u1-1"], undefined);
	assert.ok(real["u1-2"]);
});

const raw = (overrides: object = {}, pages = {}) => ({
	data: {
		esports: {
			events: kickoffRegions.flatMap((region) =>
				kickoffFormat.series.map(({ key, bestOf }) => ({
					id: `${region}-${key}`,
					startTime: "2027-01-14T16:00:00Z",
					state: "unstarted",
					tournament: { id: kickoffs[region].tournamentId },
					matchTeams: [0, 1].map(() => ({
						teamId: "0",
						name: "TBD",
						code: "TBD",
						image: null,
						result: null,
					})),
					match: { strategy: { count: bestOf } },
					...overrides,
				})),
			),
			pages: { older: null, newer: null, ...pages },
		},
	},
});

test("the source must deliver both complete tournaments", () => {
	const now = new Date("2027-01-10T00:00:00Z");
	const snapshot = normalizeKickoff(raw(), now);
	assert.equal(snapshot.matches.length, 62);
	assert.deepEqual(snapshot.matches[0]?.teams, [null, null]);
	assert.throws(
		() => normalizeKickoff(raw({}, { newer: "x" }), now),
		/parcial/,
	);
	assert.throws(() => normalizeKickoff(raw({ state: "completed" }), now));
	assert.throws(() => normalizeKickoff(raw({ state: "canceled" }), now));
	assert.throws(() =>
		validateKickoffSnapshot({
			...snapshot,
			matches: snapshot.matches.slice(1),
		}),
	);
});
