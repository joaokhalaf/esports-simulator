import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	americasRegionIds,
	americasTeams,
	applyAmericasPublished,
	newAmericasDraft,
	simulateAmericas,
} from "../src/vct/americas";
import { officialAmericas, officialBrazil } from "../src/vct/official-results";
import { validateVctSnapshot, vctIsStale } from "../src/vct/results";

const snapshot = validateVctSnapshot(
	JSON.parse(
		readFileSync(
			new URL("./fixtures/vlr-americas.json", import.meta.url),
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
	const first = snapshot.matches.find(({ eventId }) => eventId === 3183);
	assert.ok(first);
	const rest = snapshot.matches.filter((match) => match !== first);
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
	const collectedAt = "2026-12-21T04:05:00Z";
	assert.equal(
		vctIsStale(collectedAt, new Date("2026-12-22T04:10:00Z")),
		false,
	);
	assert.equal(vctIsStale(collectedAt, new Date("2026-12-22T05:00:00Z")), true);
	const during = "2026-11-21T12:00:00Z";
	assert.equal(vctIsStale(during, new Date("2026-11-21T12:10:00Z")), false);
	assert.equal(vctIsStale(during, new Date("2026-11-21T12:30:00Z")), true);
});

const publishedDraft = () =>
	americasRegionIds.reduce(
		(draft, region) => applyAmericasPublished(draft, region),
		newAmericasDraft(),
	);
function simulateOfficial(
	data = snapshot,
	draft = publishedDraft(),
	fill?: Parameters<typeof simulateAmericas>[1],
) {
	const official = officialAmericas(data);
	const result = simulateAmericas(draft, fill, official);
	const teams = americasTeams(draft, official);
	const name = (id: string | null) => (id ? teams.get(id)?.name : undefined);
	return { result, name };
}

test("every finished Americas stage comes from VLR and the pending LCQ final stays open", () => {
	const { result, name } = simulateOfficial();
	assert.deepEqual(
		Object.fromEntries(
			Object.entries(result.qualifiers).map(([slot, id]) => [slot, name(id)]),
		),
		{
			br: "2Game Esports",
			na: "Shopify Rebellion Black",
			latam: "9z Globant",
			lcq: undefined,
		},
	);
	assert.deepEqual(result.confirmed, {
		br: true,
		na: true,
		latam: true,
		lcq: false,
	});
	assert.deepEqual(
		result.lcqStandings.map(({ team, wins }) => [name(team), wins]),
		[
			["YFP", 2],
			["LEONES", 1],
			["ELEVATE", 0],
		],
	);
	const finals = result.matches.filter(({ region }) => region === "finals");
	assert.deepEqual(
		finals.map(({ origin }) => origin),
		["real", "real", "real", "real", null],
	);
	assert.deepEqual(finals.at(-1)?.teams.map(name), ["YFP", "LEONES"]);
	assert.ok(
		result.matches
			.filter(({ stage }) => stage === "swiss" || stage === "playoffs")
			.every(({ origin }) => origin === "real"),
	);
});

test("the LCQ final fills the last Kickoff slot as soon as VLR reports it", () => {
	const matches = snapshot.matches.map((match) =>
		match.eventId === 3180 && match.round === "Grand Final"
			? {
					...match,
					status: "completed" as const,
					outcome: {
						kind: "reported-score" as const,
						score: [1, 3] as [number, number],
					},
				}
			: match,
	);
	const { result, name } = simulateOfficial({ ...snapshot, matches });
	assert.equal(name(result.qualifiers.lcq), "LEONES");
	assert.equal(result.confirmed.lcq, true);
});

test("random simulation and example rosters never overwrite official results", () => {
	const real = (result: ReturnType<typeof simulateAmericas>) =>
		result.matches
			.filter(({ origin }) => origin === "real")
			.map(({ id, score }) => [id, score]);
	const untouched = simulateOfficial().result;
	const randomized = simulateOfficial(snapshot, publishedDraft(), () => [
		0, 3,
	]).result;
	assert.ok(real(untouched).length > 100);
	assert.deepEqual(real(randomized), real(untouched));
	const examples = simulateOfficial(snapshot, newAmericasDraft()).result;
	assert.ok(examples.matches.every(({ origin }) => origin !== "real"));
	assert.deepEqual(examples.confirmed, {
		br: false,
		na: false,
		latam: false,
		lcq: false,
	});
});
