import type { Score } from "../worlds/model";
import type { AmericasRegion } from "./americas";

// Curated snapshot. Never infer a score or an unannounced seed from qualification.
export const americasSnapshotVersion = "2026-12-25" as const;
const invitesSource =
	"https://esportnow.com/news/valorant/riot-games-vct-2027-americas-kickoff-qualifier-invites/";
type PublishedMatch = { teams: [string, string]; score: Score; label: string };
type PublishedSeries = { bestOf: 3 | 5; score: Score };
export type PublishedStages = {
	/** The eight or sixteen Swiss teams, in playoff seed order. */
	entrants: string[];
	swiss: { round: number; teams: [string, string]; score: Score }[];
	/** Keyed by playoff series, with the score in bracket order. */
	playoffs: Record<string, PublishedSeries>;
};
type PublishedRegion = {
	checkedAt: string;
	qualified: string[];
	invited: string[];
	sources: { label: string; url: string }[];
	note: string;
	matches: PublishedMatch[];
	stages?: PublishedStages;
};
const match = (
	a: string,
	b: string,
	score: Score,
	label = "Série de classificação",
): PublishedMatch => ({ teams: [a, b], score, label });
export const americasPublished: Record<AmericasRegion, PublishedRegion> = {
	br: {
		checkedAt: "11/11/2026",
		qualified: [
			"TIME DO B3M",
			"GANGUE",
			"BRASIL2002",
			"Mafiosos",
			"Arashi",
			"Piranhas do Caribe",
		],
		invited: [
			"Fluxo W7M",
			"2GAME",
			"Team Solid",
			"Next",
			"Elevate",
			"Manticore",
		],
		note: "Seis classificados: quatro pela chave principal e dois pela repescagem. GANGUE é o antigo elenco da Team Solid; a organização tem outra equipe convidada. A vitória de Piranhas do Caribe na repescagem foi por W.O.; não atribuímos placar de mapas.",
		sources: [
			{
				label: "Classificados · THESPIKE",
				url: "https://www.thespike.gg/br/valorant/news/valorant-veja-times-venceram-qualify-aberto-kickoff/9213",
			},
			{
				label: "Placares · VLR",
				url: "https://www.vlr.gg/event/3187/vct-2027-america-kickoff-brazil-open-qualifier/qualifier-1",
			},
			{ label: "Convidados", url: invitesSource },
		],
		matches: [
			match("Arashi", "TIME DO B3M", [0, 2]),
			match("CABO VERDE 2026", "GANGUE", [0, 2]),
			match("SÓ TEM VELHO", "BRASIL2002", [1, 2]),
			match("Piranhas do Caribe", "Mafiosos", [0, 2]),
			match("Arashi", "CABO VERDE 2026", [2, 1], "Repescagem"),
		],
	},
	na: {
		checkedAt: "11/11/2026",
		qualified: ["Winthrop University", "Masterclass", "Xora Esports", "Oafs"],
		invited: [
			"Cloud9",
			"Envy",
			"QoR Gaming",
			"FlyQuest",
			"YFP",
			"SAD Esports",
			"Shopify Rebellion Black",
			"Shopify Rebellion Gold",
		],
		note: "Quatro equipes classificadas na primeira seletiva. A ordem abaixo não representa o sorteio oficial da fase suíça.",
		sources: [
			{
				label: "Resultados · VLR",
				url: "https://www.vlr.gg/event/3186/vct-2027-america-kickoff-north-america-open-qualifier/qualifier-1",
			},
			{ label: "Convidados", url: invitesSource },
		],
		matches: [
			match("Wildcard", "Winthrop University", [0, 2]),
			match("counterfeit", "Masterclass", [0, 2]),
			match("Xora Esports", "Yellow Dragon Gaming", [2, 1]),
			match("Maryville University", "Oafs", [0, 2]),
		],
	},
	"latam-north": {
		checkedAt: "11/11/2026",
		qualified: ["STREAMER ARENA", "Squirtle Rangers"],
		invited: ["LEONES", "Chivas Esports", "BonBonBumContra", "Fuego"],
		note: "Duas equipes classificadas na primeira seletiva; pareamentos futuros ainda são cenários de simulação.",
		sources: [
			{
				label: "Resultados · VLR",
				url: "https://www.vlr.gg/event/3189/vct-2027-america-kickoff-latam-north-open-qualifier/qualifier-1",
			},
			{ label: "Convidados", url: invitesSource },
		],
		matches: [
			match("STREAMER ARENA", "Axolotitos Gaming", [2, 1]),
			match("Crimson Blade", "Squirtle Rangers", [1, 2]),
		],
	},
	"latam-south": {
		checkedAt: "25/12/2026",
		qualified: ["TRAMITE", "EL LEGADO"],
		invited: ["KRÜ Blaze", "9z", "University War", "Vaga pendente · LATAM Sul"],
		note: "ARG.MIX, Malajunta e Fracasados ny completaram a fase suíça. A fonte oficial não informa qual delas ocupou a vaga de convite e quais vieram da seletiva 2.",
		sources: [
			{
				label: "Fase suíça e playoffs · GRID",
				url: "https://grid.gg/riot-open-access/",
			},
			{
				label: "Resultados · VLR",
				url: "https://www.vlr.gg/event/3190/vct-2027-america-kickoff-latam-south-open-qualifier/qualifier-1",
			},
			{ label: "Convidados", url: invitesSource },
		],
		matches: [
			match("ARG.MIX", "TRAMITE", [0, 2]),
			match("duendecillo5", "EL LEGADO", [0, 2]),
		],
		stages: {
			entrants: [
				"EL LEGADO",
				"University War",
				"ARG.MIX",
				"9z",
				"Fracasados ny",
				"TRAMITE",
				"KRÜ Blaze",
				"Malajunta",
			],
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
	},
};

/** Teams of the LATAM final and the LCQ, with every score in bracket order. */
export const americasFinals = {
	latamNorth: "LEONES",
	runnersUp: { br: "Elevate", na: "YFP" },
	series: {
		"latam/final": { bestOf: 5, score: [0, 3] },
		"lcq/group-0": { bestOf: 3, score: [1, 2] },
		"lcq/group-1": { bestOf: 3, score: [0, 2] },
		"lcq/group-2": { bestOf: 3, score: [2, 1] },
		"lcq/final": { bestOf: 5, score: [3, 1] },
	} satisfies Record<string, PublishedSeries>,
};
