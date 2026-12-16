import { z } from "zod";
import { type BracketResult, simulateBracket } from "../formats/bracket";
import { scoreSchema, validScore } from "../worlds/model";
import {
	type KickoffRegion,
	type KickoffTeam,
	kickoffFormat,
	kickoffRegions,
	kickoffs,
} from "./kickoff";

const teamSchema = z.object({
	sourceId: z.string().min(1),
	name: z.string().min(1).max(100),
	code: z.string().min(1).max(20),
	image: z.string(),
});
const matchSchema = z
	.object({
		id: z.string().min(1),
		region: z.enum(kickoffRegions),
		startTime: z.string().datetime(),
		bestOf: z.union([z.literal(3), z.literal(5)]),
		state: z.enum(["unstarted", "inProgress", "completed"]),
		teams: z.tuple([teamSchema.nullable(), teamSchema.nullable()]),
		score: scoreSchema,
	})
	.refine(
		({ state, teams, score, bestOf }) =>
			state !== "completed" ||
			(teams.every(Boolean) && validScore(score, bestOf)),
		"Resultado final inválido.",
	);
const snapshotSchema = z
	.object({
		collectedAt: z.string().datetime(),
		matches: z.array(matchSchema),
	})
	.refine(
		({ matches }) =>
			new Set(matches.map(({ id }) => id)).size === matches.length &&
			kickoffRegions.every(
				(region) =>
					matches.filter((match) => match.region === region).length ===
					kickoffFormat.series.length,
			),
		"Cobertura incompleta do Kickoff.",
	);

export type KickoffMatch = z.infer<typeof matchSchema>;
export type KickoffSnapshot = z.infer<typeof snapshotSchema>;
export const validateKickoffSnapshot = (value: unknown) =>
	snapshotSchema.parse(value);

const samePair = (
	teams: readonly (string | null)[],
	other: readonly (string | null)[],
) => other.every((team) => team !== null && teams.includes(team));

function fillQualifierSlots(
	teams: readonly KickoffTeam[],
	matches: readonly KickoffMatch[],
): KickoffTeam[] {
	const known = new Set(teams.map(({ sourceId }) => sourceId).filter(Boolean));
	return teams.map((team, index) => {
		const partner = teams[index % 2 ? index - 1 : index + 1];
		if (team.sourceId || !partner?.sourceId) return team;
		const opening = matches.find(({ teams: pair }) =>
			pair.some((item) => item?.sourceId === partner.sourceId),
		);
		const found = opening?.teams.find(
			(item) => item && !known.has(item.sourceId),
		);
		return found ? { ...team, ...found } : team;
	});
}

/** Places every source match in the bracket by its teams, never by its order in the source. */
export function resolveKickoff(
	region: KickoffRegion,
	matches: readonly KickoffMatch[],
) {
	const remaining = matches
		.filter((match) => match.region === region)
		.sort((a, b) => a.startTime.localeCompare(b.startTime));
	const teams = fillQualifierSlots(kickoffs[region].teams, remaining);
	const ids = new Map(teams.map(({ sourceId, id }) => [sourceId, id]));
	const pairOf = (match: KickoffMatch) =>
		match.teams.map((team) => (team && ids.get(team.sourceId)) ?? null);
	const entrants = teams.map(({ id }) => id);
	const real: Record<string, BracketResult> = {};
	const scheduled: Record<string, KickoffMatch> = {};

	for (let progress = true; progress; ) {
		progress = false;
		const { series } = simulateBracket(kickoffFormat, {
			entrants,
			real,
			picks: {},
		});
		for (const {
			key,
			teams: [a, b],
		} of series) {
			if (scheduled[key] || !a || !b) continue;
			const index = remaining.findIndex((match) =>
				samePair([a, b], pairOf(match)),
			);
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
		teams,
		entrants,
		real,
		scheduled,
		unplaced: remaining.filter(({ state }) => state === "completed").length,
	};
}
