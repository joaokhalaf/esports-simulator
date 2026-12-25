import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	type CblolReal,
	type CblolState,
	cblolKnockout,
	cblolRegular,
	cblolSchedule,
	cblolTeams,
	emptyCblolPicks,
	parseCblolPicks,
	setCblolPath,
	setCblolPick,
	simulateCblol,
} from "../src/cblol/cup";
import { resolveCblol, validateCblolSnapshot } from "../src/cblol/results";
import {
	openSharedCblol,
	shareCblol,
	sharedCblolPicks,
	sharedCblolState,
} from "../src/cblol/share";
import { collectCblol } from "../src/cblol/sync";
import type { BracketSeries } from "../src/formats/bracket";
import type { GridSeries } from "../src/grid";
import type { Score } from "../src/worlds/model";
import { gridWith } from "./grid-series";

const fixture = (name: string) =>
	JSON.parse(
		readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
	);
/** The 2026 Cup, KaBuM! in LEVIATAN's place: same format, every series played. */
const cup2026 = validateCblolSnapshot(fixture("cblol-cup-2026.json"));
const noReal: CblolReal = { regular: {}, knockout: {}, path: null };
const fresh: CblolState = { real: noReal, picks: emptyCblolPicks };
const firstWins = ({ bestOf }: BracketSeries): Score => [
	Math.ceil(bestOf / 2),
	0,
];
const code = (id: string | null) =>
	cblolTeams.find((team) => team.id === id)?.code;

test("the regular season is a full single round robin in best of one", () => {
	const pairs = new Set(
		cblolRegular.series.map(({ slots }) =>
			JSON.stringify(slots.map((slot) => JSON.stringify(slot)).sort()),
		),
	);
	assert.equal(cblolRegular.series.length, 28);
	assert.equal(pairs.size, 28);
	assert.ok(cblolRegular.series.every(({ bestOf }) => bestOf === 1));
	assert.equal(cblolSchedule.get("los-furia"), "2027-01-23T16:00:00Z");
});

test("the real 2026 Cup replays series by series, first seed's choice included", () => {
	const official = resolveCblol(cup2026.matches);
	assert.equal(official.unplaced, 0);
	assert.equal(official.real.path, "q2");
	const season = simulateCblol({ real: official.real, picks: emptyCblolPicks });
	assert.deepEqual(
		season.standings.map(({ team }) => code(team)),
		["LOS", "RED", "FUR", "LOUD", "KEYD", "PAIN", "KBM", "FX"],
	);
	assert.ok(season.knockout.every(({ origin }) => origin === "real"));
	assert.deepEqual(
		season.knockout.map(({ key, teams }) => [key, ...teams.map(code)]),
		[
			["e1", "KEYD", "PAIN"],
			["e2", "KBM", "FX"],
			["e3", "PAIN", "KBM"],
			["q1", "FUR", "KBM"],
			["q2", "LOUD", "KEYD"],
			["s1", "LOS", "LOUD"],
			["s2", "RED", "FUR"],
			["l1", "KBM", "KEYD"],
			["l2", "FUR", "KBM"],
			["uf", "LOUD", "RED"],
			["l3", "LOS", "FUR"],
			["lf", "RED", "FUR"],
			["gf", "LOUD", "RED"],
		],
	);
	assert.deepEqual(season.placements.map(code), [
		"LOUD",
		"RED",
		"FUR",
		"LOS",
		"KBM",
		"KEYD",
		"PAIN",
		"FX",
	]);
});

test("before the first seed plays, only series independent of its choice are official", () => {
	const early = cup2026.matches.filter(
		({ startTime }) => startTime < "2026-02-08T00:00:00Z",
	);
	const official = resolveCblol(early);
	assert.equal(official.real.path, null);
	assert.deepEqual(Object.keys(official.real.knockout).sort(), [
		"e1",
		"e2",
		"e3",
		"q1",
		"q2",
	]);
});

test("a rematch of another length is reported, never forced into an earlier series", () => {
	// Without KEYD x PAIN (bo3), a later bo5 between them must not fill the play-in.
	const opening = cup2026.matches.find(
		({ bestOf, teams }) =>
			bestOf === 3 &&
			["KEYD", "PAIN"].every((id) => teams.some((team) => team?.code === id)),
	);
	assert.ok(opening);
	const matches = cup2026.matches.map((match) =>
		match === opening
			? { ...match, bestOf: 5 as const, score: [1, 3] as Score }
			: match,
	);
	const official = resolveCblol(matches);
	assert.equal(official.real.knockout.e1, undefined);
	assert.ok(official.unplaced > 0);
});

test("the knockout opens only after the regular season and seeds 5 to 8 play in", () => {
	assert.throws(() => setCblolPick(fresh, "e1", [2, 0]));
	const picks = setCblolPick(
		{ real: noReal, picks: simulateCblol(fresh, firstWins).picks },
		"e1",
		[0, 2],
	);
	const season = simulateCblol({ real: noReal, picks });
	const seeds = season.bracket.entrants;
	const e1 = season.knockout.find(({ key }) => key === "e1");
	assert.deepEqual(e1?.teams, [seeds[4], seeds[5]]);
	assert.equal(
		season.knockout.find(({ key }) => key === "q2")?.teams[1],
		seeds[5],
	);
});

