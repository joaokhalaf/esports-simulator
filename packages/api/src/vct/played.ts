import type { Score } from "../worlds/model";
import type { AmericasRegion } from "./americas";

type PlayedSeries = { bestOf: 3 | 5; score: Score };
type PlayedStages = {
	/** Swiss winners, in the order that builds the real playoff bracket. */
	seeds: string[];
	swiss: { round: number; teams: [string, string]; score: Score }[];
	/** Keyed by playoff series, with the score in bracket order. */
	playoffs: Record<string, PlayedSeries>;
};

export const americasPlayed: Record<AmericasRegion, PlayedStages> = {
	br: {
		seeds: [
			"SÓ TEM VELHO",
			"Team Solid",
			"2GAME",
			"Fluxo W7M",
			"Elevate",
			"Mafiosos",
			"BRASIL2002",
			"Next",
		],
		swiss: [
			{ round: 1, teams: ["Fluxo W7M", "0 intelecto"], score: [2, 0] },
			{ round: 1, teams: ["2GAME", "Master Bank"], score: [2, 0] },
			{ round: 1, teams: ["Team Solid", "ARRANCA DREAMS"], score: [2, 1] },
			{ round: 1, teams: ["Next", "SÓ TEM VELHO"], score: [0, 2] },
			{ round: 1, teams: ["Elevate", "Piranhas do Caribe"], score: [2, 0] },
			{ round: 1, teams: ["Manticore", "Arashi"], score: [2, 0] },
			{ round: 1, teams: ["BRASIL2002", "TIME DO B3M"], score: [2, 1] },
			{ round: 1, teams: ["GANGUE", "Mafiosos"], score: [0, 2] },
			{ round: 2, teams: ["2GAME", "BRASIL2002"], score: [2, 1] },
			{ round: 2, teams: ["Elevate", "Team Solid"], score: [1, 2] },
			{ round: 2, teams: ["Mafiosos", "SÓ TEM VELHO"], score: [0, 2] },
			{ round: 2, teams: ["Fluxo W7M", "Manticore"], score: [2, 1] },
			{ round: 2, teams: ["TIME DO B3M", "Master Bank"], score: [0, 2] },
			{
				round: 2,
				teams: ["ARRANCA DREAMS", "Piranhas do Caribe"],
				score: [2, 1],
			},
			{ round: 2, teams: ["Next", "GANGUE"], score: [2, 1] },
			{ round: 2, teams: ["Arashi", "0 intelecto"], score: [2, 0] },
			{ round: 3, teams: ["Manticore", "Next"], score: [1, 2] },
			{ round: 3, teams: ["Elevate", "Arashi"], score: [2, 1] },
			{ round: 3, teams: ["BRASIL2002", "ARRANCA DREAMS"], score: [2, 0] },
			{ round: 3, teams: ["Mafiosos", "Master Bank"], score: [2, 0] },
		],
		playoffs: {
			"upper-0": { bestOf: 3, score: [1, 2] },
			"upper-1": { bestOf: 3, score: [0, 2] },
			"upper-2": { bestOf: 3, score: [2, 1] },
			"upper-3": { bestOf: 3, score: [2, 0] },
			"semi-0": { bestOf: 3, score: [0, 2] },
			"semi-1": { bestOf: 3, score: [0, 2] },
			"lower-1-0": { bestOf: 3, score: [1, 2] },
			"lower-1-1": { bestOf: 3, score: [0, 2] },
			"lower-2-0": { bestOf: 3, score: [0, 2] },
			"lower-2-1": { bestOf: 3, score: [2, 1] },
			"lower-semi": { bestOf: 3, score: [0, 2] },
			"upper-final": { bestOf: 3, score: [1, 2] },
			"lower-final": { bestOf: 5, score: [2, 3] },
			"grand-final": { bestOf: 5, score: [3, 1] },
		},
	},
	na: {
		seeds: [
			"Cloud9",
			"Envy",
			"Shopify Rebellion Black",
			"YFP",
			"Oafs",
			"counterfeit",
			"Wildcard",
			"QoR Gaming",
		],
		swiss: [
			{ round: 1, teams: ["Cloud9", "counterfeit"], score: [2, 0] },
			{ round: 1, teams: ["Envy", "Yellow Dragon Gaming"], score: [2, 0] },
			{ round: 1, teams: ["YFP", "Wildcard"], score: [2, 1] },
			{ round: 1, teams: ["QoR Gaming", "Oafs"], score: [0, 2] },
			{ round: 1, teams: ["FlyQuest", "Masterclass"], score: [2, 1] },
			{
				round: 1,
				teams: ["Shopify Rebellion Black", "Xora Esports"],
				score: [2, 0],
			},
			{
				round: 1,
				teams: ["SAD Esports", "Winthrop University"],
				score: [0, 2],
			},
			{
				round: 1,
				teams: ["Shopify Rebellion Gold", "Maryville University"],
				score: [0, 2],
			},
			{ round: 2, teams: ["YFP", "Winthrop University"], score: [2, 0] },
			{ round: 2, teams: ["FlyQuest", "Envy"], score: [1, 2] },
			{ round: 2, teams: ["Oafs", "Shopify Rebellion Black"], score: [1, 2] },
			{ round: 2, teams: ["Cloud9", "Maryville University"], score: [2, 0] },
			{ round: 2, teams: ["Yellow Dragon Gaming", "Wildcard"], score: [1, 2] },
			{
				round: 2,
				teams: ["QoR Gaming", "Shopify Rebellion Gold"],
				score: [2, 1],
			},
			{ round: 2, teams: ["Masterclass", "counterfeit"], score: [0, 2] },
			{ round: 2, teams: ["Xora Esports", "SAD Esports"], score: [1, 2] },
			{ round: 3, teams: ["counterfeit", "FlyQuest"], score: [2, 0] },
			{ round: 3, teams: ["Wildcard", "Winthrop University"], score: [2, 0] },
			{
				round: 3,
				teams: ["Maryville University", "QoR Gaming"],
				score: [0, 2],
			},
			{ round: 3, teams: ["Oafs", "SAD Esports"], score: [2, 0] },
		],
		playoffs: {
			"upper-0": { bestOf: 3, score: [2, 0] },
			"upper-1": { bestOf: 3, score: [2, 0] },
			"upper-2": { bestOf: 3, score: [2, 1] },
			"upper-3": { bestOf: 3, score: [0, 2] },
			"semi-0": { bestOf: 3, score: [1, 2] },
			"semi-1": { bestOf: 3, score: [2, 0] },
			"lower-1-0": { bestOf: 3, score: [1, 2] },
			"lower-1-1": { bestOf: 3, score: [0, 2] },
			"lower-2-0": { bestOf: 3, score: [2, 0] },
			"lower-2-1": { bestOf: 3, score: [2, 0] },
			"lower-semi": { bestOf: 3, score: [0, 2] },
			"upper-final": { bestOf: 5, score: [3, 2] },
			"lower-final": { bestOf: 5, score: [3, 2] },
			"grand-final": { bestOf: 5, score: [1, 3] },
		},
	},
	"latam-north": {
		seeds: ["LEONES", "Fuego", "Chivas Esports", "BonBonBumContra"],
		swiss: [
			{ round: 1, teams: ["LEONES", "STREAMER ARENA"], score: [2, 0] },
			{ round: 1, teams: ["Fuego", "Chivas Esports"], score: [2, 1] },
			{ round: 1, teams: ["505", "Squirtle Rangers"], score: [2, 0] },
			{
				round: 1,
				teams: ["BonBonBumContra", "Old School Krew"],
				score: [2, 0],
			},
			{ round: 2, teams: ["LEONES", "BonBonBumContra"], score: [2, 0] },
			{ round: 2, teams: ["Fuego", "505"], score: [2, 0] },
			{ round: 2, teams: ["Chivas Esports", "Old School Krew"], score: [2, 0] },
			{
				round: 2,
				teams: ["STREAMER ARENA", "Squirtle Rangers"],
				score: [2, 1],
			},
			{ round: 3, teams: ["Chivas Esports", "505"], score: [2, 0] },
			{ round: 3, teams: ["BonBonBumContra", "STREAMER ARENA"], score: [2, 1] },
		],
		playoffs: {
			"upper-0": { bestOf: 3, score: [2, 1] },
			"upper-1": { bestOf: 3, score: [2, 0] },
			"upper-final": { bestOf: 3, score: [2, 0] },
			"lower-1": { bestOf: 3, score: [2, 0] },
			"lower-final": { bestOf: 5, score: [1, 3] },
			"grand-final": { bestOf: 5, score: [3, 0] },
		},
	},
	"latam-south": {
		seeds: ["EL LEGADO", "University War", "ARG.MIX", "9z"],
		swiss: [
			{ round: 1, teams: ["Fracasados ny", "ARG.MIX"], score: [0, 2] },
			{ round: 1, teams: ["University War", "KRÜ Blaze"], score: [2, 0] },
			{ round: 1, teams: ["9z", "EL LEGADO"], score: [1, 2] },
			{ round: 1, teams: ["Malajunta", "TRAMITE"], score: [0, 2] },
			{ round: 2, teams: ["University War", "ARG.MIX"], score: [2, 1] },
			{ round: 2, teams: ["TRAMITE", "EL LEGADO"], score: [0, 2] },
			{ round: 2, teams: ["9z", "Malajunta"], score: [2, 0] },
			{ round: 2, teams: ["KRÜ Blaze", "Fracasados ny"], score: [0, 2] },
			{ round: 3, teams: ["9z", "Fracasados ny"], score: [2, 0] },
			{ round: 3, teams: ["ARG.MIX", "TRAMITE"], score: [2, 0] },
		],
		playoffs: {
			"upper-0": { bestOf: 3, score: [0, 2] },
			"upper-1": { bestOf: 3, score: [2, 1] },
			"lower-1": { bestOf: 3, score: [2, 0] },
			"upper-final": { bestOf: 3, score: [2, 0] },
			"lower-final": { bestOf: 5, score: [3, 0] },
			"grand-final": { bestOf: 5, score: [3, 1] },
		},
	},
};

/** Final LATAM and LCQ scores, in bracket order. */
export const americasFinals = {
	"latam/final": { bestOf: 5, score: [0, 3] },
	"lcq/group-0": { bestOf: 3, score: [1, 2] },
	"lcq/group-1": { bestOf: 3, score: [0, 2] },
	"lcq/group-2": { bestOf: 3, score: [2, 1] },
	"lcq/final": { bestOf: 5, score: [3, 1] },
} satisfies Record<string, PlayedSeries>;
