import { z } from "zod";
import type { OfficialMatch } from "./formats/official";

const HOST = "https://api-op.grid.gg";
const bestOfByFormat = { Bo1: 1, Bo3: 3, Bo5: 5 } as const;
/** Results can be corrected shortly after a series ends. */
const REVIEW_WINDOW = 48 * 60 * 60_000;

const seriesSchema = z.object({
	id: z.string().regex(/^\d+$/),
	startTimeScheduled: z.string().datetime(),
	format: z.object({ nameShortened: z.enum(["Bo1", "Bo3", "Bo5"]) }),
	externalLinks: z.array(
		z.object({
			dataProvider: z.object({ name: z.string() }),
			externalEntity: z.object({ id: z.string() }),
		}),
	),
	teams: z
		.array(
			z.object({ baseInfo: z.object({ id: z.string(), name: z.string() }) }),
		)
		.length(2),
});
const seriesPageSchema = z.object({
	allSeries: z.object({
		totalCount: z.number(),
		edges: z.array(z.object({ node: seriesSchema })),
	}),
});
const stateSchema = z.object({
	started: z.boolean(),
	finished: z.boolean(),
	valid: z.boolean(),
	teams: z.array(z.object({ id: z.string(), score: z.number().int().min(0) })),
});
const statesSchema = z.record(z.string(), stateSchema.nullable());
type SeriesState = z.infer<typeof stateSchema>;

export type GridSeries = Pick<
	OfficialMatch,
	"id" | "startTime" | "bestOf" | "state" | "score"
> & {
	/** Match ID in LoL Esports, when GRID links one. */
	officialId: string | undefined;
	teams: [string | null, string | null];
};
export type Grid = {
	tournament: (
		id: string,
		options: {
			now: Date;
			known?: readonly Pick<GridSeries, "id" | "state" | "score">[];
		},
	) => Promise<GridSeries[]>;
};

const seriesQuery = `query TournamentSeries($id: ID!) {
	allSeries(
		first: 50
		filter: { tournament: { id: { in: [$id] }, includeChildren: { equals: true } }, types: [ESPORTS] }
		orderBy: StartTimeScheduled
	) {
		totalCount
		edges { node {
			id
			startTimeScheduled
			format { nameShortened }
			externalLinks { dataProvider { name } externalEntity { id } }
			teams { baseInfo { id name } }
		} }
	}
}`;
const statesQuery = (ids: readonly string[]) =>
	`{ ${ids
		.map(
			(id) =>
				`s${id}: seriesState(id: "${id}") { started finished valid teams { id score } }`,
		)
		.join(" ")} }`;

function result(
	state: SeriesState | null | undefined,
	teams: string[],
): Pick<GridSeries, "state" | "score"> {
	const [home, away] = teams.map(
		(id) => state?.teams.find((team) => team.id === id)?.score,
	);
	if (!state?.started || home === undefined || away === undefined)
		return { state: "unstarted", score: [0, 0] };
	return {
		state: state.finished && state.valid ? "completed" : "inProgress",
		score: [home, away],
	};
}

/** Client for Riot Games Open Access, served by GRID. */
export function createGrid(apiKey: string): Grid {
	async function query<Data>(
		path: string,
		schema: z.ZodType<Data>,
		body: { query: string; variables?: Record<string, string> },
	): Promise<Data> {
		const response = await fetch(`${HOST}${path}`, {
			method: "POST",
			headers: { "content-type": "application/json", "x-api-key": apiKey },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(30_000),
		});
		if (!response.ok)
			throw new Error(`A GRID respondeu HTTP ${response.status}.`);
		const { data, errors } = z
			.object({
				data: z.unknown(),
				errors: z.array(z.object({ message: z.string() })).optional(),
			})
			.parse(await response.json());
		if (errors?.length)
			throw new Error(`A GRID recusou a consulta: ${errors[0]?.message}`);
		return schema.parse(data);
	}

	return {
		async tournament(id, { now, known = [] }) {
			const { allSeries } = await query(
				"/central-data/graphql",
				seriesPageSchema,
				{ query: seriesQuery, variables: { id } },
			);
			const series = allSeries.edges.map(({ node }) => node);
			if (series.length !== allSeries.totalCount)
				throw new Error("A GRID devolveu uma lista parcial de partidas.");
			const settled = new Map(
				known
					.filter(({ state }) => state === "completed")
					.map((match) => [match.id, match]),
			);
			const started = series.filter((item) => {
				const age = now.getTime() - Date.parse(item.startTimeScheduled);
				return age >= 0 && (age < REVIEW_WINDOW || !settled.has(item.id));
			});
			const states = started.length
				? await query("/live-data-feed/series-state/graphql", statesSchema, {
						query: statesQuery(started.map((item) => item.id)),
					})
				: {};
			const asked = new Set(started.map((item) => item.id));

			return series.map((item) => {
				const ids = item.teams.map(({ baseInfo }) => baseInfo.id);
				const [home, away] = item.teams.map(({ baseInfo }) =>
					baseInfo.name.startsWith("TBD") ? null : baseInfo.id,
				);
				const kept = asked.has(item.id) ? undefined : settled.get(item.id);
				return {
					id: item.id,
					officialId: item.externalLinks.find(({ dataProvider }) =>
						["LOL", "VALORANT"].includes(dataProvider.name),
					)?.externalEntity.id,
					startTime: item.startTimeScheduled,
					bestOf: bestOfByFormat[item.format.nameShortened],
					teams: [home ?? null, away ?? null],
					...(kept
						? { state: kept.state, score: kept.score }
						: result(states[`s${item.id}`], ids)),
				};
			});
		},
	};
}

/** Joins GRID series with a team catalog, using the GRID ID of each team. */
export function officialMatches<Team extends { id: string }>(
	series: readonly GridSeries[],
	teams: readonly Team[],
	gridIds: Readonly<Record<string, string>>,
) {
	const byId = new Map(teams.map((team) => [gridIds[team.id], team]));
	return series.map(({ officialId, teams: pair, ...match }) => ({
		...match,
		teams: pair.map((id) => {
			if (id === null) return null;
			const team = byId.get(id);
			if (!team) throw new Error(`Equipe desconhecida na GRID: ${id}.`);
			return team;
		}),
	}));
}
