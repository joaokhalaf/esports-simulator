import { z } from "zod";
import { simulateBracket } from "../formats/bracket";
import {
	hasValidResult,
	officialMatchSchema,
	placeResults,
} from "../formats/official";
import {
	type CblolPath,
	cblolKnockout,
	cblolOpening,
	cblolRegular,
	cblolStandings,
	cblolTeams,
} from "./cup";

const matchSchema = officialMatchSchema.refine(
	hasValidResult,
	"Resultado final inválido.",
);
const knockoutOf = (bestOf: number) =>
	cblolKnockout.q1.series.filter((item) => item.bestOf === bestOf).length;
const snapshotSchema = z
	.object({
		collectedAt: z.string().datetime(),
		matches: z.array(matchSchema),
	})
	.refine(
		({ matches }) =>
			new Set(matches.map(({ id }) => id)).size === matches.length &&
			matches.filter(({ bestOf }) => bestOf === 1).length ===
				cblolRegular.series.length &&
			matches.filter(({ bestOf }) => bestOf === 3).length <= knockoutOf(3) &&
			matches.filter(({ bestOf }) => bestOf === 5).length <= knockoutOf(5),
		"Cobertura incompleta da Copa CBLOL.",
	);
export type CblolMatch = z.infer<typeof matchSchema>;
export type CblolSnapshot = z.infer<typeof snapshotSchema>;
export const validateCblolSnapshot = (value: unknown) =>
	snapshotSchema.parse(value);

const teamIds = new Map(cblolTeams.map(({ sourceId, id }) => [sourceId, id]));
const entrants = cblolTeams.map(({ id }) => id);

/** Series whose teams do not depend on the first seed's choice. */
const beforeChoice = new Set(["e1", "e2", "e3", "q1", "q2", "l1"]);

/** The first seed's first knockout series shows which quarterfinal winner it chose. */
function chosenPath(
	seeds: readonly string[],
	matches: readonly CblolMatch[],
): CblolPath | null {
	const placed = placeResults(cblolOpening, seeds, matches, teamIds);
	const { series } = simulateBracket(cblolOpening, {
		entrants: seeds,
		real: placed.real,
		picks: {},
	});
	const winner = (key: string) =>
		series.find((item) => item.key === key)?.winner;
	const opening = matches
		.map(({ startTime, teams }) => ({
			startTime,
			ids: teams.map((team) => team && teamIds.get(team.sourceId)),
		}))
		.filter(({ ids }) => ids.includes(seeds[0]))
		.sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
	for (const path of ["q1", "q2"] as const) {
		const opponent = winner(path);
		if (opponent && opening?.ids.includes(opponent)) return path;
	}
	return null;
}

export function resolveCblol(matches: readonly CblolMatch[]) {
	const regular = placeResults(
		cblolRegular,
		entrants,
		matches.filter(({ bestOf }) => bestOf === 1),
		teamIds,
	);
	const { standings, complete } = cblolStandings(
		simulateBracket(cblolRegular, { entrants, real: regular.real, picks: {} })
			.series,
	);
	const seeds = standings.map(({ team }) => team);
	const later = complete ? matches.filter(({ bestOf }) => bestOf > 1) : [];
	const path = chosenPath(seeds, later);
	const knockout = placeResults(
		cblolKnockout[path ?? "q1"],
		seeds,
		later,
		teamIds,
	);
	const keep = <Value>(record: Record<string, Value>) =>
		path
			? record
			: Object.fromEntries(
					Object.entries(record).filter(([key]) => beforeChoice.has(key)),
				);
	const real = keep(knockout.real);
	return {
		real: { regular: regular.real, knockout: real, path },
		scheduled: { ...regular.scheduled, ...keep(knockout.scheduled) },
		unplaced:
			regular.unplaced +
			knockout.unplaced +
			Object.keys(knockout.real).length -
			Object.keys(real).length,
	};
}
