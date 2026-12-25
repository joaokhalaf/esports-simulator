import assert from "node:assert/strict";
import test from "node:test";
import { createGrid, officialMatches } from "../src/grid";

const now = new Date("2027-01-20T12:00:00Z");
const node = (id: string, startTimeScheduled: string, names = ["A", "B"]) => ({
	node: {
		id,
		startTimeScheduled,
		format: { nameShortened: "Bo3" },
		externalLinks: [
			{ dataProvider: { name: "LOL" }, externalEntity: { id: `lol-${id}` } },
		],
		teams: names.map((name, index) => ({
			baseInfo: { id: String(index + 1), name },
		})),
	},
});
const state = (finished: boolean, home: number, away: number) => ({
	started: true,
	finished,
	valid: true,
	teams: [
		{ id: "2", score: away },
		{ id: "1", score: home },
	],
});

async function withGrid<Value>(
	replies: Record<string, unknown>,
	run: (grid: ReturnType<typeof createGrid>, queries: string[]) => Value,
) {
	const original = globalThis.fetch;
	const queries: string[] = [];
	globalThis.fetch = async (input, init) => {
		const url = new URL(String(input));
		assert.equal(url.host, "api-op.grid.gg");
		assert.equal(new Headers(init?.headers).get("x-api-key"), "secret");
		queries.push(JSON.parse(String(init?.body)).query);
		return Response.json(replies[url.pathname]);
	};
	try {
		return await run(createGrid("secret"), queries);
	} finally {
		globalThis.fetch = original;
	}
}
const listed = (...edges: ReturnType<typeof node>[]) => ({
	data: { allSeries: { totalCount: edges.length, edges } },
});

test("scores follow the listed team order and future series are not asked for", async () => {
	await withGrid(
		{
			"/central-data/graphql": listed(
				node("10", "2027-01-20T08:00:00Z"),
				node("11", "2027-01-20T11:00:00Z"),
				node("12", "2027-01-21T11:00:00Z", ["TBD-1", "B"]),
			),
			"/live-data-feed/series-state/graphql": {
				data: { s10: state(true, 2, 1), s11: state(false, 0, 1) },
			},
		},
		async (grid, queries) => {
			const series = await grid.tournament("1", { now });
			assert.deepEqual(
				series.map(({ state, score, teams }) => [state, score, teams]),
				[
					["completed", [2, 1], ["1", "2"]],
					["inProgress", [0, 1], ["1", "2"]],
					["unstarted", [0, 0], [null, "2"]],
				],
			);
			assert.equal(series[0]?.officialId, "lol-10");
			assert.equal(queries.length, 2);
			assert.doesNotMatch(queries[1] ?? "", /s12/);
		},
	);
});

test("settled results are reused after two days and recent ones are checked again", async () => {
	const known = ["10", "11"].map((id) => ({
		id,
		state: "completed" as const,
		score: [2, 0] as [number, number],
	}));
	await withGrid(
		{
			"/central-data/graphql": listed(
				node("10", "2027-01-10T08:00:00Z"),
				node("11", "2027-01-20T08:00:00Z"),
			),
			"/live-data-feed/series-state/graphql": {
				data: { s11: state(true, 2, 1) },
			},
		},
		async (grid, queries) => {
			const series = await grid.tournament("1", { now, known });
			assert.deepEqual(
				series.map(({ score }) => score),
				[
					[2, 0],
					[2, 1],
				],
			);
			assert.doesNotMatch(queries[1] ?? "", /s10/);
		},
	);
});

test("rate limits and partial lists fail instead of publishing gaps", async () => {
	await withGrid(
		{
			"/central-data/graphql": {
				data: null,
				errors: [{ message: "You have exceeded your rate limit" }],
			},
		},
		(grid) => assert.rejects(grid.tournament("1", { now }), /rate limit/),
	);
	const partial = listed(node("10", "2027-01-21T08:00:00Z"));
	partial.data.allSeries.totalCount = 60;
	await withGrid({ "/central-data/graphql": partial }, (grid) =>
		assert.rejects(grid.tournament("1", { now }), /parcial/),
	);
});

test("a team missing from the catalog is refused", () => {
	const series = {
		id: "10",
		officialId: undefined,
		startTime: "2027-01-20T08:00:00Z",
		bestOf: 3 as const,
		state: "unstarted" as const,
		score: [0, 0] as [number, number],
		teams: ["1", null] as [string, null],
	};
	assert.deepEqual(
		officialMatches([series], [{ id: "a" }], { a: "1" })[0]?.teams,
		[{ id: "a" }, null],
	);
	assert.throws(
		() => officialMatches([series], [{ id: "a" }], { a: "9" }),
		/Equipe desconhecida/,
	);
});
