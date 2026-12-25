import type { Score } from "../worlds/model";
import type { AmericasRegion } from "./americas";

// Curated snapshot. Never infer a score or an unannounced seed from qualification.
export const americasSnapshotDate = "25/12/2026";
export const americasSnapshotVersion = "2026-12-25-final" as const;
const invitesSource =
	"https://esportnow.com/news/valorant/riot-games-vct-2027-americas-kickoff-qualifier-invites/";
type PublishedMatch = { teams: [string, string]; score: Score; label: string };
type PublishedRegion = {
	qualified: string[];
	/** Teams that came from the second open qualifier. */
	open2: string[];
	invited: string[];
	sources: { label: string; url: string }[];
	note: string;
	matches: PublishedMatch[];
};
const match = (
	a: string,
	b: string,
	score: Score,
	label = "Série de classificação",
): PublishedMatch => ({ teams: [a, b], score, label });
export const americasPublished: Record<AmericasRegion, PublishedRegion> = {
	br: {
		qualified: [
			"TIME DO B3M",
			"GANGUE",
			"BRASIL2002",
			"Mafiosos",
			"Arashi",
			"Piranhas do Caribe",
		],
		open2: ["SÓ TEM VELHO", "ARRANCA DREAMS", "Master Bank", "0 intelecto"],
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
				label: "Fase suíça e playoffs · Liquipedia (CC BY-SA)",
				url: "https://liquipedia.net/valorant/VCT/2027/Americas/Kickoff/Brazil",
			},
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
		qualified: ["Winthrop University", "Masterclass", "Xora Esports", "Oafs"],
		open2: [
			"Maryville University",
			"Wildcard",
			"Yellow Dragon Gaming",
			"counterfeit",
		],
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
		note: "Quatro equipes classificadas em cada seletiva.",
		sources: [
			{
				label: "Fase suíça e playoffs · Liquipedia (CC BY-SA)",
				url: "https://liquipedia.net/valorant/VCT/2027/Americas/Kickoff/North_America",
			},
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
		qualified: ["STREAMER ARENA", "Squirtle Rangers"],
		open2: ["505", "Old School Krew"],
		invited: ["LEONES", "Chivas Esports", "BonBonBumContra", "Fuego"],
		note: "Duas equipes classificadas em cada seletiva.",
		sources: [
			{
				label: "Fase suíça e playoffs · Liquipedia (CC BY-SA)",
				url: "https://liquipedia.net/valorant/VCT/2027/Americas/Kickoff/Latin_America/North",
			},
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
		qualified: ["TRAMITE", "EL LEGADO", "ARG.MIX"],
		open2: ["Malajunta", "Fracasados ny"],
		invited: ["KRÜ Blaze", "9z", "University War"],
		note: "Três equipes classificadas na primeira seletiva e duas na segunda.",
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
	},
};
