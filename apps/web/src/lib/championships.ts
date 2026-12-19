import { linkOptions } from "@tanstack/react-router";

const leagues = "https://static.lolesports.com/leagues/";
const logos: readonly (readonly [prefix: string, file: string])[] = [
	["Worlds", "1592594612171_WorldsDarkBG.png"],
	["MSI", "1592594634248_MSIDarkBG.png"],
	["First Stand", "1740042025201_RG_LOL_FIRST_STAND_LOGO_VOLT_ALPHA.png"],
	["LEC", "1592516184297_LEC-01-FullonDark.png"],
	["LCK", "lck-color-on-black.png"],
	["LPL", "1592516115322_LPL-01-FullonDark.png"],
	["LCP", "1733468139601_lcp-color-golden.png"],
	["LCS", "1706356907418_LCSNew-01-FullonDark.png"],
	["CBLOL", "cblol-logo-symbol-offwhite.png"],
	["Copa CBLOL", "cblol-logo-symbol-offwhite.png"],
	[
		"Kickoff Americas",
		"1757677856494_VCT23_INT_AMERICAS_Logo_MARK_RGB_Orange.png",
	],
	[
		"Kickoff EMEA",
		"1796921733025_2026_EMEA_Logo_MARK_01_RGB_VCT_EMEA_Logo_MARK_01_RGB_GREEN1.png",
	],
	["Kickoff Pacific", "1757677849568_VCT23_INT_PACIFIC_Logo_MARK_RGB_Blue.png"],
	["Kickoff CN", "1757677833011_VCT24_CN_Logo_Mark_RGB_Red.png"],
	["Masters", "1685263111965_VCT_SPARK_RGB_PURPLE.png"],
	["Champions", "1636575094815_VCT_Spark_Gold.png"],
	[
		"Esports World Cup",
		"1782814415024_EWC26_PRIMARY_ABBREVIATED_LOGO_WHITE.png",
	],
];
export function eventLogo(name: string) {
	const file = logos.find(([prefix]) => name.startsWith(prefix))?.[1];
	return file && `${leagues}${file}`;
}

type Picks = Record<string, unknown> | undefined;
const size = (picks: Picks) => Object.keys(picks ?? {}).length;

/** Every championship with a simulator, in the order the site lists them. */
export const championships = [
	{
		id: "lec",
		name: "LEC Winter 2027",
		short: "LEC Winter",
		game: "League of Legends",
		dates: "15 jan. a 14 mar.",
		format: "10 times, pontos corridos e playoffs",
		logo: eventLogo("LEC"),
		link: linkOptions({ to: "/simulacoes/lec" }),
		storageKey: "lec-winter-2027-picks-v1",
		count: (draft: { regular?: Picks; playoffs?: Picks }) =>
			size(draft.regular) + size(draft.playoffs),
	},
	{
		id: "cblol",
		name: "Copa CBLOL 2027",
		short: "Copa CBLOL",
		game: "League of Legends",
		dates: "23 jan. a 14 mar.",
		format: "8 times, fase regular, entrada e playoffs",
		logo: eventLogo("CBLOL"),
		link: linkOptions({ to: "/simulacoes/cblol" }),
		storageKey: "cblol-cup-2027-picks-v1",
		count: (draft: { regular?: Picks; knockout?: Picks }) =>
			size(draft.regular) + size(draft.knockout),
	},
	{
		id: "kickoff-americas",
		name: "VCT Americas Kickoff 2027",
		short: "Kickoff Americas",
		game: "Valorant",
		dates: "14 jan. a 7 fev.",
		format: "12 times, eliminação tripla",
		logo: eventLogo("Kickoff Americas"),
		link: linkOptions({ to: "/simulacoes/kickoff", search: {} }),
		storageKey: "vct-kickoff-2027-americas-picks-v1",
		count: size,
	},
	{
		id: "kickoff-emea",
		name: "VCT EMEA Kickoff 2027",
		short: "Kickoff EMEA",
		game: "Valorant",
		dates: "14 jan. a 7 fev.",
		format: "12 times, eliminação tripla",
		logo: eventLogo("Kickoff EMEA"),
		link: linkOptions({
			to: "/simulacoes/kickoff",
			search: { region: "emea" },
		}),
		storageKey: "vct-kickoff-2027-emea-picks-v1",
		count: size,
	},
	{
		id: "brasil",
		name: "Qualificatório brasileiro",
		short: "Qualificatório BR",
		game: "Valorant",
		dates: "20 nov. a 6 dez. de 2026",
		format: "16 times, suíço e playoffs",
		logo: `${leagues}1737130923079_66203e302897c.png`,
		link: linkOptions({ to: "/simulacoes/brasil" }),
		storageKey: "vct-brazil-2027-draft-v1",
		count: (draft: { picks?: Picks }) => size(draft.picks),
	},
	{
		id: "americas",
		name: "Classificatórias VCT Americas 2027",
		short: "Classificatórias",
		game: "Valorant",
		dates: "Nov. e dez. de 2026",
		format: "4 regiões, 4 vagas no Kickoff",
		logo: eventLogo("Kickoff Americas"),
		link: linkOptions({ to: "/simulacoes/americas" }),
		storageKey: "vct-americas-kickoff-qualifiers-2027-v1",
		count: (draft: { picks?: Picks }) => size(draft.picks),
	},
	{
		id: "worlds",
		name: "Worlds 2026",
		short: "Worlds 2026",
		game: "League of Legends",
		dates: "15 out. a 14 nov. de 2026",
		format: "19 times, suíço e playoffs",
		logo: eventLogo("Worlds"),
		link: linkOptions({ to: "/simulacoes/worlds" }),
		storageKey: "worlds-2026-draft-v1",
		count: (draft: { scenario?: { picks?: Picks } }) =>
			size(draft.scenario?.picks),
	},
] as const;
export type Championship = (typeof championships)[number];
export type ChampionshipId = Championship["id"];

export function championshipById(id: ChampionshipId): Championship {
	const found = championships.find((item) => item.id === id);
	if (!found) throw new Error(`Campeonato inexistente: ${id}.`);
	return found;
}

export function savedPicks({ storageKey, count }: Championship) {
	try {
		const draft: unknown = JSON.parse(
			localStorage.getItem(storageKey) ?? "null",
		);
		return draft && typeof draft === "object" ? count({ ...draft }) : 0;
	} catch {
		return 0;
	}
}
