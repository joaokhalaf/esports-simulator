import type { Score } from "../worlds/model";
import {
	americasTeams,
	publishedAmericasDraft,
	simulateAmericas,
} from "./americas";
import { americasPublished, americasSnapshotDate } from "./published";

export const brazilSnapshot = {
	checkedAt: americasSnapshotDate,
	open1: [...americasPublished.br.qualified],
	open2: [...americasPublished.br.open2],
	invited: [...americasPublished.br.invited],
	sources: [
		{
			label: "Fase suíça e playoffs · Liquipedia (CC BY-SA)",
			url: "https://liquipedia.net/valorant/VCT/2027/Americas/Kickoff/Brazil",
		},
		{
			label: "Formato e datas · Riot Games",
			url: "https://valorantesports.com/pt-BR/news/2027-vct-americas-kickoff-brazil-qualifiers",
		},
		{
			label: "Seletivas e resultados · VLR",
			url: "https://www.vlr.gg/event/3187/vct-2027-america-kickoff-brazil-open-qualifier",
		},
		{
			label: "16 participantes · VLR",
			url: "https://www.vlr.gg/event/3183/vct-2027-america-kickoff-brazil-qualifier-playoffs/swiss-stage",
		},
		{
			label: "Classificados da seletiva 1 · THESPIKE",
			url: "https://www.thespike.gg/br/valorant/news/valorant-veja-times-venceram-qualify-aberto-kickoff/9213",
		},
	],
};

type RealResult = {
	id: string;
	stage: "Seletiva 1" | "Seletiva 2";
	teams: readonly [string, string];
	label: string;
	outcome:
		| { kind: "played"; score: Score }
		| { kind: "forfeit"; winner: string };
};

export const brazilResults: readonly RealResult[] = [
	...americasPublished.br.matches.map(
		(match, index): RealResult => ({
			id: `open1-${index}`,
			stage: "Seletiva 1",
			teams: match.teams,
			label: match.label,
			outcome: { kind: "played", score: match.score },
		}),
	),
	{
		id: "open2-quarter",
		stage: "Seletiva 2",
		teams: ["Master Bank", "OS RELAXADOS"],
		label: "Quartas de final",
		outcome: { kind: "played", score: [2, 0] },
	},
	{
		id: "open2-semi-1",
		stage: "Seletiva 2",
		teams: ["Master Bank", "ARRANCA DREAMS"],
		label: "Semifinal",
		outcome: { kind: "played", score: [0, 2] },
	},
	{
		id: "open2-semi-2",
		stage: "Seletiva 2",
		teams: ["SÓ TEM VELHO", "0 intelecto"],
		label: "Semifinal",
		outcome: { kind: "played", score: [2, 0] },
	},
	{
		id: "open2-seed-1",
		stage: "Seletiva 2",
		teams: ["ARRANCA DREAMS", "SÓ TEM VELHO"],
		label: "Definição de seed · 1–2",
		outcome: { kind: "played", score: [1, 2] },
	},
	{
		id: "open2-seed-2",
		stage: "Seletiva 2",
		teams: ["Master Bank", "0 intelecto"],
		label: "Definição de seed · 3–4",
		outcome: { kind: "forfeit", winner: "Master Bank" },
	},
];

function brazilOutcome() {
	const draft = publishedAmericasDraft();
	const { matches, regions } = simulateAmericas(draft);
	const { standings, final } = regions.br;
	return {
		matches: matches.filter(
			({ region, stage }) =>
				region === "br" && (stage === "swiss" || stage === "playoffs"),
		),
		teams: americasTeams(draft),
		standings,
		champion: final.winner,
		runnerUp: final.loser,
	};
}
/** The finished Swiss stage and playoffs. */
export const brazilPlayed = brazilOutcome();
