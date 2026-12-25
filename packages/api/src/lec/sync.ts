import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import { type Grid, officialMatches } from "../grid";
import { syncOfficialResults } from "../official-sync";
import { type LecSnapshot, validateLecSnapshot } from "./results";
import { lecPollInterval } from "./schedule";
import { lecTeams, lecWinter } from "./winter";

const gridIds = {
	"karmine-corp": "53165",
	vitality: "47370",
	g2: "47380",
	giantx: "53168",
	navi: "55749",
	"movistar-koi": "47619",
	fnatic: "47376",
	sk: "353",
	heretics: "47435",
	shifters: "52661",
};

type Collect = (
	now: Date,
	current: LecSnapshot | undefined,
) => Promise<LecSnapshot>;

export const collectLec =
	(grid: Grid): Collect =>
	async (now, current) =>
		validateLecSnapshot({
			collectedAt: now.toISOString(),
			matches: officialMatches(
				await grid.tournament(lecWinter.gridId, {
					now,
					known: current?.matches,
				}),
				lecTeams,
				gridIds,
			),
		});

export const syncLecResults = (
	db: WorldsDatabase,
	collect: Collect,
	now = new Date(),
) =>
	syncOfficialResults(
		db,
		{
			id: "lec-winter-2027",
			validate: validateLecSnapshot,
			pollInterval: lecPollInterval,
		},
		collect,
		now,
	);
