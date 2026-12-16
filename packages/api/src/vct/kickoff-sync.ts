import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import { homeEvents, parseHomeEvents } from "../lolesports";
import { syncOfficialResults } from "../official-sync";
import { kickoffRegions, kickoffs } from "./kickoff";
import {
	type KickoffSnapshot,
	validateKickoffSnapshot,
} from "./kickoff-results";
import { kickoffPollInterval } from "./kickoff-schedule";

export const normalizeKickoff = (
	payload: unknown,
	collectedAt: Date,
): KickoffSnapshot =>
	validateKickoffSnapshot({
		collectedAt: collectedAt.toISOString(),
		matches: parseHomeEvents(payload).flatMap(({ tournamentId, ...match }) => {
			const region = kickoffRegions.find(
				(id) => kickoffs[id].tournamentId === tournamentId,
			);
			return region ? [{ ...match, region }] : [];
		}),
	});

const collect = async (now: Date) =>
	normalizeKickoff(
		await homeEvents({
			sport: ["val"],
			leagues: kickoffRegions.map((id) => kickoffs[id].leagueId),
			eventDateStart: "2027-01-01",
			eventDateEnd: "2027-02-28",
			pageSize: 200,
		}),
		now,
	);

export const syncKickoffResults = (
	db: WorldsDatabase,
	source = collect,
	now = new Date(),
) =>
	syncOfficialResults(
		db,
		{
			id: "kickoff",
			validate: validateKickoffSnapshot,
			pollInterval: kickoffPollInterval,
		},
		source,
		now,
	);
