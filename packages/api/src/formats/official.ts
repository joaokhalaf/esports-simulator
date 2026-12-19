import { z } from "zod";
import { scoreSchema, validScore } from "../worlds/model";
import {
	type BracketFormat,
	type BracketResult,
	simulateBracket,
} from "./bracket";

const teamSchema = z.object({
	sourceId: z.string().min(1),
	name: z.string().min(1).max(100),
	code: z.string().min(1).max(20),
	image: z.string(),
});
export const officialMatchSchema = z.object({
	id: z.string().min(1),
	startTime: z.string().datetime(),
	bestOf: z.union([z.literal(1), z.literal(3), z.literal(5)]),
	state: z.enum(["unstarted", "inProgress", "completed"]),
	teams: z.tuple([teamSchema.nullable(), teamSchema.nullable()]),
	score: scoreSchema,
});
export type OfficialMatch = z.infer<typeof officialMatchSchema>;

export const hasValidResult = ({
	state,
	teams,
	score,
	bestOf,
}: OfficialMatch) =>
	state !== "completed" || (teams.every(Boolean) && validScore(score, bestOf));

/** Places source matches in the bracket by their teams and length, never by their order in the source. */
export function placeResults<Match extends OfficialMatch>(
	format: BracketFormat,
	entrants: readonly string[],
	matches: readonly Match[],
	teamIds: ReadonlyMap<string, string>,
) {
	const remaining = matches.toSorted((a, b) =>
		a.startTime.localeCompare(b.startTime),
	);
	const pairOf = (match: Match) =>
		match.teams.map((team) => (team && teamIds.get(team.sourceId)) ?? null);
	const real: Record<string, BracketResult> = {};
	const scheduled: Record<string, Match> = {};

	for (let progress = true; progress; ) {
		progress = false;
		const { series } = simulateBracket(format, { entrants, real, picks: {} });
		for (const {
			key,
			bestOf,
			teams: [a, b],
		} of series) {
			if (scheduled[key] || !a || !b) continue;
			const index = remaining.findIndex((match) => {
				const pair = pairOf(match);
				return match.bestOf === bestOf && pair.includes(a) && pair.includes(b);
			});
			const [match] = index < 0 ? [] : remaining.splice(index, 1);
			if (!match) continue;
			const [first, second] = match.score;
			const score: typeof match.score =
				pairOf(match)[0] === a ? [first, second] : [second, first];
			scheduled[key] = { ...match, score };
			if (match.state !== "completed") continue;
			real[key] = { teams: [a, b], score };
			progress = true;
		}
	}
	return {
		real,
		scheduled,
		unplaced: remaining.filter(({ state }) => state === "completed").length,
	};
}
