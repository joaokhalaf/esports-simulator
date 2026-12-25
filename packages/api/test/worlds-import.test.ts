import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { GridSeries } from "../src/grid";
import { importWorlds, normalizeWorlds } from "../src/worlds/import";
import { validateSnapshot } from "../src/worlds/model";
import { gridWith } from "./grid-series";

const snapshot = validateSnapshot(
	JSON.parse(
		readFileSync(new URL("../src/worlds/seed.json", import.meta.url), "utf8"),
	),
);
const gridIds: Record<string, string> = {
	"Cloud9 Kia": "47351",
	"Karmine Corp": "53165",
	FURIA: "47389",
	"MVK Esports": "52978",
	"Gen.G Esports": "47558",
	"Invictus Gaming": "47472",
	"Hanwha Life Esports": "406",
	"TOP ESPORTS": "375",
	"BILIBILI GAMING": "356",
	"Movistar KOI": "47619",
	"Anyone's Legend": "20483",
	"G2 Esports": "47380",
	"Dplus KIA": "48179",
	"Team Liquid Alienware": "47363",
	"CTBC Flying Oyster": "3946",
	LOS: "47946",
	T1: "47494",
	"Team Secret Whales": "54305",
	LYON: "54198",
};
const gridTeam = (id: string | null) => {
	const team = snapshot.teams.find((item) => item.id === id);
	return team ? (gridIds[team.name] ?? null) : null;
};
const series = snapshot.matches.map(
	(match, index): GridSeries => ({
		id: String(1000 + index),
		officialId: match.id,
		startTime: match.startTime,
		bestOf: match.bestOf,
		state: match.score ? "completed" : "unstarted",
		teams: [gridTeam(match.teams[0]), gridTeam(match.teams[1])],
		score: match.score ?? [0, 0],
	}),
);

test("GRID results keep the match, team and snapshot IDs of saved scenarios", () => {
	const imported = normalizeWorlds(series.toReversed());
	assert.deepEqual(imported.teams, snapshot.teams);
	assert.deepEqual(
		new Map(imported.matches.map((match) => [match.id, match])),
		new Map(snapshot.matches.map((match) => [match.id, match])),
	);
});

test("incomplete coverage and unknown teams are refused", () => {
	assert.throws(() => normalizeWorlds([]));
	assert.throws(() => normalizeWorlds(series.slice(1)));
	const [first, ...rest] = series;
	assert.ok(first);
	assert.throws(
		() => normalizeWorlds([{ ...first, teams: ["1", "2"] }, ...rest]),
		/Equipe desconhecida/,
	);
	assert.throws(
		() => normalizeWorlds([{ ...first, officialId: undefined }, ...rest]),
		/fora do formato/,
	);
});

test("simultaneous imports share one request and the result is cached", async () => {
	let requests = 0;
	const grid = {
		tournament: async () => {
			requests++;
			return series;
		},
	};
	const [a, b] = await Promise.all([importWorlds(grid), importWorlds(grid)]);
	assert.equal(a, b);
	assert.equal(await importWorlds(gridWith([])), a);
	assert.equal(requests, 1);
});
