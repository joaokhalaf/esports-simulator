import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import { homeEvents, parseHomeEvents } from "../lolesports";
import { syncOfficialResults } from "../official-sync";
import { cblolCup } from "./cup";
import { type CblolSnapshot, validateCblolSnapshot } from "./results";
import { cblolPollInterval } from "./schedule";

export const normalizeCblol = (
	payload: unknown,
	collectedAt: Date,
): CblolSnapshot =>
	validateCblolSnapshot({
		collectedAt: collectedAt.toISOString(),
		matches: parseHomeEvents(payload).filter(
			({ tournamentId }) => tournamentId === cblolCup.tournamentId,
		),
	});

const collect = async (now: Date) =>
	normalizeCblol(
		await homeEvents({
			sport: ["lol"],
			leagues: [cblolCup.leagueId],
			eventDateStart: "2027-01-01",
			eventDateEnd: "2027-03-31",
			pageSize: 200,
		}),
		now,
	);

export const syncCblolResults = (
	db: WorldsDatabase,
	source = collect,
	now = new Date(),
) =>
	syncOfficialResults(
		db,
		{
			id: "cblol-cup-2027",
			validate: validateCblolSnapshot,
			pollInterval: cblolPollInterval,
		},
		source,
		now,
	);
