import assert from "node:assert/strict";
import test from "node:test";
import {
	type BracketFormat,
	type BracketState,
	defineBracket,
	entrant,
	loserOf,
	setBracketPick,
	simulateBracket,
	winnerOf,
} from "../src/formats/bracket";
import { kickoffFormat, kickoffs } from "../src/vct/kickoff";
import type { Score } from "../src/worlds/model";
import history from "./fixtures/vct-kickoff-2026.json";

const emea = kickoffs.emea.teams.map(({ id }) => id);
const empty: BracketState = { entrants: emea, real: {}, picks: {} };
const favoriteWins = ({ bestOf }: { bestOf: number }): Score => [
	Math.ceil(bestOf / 2),
	0,
];

const format2026 = defineBracket({
	entrants: kickoffFormat.entrants,
	series: kickoffFormat.series
		.filter(({ key }) => key !== "gf")
		.map((series) => ({
			...series,
			bestOf: ["uf", "mf", "lf"].includes(series.key) ? 5 : 3,
		})),
	placements: [winnerOf("uf"), winnerOf("mf"), winnerOf("lf")],
});

for (const [name, tournament] of Object.entries(history.tournaments))
	test(`the bracket reproduces every ${name} 2026 pairing`, () => {
		const remaining = tournament.matches.map(({ teams, score }) => ({
			teams,
			score,
		}));
		const result = simulateBracket(
			format2026,
			{ entrants: tournament.entrants, real: {}, picks: {} },
			({ key, teams: [a, b] }) => {
				const index = remaining.findIndex(
					({ teams }) => teams.includes(a ?? "") && teams.includes(b ?? ""),
				);
				const [match] = index < 0 ? [] : remaining.splice(index, 1);
				const [first, second] = match?.score ?? [];
				assert.ok(
					match && first !== undefined && second !== undefined,
					`${key}: ${a} x ${b} was not played`,
				);
				return match.teams[0] === a ? [first, second] : [second, first];
			},
		);
		assert.equal(result.series.length, 30);
		assert.equal(remaining.length, 0);
	});

test("2027 adds a final between the upper and middle winners and qualifies three teams", () => {
	const result = simulateBracket(kickoffFormat, empty, favoriteWins);
	const get = (key: string) => result.series.find((item) => item.key === key);
	assert.equal(result.series.length, 31);
	assert.deepEqual(get("gf")?.teams, [get("uf")?.winner, get("mf")?.winner]);
	assert.deepEqual(result.placements, [
		get("gf")?.winner,
		get("gf")?.loser,
		get("lf")?.winner,
	]);
	assert.equal(new Set(result.placements).size, 3);
});

test("every other team leaves after exactly three losses, or two for a finalist", () => {
	let seed = 7;
	const random = () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
	for (let run = 0; run < 500; run++) {
		const { series, placements } = simulateBracket(
			kickoffFormat,
			empty,
			({ bestOf }) =>
				random() < 0.5
					? [Math.ceil(bestOf / 2), 0]
					: [0, Math.ceil(bestOf / 2)],
		);
		for (const team of emea) {
			const losses = series.filter(({ loser }) => loser === team).length;
			if (!placements.includes(team)) assert.equal(losses, 3);
			else assert.ok(losses <= 2);
		}
	}
});

test("changing an early pick discards only the series that depended on it", () => {
	const { picks } = simulateBracket(kickoffFormat, empty, favoriteWins);
	const changed = setBracketPick(
		kickoffFormat,
		{ ...empty, picks },
		"u1-1",
		[0, 2],
	);
	assert.deepEqual(changed["u1-1"]?.score, [0, 2]);
	assert.deepEqual(changed["u1-4"], picks["u1-4"]);
	assert.equal(changed["m1-1"], undefined);
	assert.deepEqual(
		setBracketPick(kickoffFormat, { ...empty, picks: changed }, "u1-1", null)[
			"u1-1"
		],
		undefined,
	);
});

test("official results win over picks and cannot be edited", () => {
	const teams: [string, string] = ["mix-my-miks", "gentle-mates"];
	const state: BracketState = {
		...empty,
		real: { "u1-1": { teams, score: [1, 2] } },
		picks: { "u1-1": { teams, score: [2, 0] } },
	};
	const { series, picks } = simulateBracket(kickoffFormat, state);
	assert.equal(series[0]?.origin, "real");
	assert.equal(series[0]?.winner, "gentle-mates");
	assert.equal(picks["u1-1"], undefined);
	assert.throws(() => setBracketPick(kickoffFormat, state, "u1-1", [2, 0]));
	assert.throws(
		() =>
			simulateBracket(kickoffFormat, {
				...empty,
				real: { "u1-1": { teams: ["fnatic", "bbl"], score: [2, 0] } },
			}),
		/incompatível/,
	);
});

test("invalid picks are rejected and undecided series stay open", () => {
	assert.throws(() => setBracketPick(kickoffFormat, empty, "u1-1", [1, 0]));
	assert.throws(() => setBracketPick(kickoffFormat, empty, "gf", [3, 0]));
	assert.throws(() => setBracketPick(kickoffFormat, empty, "nope", [2, 0]));
	assert.deepEqual(simulateBracket(kickoffFormat, empty).placements, [
		null,
		null,
		null,
	]);
});

test("a malformed format fails when it is defined", () => {
	const final = {
		key: "final",
		bracket: "final",
		round: "Final",
		bestOf: 3,
		slots: [entrant(0), entrant(1)],
	} as const;
	const base: BracketFormat = {
		entrants: 2,
		series: [final],
		placements: [winnerOf("final")],
	};
	assert.doesNotThrow(() => defineBracket(base));
	for (const broken of [
		{ ...base, entrants: 3 },
		{ ...base, series: [final, final] },
		{
			...base,
			series: [{ ...final, slots: [entrant(0), entrant(0)] as const }],
		},
		{ ...base, placements: [loserOf("missing")] },
	])
		assert.throws(() => defineBracket(broken));
});

test("both regions list twelve distinct teams", () => {
	for (const { teams } of Object.values(kickoffs))
		assert.equal(new Set(teams.map(({ id }) => id)).size, 12);
});
