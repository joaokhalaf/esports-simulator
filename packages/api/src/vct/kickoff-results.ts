import { z } from "zod";
import {
	hasValidResult,
	officialMatchSchema,
	placeResults,
} from "../formats/official";
import {
	type KickoffRegion,
	type KickoffTeam,
	kickoffFormat,
	kickoffRegions,
	kickoffs,
} from "./kickoff";

const matchSchema = officialMatchSchema
	.extend({ region: z.enum(kickoffRegions) })
	.refine(hasValidResult, "Resultado final inválido.");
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

const nameSlot = (team: KickoffTeam, name: string | undefined) =>
	name ? { ...team, name, code: name.split(" ")[0] ?? name } : team;

/** `slots` names qualified teams by entrant id until Riot publishes their opening match. */
export function resolveKickoff(
	region: KickoffRegion,
	matches: readonly KickoffMatch[],
	slots: Readonly<Record<string, string | undefined>> = {},
) {
	const inRegion = matches.filter((match) => match.region === region);
	const teams = fillQualifierSlots(
		kickoffs[region].teams.map((team) => nameSlot(team, slots[team.id])),
		inRegion.toSorted((a, b) => a.startTime.localeCompare(b.startTime)),
	);
	const entrants = teams.map(({ id }) => id);
	return {
		teams,
		entrants,
		...placeResults(
			kickoffFormat,
			entrants,
			inRegion,
			new Map(teams.map(({ sourceId, id }) => [sourceId, id])),
		),
	};
}
