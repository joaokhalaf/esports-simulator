import { z } from "zod";
import { simulateBracket } from "../formats/bracket";
import {
	hasValidResult,
	officialMatchSchema,
	placeResults,
} from "../formats/official";
import {
	type LecOpponent,
	lecPlayoffs,
	lecRegular,
	lecStandings,
	lecTeams,
} from "./winter";

const matchSchema = officialMatchSchema.refine(
	hasValidResult,
	"Resultado final inválido.",
);
const playoffSeries = lecPlayoffs[4].series.length;
const snapshotSchema = z
	.object({
		collectedAt: z.string().datetime(),
		matches: z.array(matchSchema),
	})
	.refine(
		({ matches }) =>
			new Set(matches.map(({ id }) => id)).size === matches.length &&
			matches.filter(({ bestOf }) => bestOf === 3).length ===
				lecRegular.series.length &&
			matches.filter(({ bestOf }) => bestOf === 5).length <= playoffSeries,
		"Cobertura incompleta da LEC.",
	);
export type LecMatch = z.infer<typeof matchSchema>;
export type LecSnapshot = z.infer<typeof snapshotSchema>;
export const validateLecSnapshot = (value: unknown) =>
	snapshotSchema.parse(value);

const teamIds = new Map(lecTeams.map(({ sourceId, id }) => [sourceId, id]));
const entrants = lecTeams.map(({ id }) => id);

function chosenOpponent(
	seeds: readonly string[],
	matches: readonly LecMatch[],
): LecOpponent | null {
	const [first, , third, fourth] = seeds;
	const opening = matches
		.map(({ startTime, teams }) => ({
			startTime,
			ids: teams.map((team) => team && teamIds.get(team.sourceId)),
		}))
		.filter(({ ids }) => ids.includes(first))
		.sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
	if (opening?.ids.includes(third)) return 3;
	if (opening?.ids.includes(fourth)) return 4;
	return null;
}

export function resolveLec(matches: readonly LecMatch[]) {
	const regular = placeResults(
		lecRegular,
		entrants,
		matches.filter(({ bestOf }) => bestOf === 3),
		teamIds,
	);
	const { standings, complete } = lecStandings(
		simulateBracket(lecRegular, { entrants, real: regular.real, picks: {} })
			.series,
	);
	const seeds = standings.slice(0, 6).map(({ team }) => team);
	const knockout = complete ? matches.filter(({ bestOf }) => bestOf === 5) : [];
	const opponent = chosenOpponent(seeds, knockout);
	const playoffs = placeResults(
		lecPlayoffs[opponent ?? 4],
		seeds,
		opponent ? knockout : [],
		teamIds,
	);
	const ignored = opponent
		? 0
		: knockout.filter(({ state }) => state === "completed").length;
	return {
		real: { regular: regular.real, playoffs: playoffs.real, opponent },
		scheduled: { ...regular.scheduled, ...playoffs.scheduled },
		unplaced: regular.unplaced + playoffs.unplaced + ignored,
	};
}
