import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import { homeEvents, parseHomeEvents } from "../lolesports";
import { syncOfficialResults } from "../official-sync";
import { type LecSnapshot, validateLecSnapshot } from "./results";
import { lecPollInterval } from "./schedule";
import { lecWinter } from "./winter";

export const normalizeLec = (
	payload: unknown,
	collectedAt: Date,
): LecSnapshot =>
	validateLecSnapshot({
		collectedAt: collectedAt.toISOString(),
		matches: parseHomeEvents(payload).filter(
			({ tournamentId }) => tournamentId === lecWinter.tournamentId,
		),
	});

const collect = async (now: Date) =>
	normalizeLec(
		await homeEvents({
			sport: ["lol"],
			leagues: [lecWinter.leagueId],
			eventDateStart: "2027-01-01",
			eventDateEnd: "2027-03-31",
			pageSize: 200,
		}),
		now,
	);

export const syncLecResults = (
	db: WorldsDatabase,
	source = collect,
	now = new Date(),
) =>
	syncOfficialResults(
		db,
		{
			id: "lec-winter-2027",
			validate: validateLecSnapshot,
			pollInterval: lecPollInterval,
		},
		source,
		now,
	);
