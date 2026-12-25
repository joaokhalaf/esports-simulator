import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import { type Grid, officialMatches } from "../grid";
import { syncOfficialResults } from "../official-sync";
import { cblolCup, cblolTeams } from "./cup";
import { type CblolSnapshot, validateCblolSnapshot } from "./results";
import { cblolPollInterval } from "./schedule";

const gridIds = {
	los: "47946",
	red: "52573",
	furia: "47389",
	loud: "47960",
	keyd: "48173",
	pain: "3389",
	kabum: "46220",
	fluxo: "48070",
};

type Collect = (
	now: Date,
	current: CblolSnapshot | undefined,
) => Promise<CblolSnapshot>;

export const collectCblol =
	(grid: Grid): Collect =>
	async (now, current) =>
		validateCblolSnapshot({
			collectedAt: now.toISOString(),
			matches: officialMatches(
				await grid.tournament(cblolCup.gridId, {
					now,
					known: current?.matches,
				}),
				cblolTeams,
				gridIds,
			),
		});

export const syncCblolResults = (
	db: WorldsDatabase,
	collect: Collect,
	now = new Date(),
) =>
	syncOfficialResults(
		db,
		{
			id: "cblol-cup-2027",
			validate: validateCblolSnapshot,
			pollInterval: cblolPollInterval,
		},
		collect,
		now,
	);