test("the first seed faces the worse placed quarterfinal winner unless the user chooses", () => {
	const full = simulateCblol(fresh, firstWins).picks;
	const state = { real: noReal, picks: full };
	const season = simulateCblol(state);
	const seeds = season.bracket.entrants;
	const winners = ["q1", "q2"].map(
		(key) => season.knockout.find((item) => item.key === key)?.winner ?? "",
	);
	const worse = winners.toSorted(
		(a, b) => seeds.indexOf(b) - seeds.indexOf(a),
	)[0];
	assert.equal(season.automatic, true);
	assert.equal(
		season.knockout.find(({ key }) => key === "s1")?.teams[1],
		worse,
	);
	const other = season.path === "q1" ? "q2" : "q1";
	const chosen = simulateCblol({
		real: noReal,
		picks: setCblolPath(state, other),
	});
	assert.equal(chosen.automatic, false);
	assert.equal(chosen.path, other);
	assert.notEqual(
		chosen.knockout.find(({ key }) => key === "s1")?.teams[1],
		worse,
	);
});

test("a random fill survives being saved, with the first seed's choice automatic", () => {
	let seed = 7;
	const random = () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
	for (let round = 0; round < 200; round++) {
		const filled = simulateCblol(fresh, ({ bestOf }) => {
			const target = Math.ceil(bestOf / 2);
			return random() < 0.5 ? [target, 0] : [0, target];
		});
		const reopened = simulateCblol({ real: noReal, picks: filled.picks });
		assert.ok(filled.placements.every(Boolean));
		assert.deepEqual(reopened.placements, filled.placements);
	}
});

test("a shared simulation reopens with the same podium and confirms real results", () => {
	const official = resolveCblol(
		cup2026.matches.filter(({ bestOf }) => bestOf === 1),
	);
	const state = { real: official.real, picks: emptyCblolPicks };
	const season = simulateCblol(state, firstWins);
	const shared = openSharedCblol(shareCblol(season));
	assert.ok(shared);
	const reopened = simulateCblol(sharedCblolState(shared, official.real));
	assert.deepEqual(reopened.placements, season.placements);
	assert.ok(reopened.regular.every(({ origin }) => origin === "real"));
	assert.equal(openSharedCblol("abc"), null);
});

test("a shared link keeps the first seed's choice automatic until it is made", () => {
	const season = simulateCblol(fresh, (series) =>
		series.bracket === "regular" || series.bracket === "playIn"
			? firstWins(series)
			: undefined,
	);
	assert.equal(season.automatic, true);
	const shared = openSharedCblol(shareCblol(season));
	assert.ok(shared);
	const adopted = sharedCblolPicks(shared);
	assert.deepEqual(adopted, season.picks);

	const state = { real: noReal, picks: adopted };
	const afterQ1 = setCblolPick(state, "q1", [2, 0]);
	const picks = setCblolPick({ ...state, picks: afterQ1 }, "q2", [0, 2]);
	const continued = simulateCblol({ real: noReal, picks });
	const winner = (key: string) =>
		continued.knockout.find((item) => item.key === key)?.winner;
	const seeds = continued.bracket.entrants;
	const worse = [winner("q1"), winner("q2")].toSorted(
		(a, b) => seeds.indexOf(b ?? "") - seeds.indexOf(a ?? ""),
	)[0];
	assert.equal(continued.automatic, true);
	assert.equal(
		continued.knockout.find(({ key }) => key === "s1")?.teams[1],
		worse,
	);
});

test("a shared link keeps the choice the first seed made", () => {
	const season = simulateCblol(
		{ real: noReal, picks: { ...emptyCblolPicks, path: "q2" } },
		firstWins,
	);
	const shared = openSharedCblol(shareCblol(season));
	assert.equal(shared?.path, "q2");
});

test("GRID results are accepted only with the whole regular season", async () => {
	const now = new Date("2026-12-18T12:00:00Z");
	const gridIds: Record<string, string> = {
		los: "47946",
		red: "52573",
		furia: "47389",
		loud: "47960",
		keyd: "48173",
		pain: "3389",
		kabum: "46220",
		fluxo: "48070",
	};
	const gridTeam = (index: number) =>
		gridIds[cblolTeams[index]?.id ?? ""] ?? "";
	const pending = {
		officialId: undefined,
		state: "unstarted",
		score: [0, 0] as [number, number],
	} as const;
	const regular = cblolRegular.series.map(({ key, slots }): GridSeries => {
		const [home, away] = slots.map((slot) =>
			slot.from === "entrant" ? gridTeam(slot.index) : "",
		);
		return {
			...pending,
			id: key,
			startTime: "2027-01-23T16:00:00Z",
			bestOf: 1,
			teams: [home ?? "", away ?? ""],
		};
	});
	const playIn = ([3, 3, 5] as const).map(
		(bestOf, index): GridSeries => ({
			...pending,
			id: `play-in-${index}`,
			startTime: "2027-02-13T16:00:00Z",
			bestOf,
			teams: [null, null],
		}),
	);
	const snapshot = await collectCblol(gridWith([...regular, ...playIn]))(
		now,
		undefined,
	);
	assert.equal(snapshot.matches.length, 31);
	const official = resolveCblol(snapshot.matches);
	assert.equal(official.unplaced, 0);
	assert.equal(Object.keys(official.scheduled).length, 28);
	await assert.rejects(
		collectCblol(gridWith(regular.slice(1)))(now, undefined),
		/Cobertura incompleta/,
	);
	assert.equal(cblolKnockout.q1.series.length, 13);
	assert.deepEqual(parseCblolPicks({ bogus: true }), emptyCblolPicks);
});
