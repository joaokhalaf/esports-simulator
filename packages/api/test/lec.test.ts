import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	type BracketFormat,
	type BracketResults,
	type BracketSeries,
	simulateBracket,
} from "../src/formats/bracket";
import { rankTeams } from "../src/formats/standings";
import {
	type LecMatch,
	resolveLec,
	validateLecSnapshot,
} from "../src/lec/results";
import { normalizeLec } from "../src/lec/sync";
import {
	emptyLecPicks,
	type LecReal,
	type LecState,
	lecPlayoffs,
	lecRegular,
	lecSchedule,
	lecTeams,
	lecWinter,
	parseLecPicks,
	setLecOpponent,
	setLecPick,
	simulateLec,
} from "../src/lec/winter";
import type { Score } from "../src/worlds/model";

type Played = [home: string, won: number, lost: number, away: string];
type Season = { regular: Played[]; playoffs: Played[] };
const seasons: Record<"spring" | "summer", Season> = JSON.parse(
	readFileSync(new URL("./fixtures/lec-2026.json", import.meta.url), "utf8"),
);
const noReal: LecReal = { regular: {}, playoffs: {}, opponent: null };
const fresh: LecState = { real: noReal, picks: emptyLecPicks };
const firstWins = ({ bestOf }: BracketSeries): Score => [
	Math.ceil(bestOf / 2),
	0,
];
const result = (home: string, won: number, lost: number, away: string) => ({
	teams: [home, away] as const,
	score: [won, lost] as Score,
	winner: won > lost ? home : away,
	loser: won > lost ? away : home,
});
const standingsOf = (season: Season) =>
	rankTeams(
		lecTeams.map(({ id }) => id),
		season.regular.map((match) => result(...match)),
	);
function seasonMatches({ regular, playoffs }: Season): LecMatch[] {
	const source = (id: string) => {
		const team = lecTeams.find((item) => item.id === id);
		assert.ok(team);
		const { sourceId, name, code, image } = team;
		return { sourceId, name, code, image };
	};
	return [...regular, ...playoffs].map(([home, won, lost, away], index) => ({
		id: String(index),
		startTime: new Date(Date.UTC(2027, 0, 15, index)).toISOString(),
		bestOf: index < regular.length ? 3 : 5,
		state: "completed",
		teams: [source(home), source(away)],
		score: [won, lost],
	}));
}

test("the LEC schedule is a full single round robin", () => {
	const pairs = lecRegular.series.map(({ key }) =>
		key
			.split(/-(?=[^-]+$)/)
			.sort()
			.join(),
	);
	assert.equal(lecSchedule.size, 45);
	assert.equal(new Set(pairs).size, 45);
	const { regular } = simulateLec(fresh);
	for (const { id } of lecTeams)
		assert.equal(regular.filter(({ teams }) => teams.includes(id)).length, 9);
});

test("game win rate outranks head-to-head, as in the 2026 Summer seeding", () => {
	const table = standingsOf(seasons.summer);
	assert.deepEqual(
		table.slice(0, 6).map(({ team }) => team),
		["karmine-corp", "vitality", "g2", "giantx", "navi", "movistar-koi"],
	);
	assert.equal(table[4]?.separatedBy, "gameRate");
	assert.deepEqual(
		standingsOf(seasons.spring)
			.slice(0, 6)
			.map(({ team }) => team),
		["vitality", "karmine-corp", "g2", "movistar-koi", "navi", "giantx"],
	);
});

for (const [name, opponent, places] of [
	["spring", 4, ["g2", "karmine-corp", "movistar-koi", "giantx"]],
	["summer", 4, ["g2", "movistar-koi", "karmine-corp", "navi"]],
] as const)
	test(`the real 2026 ${name} playoffs fit the bracket`, () => {
		const { real, unplaced } = resolveLec(
			seasonMatches(seasons[name]).toReversed(),
		);
		assert.equal(unplaced, 0);
		assert.equal(real.opponent, opponent);
		const { playoffs, placements } = simulateLec({
			real,
			picks: emptyLecPicks,
		});
		assert.ok(playoffs.every(({ origin }) => origin === "real"));
		assert.deepEqual(placements.slice(0, 4), places);
	});

test("ties go through head-to-head, then strength of victory, then last split", () => {
	const order = (teams: string[], matches: Played[]) =>
		rankTeams(
			teams,
			matches.map((match) => result(...match)),
		).map(({ team, separatedBy }) => [team, separatedBy]);
	assert.deepEqual(
		order(
			["a", "b", "c", "d"],
			[
				["b", 2, 0, "a"],
				["a", 2, 0, "c"],
				["d", 2, 0, "b"],
			],
		),
		[
			["d", null],
			["b", "wins"],
			["a", "headToHead"],
			["c", "wins"],
		],
	);
	assert.deepEqual(
		order(
			["a", "b", "x", "y"],
			[
				["a", 2, 0, "x"],
				["b", 2, 0, "y"],
				["y", 2, 0, "x"],
			],
		).slice(0, 2),
		[
			["b", null],
			["a", "strengthOfVictory"],
		],
	);
	assert.deepEqual(order(["a", "b"], []), [
		["a", null],
		["b", "previous"],
	]);
});

test("a team above the tie is placed and the rest restart the criteria", () => {
	const table = rankTeams(
		["c", "b", "a"],
		[
			result("a", 2, 1, "b"),
			result("b", 2, 1, "c"),
			result("c", 2, 1, "a"),
			result("a", 2, 0, "x"),
			result("b", 2, 0, "y"),
			result("c", 2, 0, "z"),
		],
	);
	assert.deepEqual(
		table.map(({ team, separatedBy }) => [team, separatedBy]),
		[
			["c", null],
			["b", "previous"],
			["a", "previous"],
		],
	);
});

test("playoffs open only after the regular season and reseed the losers", () => {
	const partial = simulateLec(fresh);
	assert.equal(partial.complete, false);
	assert.throws(() => setLecPick(fresh, "m1", [3, 0]));

	const picks = simulateLec(fresh, firstWins).picks;
	const regularOnly = { real: noReal, picks: { ...picks, playoffs: {} } };
	const { bracket } = simulateLec(regularOnly);
	const [s1, s2, s3, s4, s5, s6] = bracket.entrants;
	const after = (first: Score, second: Score) => {
		const one = setLecPick(regularOnly, "m1", first);
		const two = setLecPick({ real: noReal, picks: one }, "m2", second);
		const { playoffs } = simulateLec({ real: noReal, picks: two });
		return ["m3", "m4"].map(
			(key) => playoffs.find((series) => series.key === key)?.teams,
		);
	};
	assert.deepEqual(after([3, 0], [3, 0]), [
		[s4, s5],
		[s3, s6],
	]);
	assert.deepEqual(after([0, 3], [3, 0]), [
		[s3, s5],
		[s1, s6],
	]);
	assert.deepEqual(after([3, 0], [0, 3]), [
		[s4, s5],
		[s2, s6],
	]);
	const { playoffs } = simulateLec({
		real: noReal,
		picks: setLecOpponent(regularOnly, 3),
	});
	assert.deepEqual(playoffs[0]?.teams, [s1, s3]);
	assert.deepEqual(playoffs[1]?.teams, [s2, s4]);
});

test("changing a regular season result drops only the playoff picks it breaks", () => {
	const picks = simulateLec(fresh, firstWins).picks;
	const [key] = Object.keys(picks.regular);
	assert.ok(key);
	const cleared = setLecPick({ real: noReal, picks }, key, null);
	assert.equal(Object.keys(cleared.regular).length, 44);
	assert.deepEqual(cleared.playoffs, {});
	assert.deepEqual(parseLecPicks(JSON.parse(JSON.stringify(picks))), picks);
	assert.deepEqual(parseLecPicks({ opponent: 9 }), emptyLecPicks);
});

test("a first seed facing an unexpected team is reported, not guessed", () => {
	const { regular, playoffs } = seasons.summer;
	const [first, ...others] = playoffs;
	assert.ok(first);
	const wrong: Season = {
		regular,
		playoffs: others.map(([home, won, lost, away], index) =>
			index ? [home, won, lost, away] : ["karmine-corp", 3, 1, "navi"],
		),
	};
	const { real, unplaced } = resolveLec(seasonMatches(wrong));
	assert.equal(real.opponent, null);
	assert.equal(unplaced, 7);
});

test("the source feed is accepted only when it covers the whole split", () => {
	const now = new Date("2027-01-16T00:00:00Z");
	const raw = (count: number) => ({
		data: {
			esports: {
				pages: { older: null, newer: null },
				events: lecRegular.series.slice(0, count).map(({ key }, index) => ({
					id: key,
					startTime: "2027-01-15T16:00:00Z",
					state: index ? "unstarted" : "completed",
					tournament: { id: lecWinter.tournamentId },
					match: { strategy: { count: 3 } },
					matchTeams: [
						{
							teamId: "99322214695067838",
							name: "Team Vitality",
							code: "VIT",
							image: "http://static.lolesports.com/a.png",
							result: { gameWins: index ? 0 : 2 },
						},
						{
							teamId: "101383793572656373",
							name: "GIANTX",
							code: "GX",
							image: null,
							result: { gameWins: index ? 0 : 1 },
						},
					],
				})),
			},
		},
	});
	const snapshot = normalizeLec(raw(45), now);
	assert.deepEqual(validateLecSnapshot(snapshot), snapshot);
	assert.match(snapshot.matches[0]?.teams[0]?.image ?? "", /^https:/);
	assert.deepEqual(resolveLec(snapshot.matches).real.regular, {
		"vitality-giantx": { teams: ["vitality", "giantx"], score: [2, 1] },
	});
	assert.throws(() => normalizeLec(raw(44), now));
});

test("both opponent choices keep every seed in the bracket", () => {
	const seeds = ["1", "2", "3", "4", "5", "6"];
	const none: BracketResults = {};
	const formats: BracketFormat[] = Object.values(lecPlayoffs);
	for (const format of formats) {
		const { placements } = simulateBracket(
			format,
			{ entrants: seeds, real: none, picks: none },
			firstWins,
		);
		assert.deepEqual([...placements].sort(), seeds);
	}
});
