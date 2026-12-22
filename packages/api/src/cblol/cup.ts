import { z } from "zod";
import {
	type BracketFormat,
	type BracketResults,
	type BracketSeries,
	defineBracket,
	entrant,
	loserOf,
	parseBracketPicks,
	type SeriesSlot,
	type SeriesSpec,
	seededLoserOf,
	setBracketPick,
	simulateBracket,
	winnerOf,
} from "../formats/bracket";
import { rankTeams } from "../formats/standings";
import type { Score } from "../worlds/model";

const team = (
	id: string,
	name: string,
	code: string,
	sourceId: string,
	image: string,
) => ({
	id,
	name,
	code,
	sourceId,
	image: `https://static.lolesports.com/teams/${image}`,
});
export type CblolTeam = ReturnType<typeof team>;

/** In 2026 Cup regular season order, KaBuM! in LEVIATAN's place. The last tiebreak. */
export const cblolTeams: readonly CblolTeam[] = [
	team(
		"los",
		"LOS",
		"LOS",
		"109480204628225868",
		"1784013312149_LOS-OLaranja.png",
	),
	team(
		"red",
		"RED Kalunga",
		"RED",
		"99566408221961358",
		"1631820575924_red-2021-worlds.png",
	),
	team("furia", "FURIA", "FUR", "100205576309502431", "FURIA---black.png"),
	team(
		"loud",
		"LOUD",
		"LOUD",
		"105397404796640412",
		"Logo-LOUD-Esports_Original.png",
	),
	team(
		"keyd",
		"Keyd Stars",
		"KEYD",
		"99566408219409348",
		"1796663881885_elmo-keyd1.png",
	),
	team(
		"pain",
		"paiN Gaming",
		"PAIN",
		"99566408217955692",
		"1674657011011_pain_logo_white.png",
	),
	team(
		"kabum",
		"KaBuM! Esports",
		"KBM",
		"105549995617170853",
		"1774199720854_kbm_c_w.png",
	),
	team(
		"fluxo",
		"Fluxo W7M",
		"FX",
		"109480056092207899",
		"1766161431111_LogoColorida.png",
	),
];

export const cblolCup = {
	name: "Copa CBLOL 2027",
	tournamentId: "117710290554180417",
	leagueId: "98767991332355509",
	dates: "23 jan. a 14 mar.",
	region: "Brasil",
	sources: [
		{
			name: "lolesports.com",
			url: "https://lolesports.com/pt-BR/news/copa-cblol-2027-tudo-que-voce-precisa-saber",
		},
	],
} as const;

type Fixture = readonly [
	week: number,
	startTime: string,
	home: string,
	away: string,
];
const fixtures: readonly Fixture[] = [
	[1, "2027-01-23T16:00:00Z", "los", "furia"],
	[1, "2027-01-23T17:00:00Z", "kabum", "pain"],
	[1, "2027-01-23T18:00:00Z", "fluxo", "keyd"],
	[1, "2027-01-23T19:00:00Z", "loud", "pain"],
	[1, "2027-01-23T20:00:00Z", "red", "keyd"],
	[1, "2027-01-24T16:00:00Z", "furia", "loud"],
	[1, "2027-01-24T17:00:00Z", "pain", "fluxo"],
	[1, "2027-01-24T18:00:00Z", "loud", "red"],
	[1, "2027-01-24T19:00:00Z", "keyd", "los"],
	[1, "2027-01-24T20:00:00Z", "fluxo", "kabum"],
	[2, "2027-01-30T16:00:00Z", "pain", "keyd"],
	[2, "2027-01-30T17:00:00Z", "red", "furia"],
	[2, "2027-01-30T18:00:00Z", "kabum", "loud"],
	[2, "2027-01-30T19:00:00Z", "los", "red"],
	[2, "2027-01-30T20:00:00Z", "furia", "fluxo"],
	[2, "2027-01-31T16:00:00Z", "red", "kabum"],
	[2, "2027-01-31T17:00:00Z", "keyd", "furia"],
	[2, "2027-01-31T18:00:00Z", "kabum", "los"],
	[2, "2027-01-31T19:00:00Z", "loud", "fluxo"],
	[2, "2027-01-31T20:00:00Z", "los", "pain"],
	[3, "2027-02-06T16:00:00Z", "keyd", "loud"],
	[3, "2027-02-06T17:00:00Z", "fluxo", "los"],
	[3, "2027-02-06T18:00:00Z", "pain", "red"],
	[3, "2027-02-06T19:00:00Z", "furia", "kabum"],
	[3, "2027-02-07T16:00:00Z", "red", "fluxo"],
	[3, "2027-02-07T17:00:00Z", "loud", "los"],
	[3, "2027-02-07T18:00:00Z", "pain", "furia"],
	[3, "2027-02-07T19:00:00Z", "kabum", "keyd"],
];
const entrantOf = (id: string) =>
	entrant(cblolTeams.findIndex((item) => item.id === id));

export const cblolSchedule: ReadonlyMap<string, string> = new Map(
	fixtures.map(([, startTime, home, away]) => [`${home}-${away}`, startTime]),
);
export const cblolRegular: BracketFormat = {
	entrants: cblolTeams.length,
	series: fixtures.map(([week, , home, away]) => ({
		key: `${home}-${away}`,
		bracket: "regular",
		round: `Semana ${week}`,
		bestOf: 1,
		slots: [entrantOf(home), entrantOf(away)],
	})),
	placements: [],
};

const series = (
	key: string,
	bracket: "playIn" | "upper" | "lower" | "final",
	round: string,
	bestOf: 3 | 5,
	a: SeriesSlot,
	b: SeriesSlot,
): SeriesSpec => ({ key, bracket, round, bestOf, slots: [a, b] });

/** Which quarterfinal winner the first seed faces in the upper semifinal. */
export const cblolPaths = ["q1", "q2"] as const;
export type CblolPath = (typeof cblolPaths)[number];

/** Entrants in regular season order. Seeds 5 to 8 play in, 3 to 6 meet in the quarterfinals. */
const knockout = (path: CblolPath) => {
	const other = path === "q1" ? "q2" : "q1";
	return defineBracket({
		entrants: 8,
		series: [
			series("e1", "playIn", "Rodada 1", 3, entrant(4), entrant(5)),
			series("e2", "playIn", "Rodada 1", 3, entrant(6), entrant(7)),
			series("e3", "playIn", "Última vaga", 5, loserOf("e1"), winnerOf("e2")),
			series("q1", "upper", "Quartas", 3, entrant(2), winnerOf("e3")),
			series("q2", "upper", "Quartas", 3, entrant(3), winnerOf("e1")),
			series("s1", "upper", "Semifinal", 3, entrant(0), winnerOf(path)),
			series("s2", "upper", "Semifinal", 3, entrant(1), winnerOf(other)),
			series("l1", "lower", "Rodada 1", 5, loserOf("q1"), loserOf("q2")),
			series(
				"l2",
				"lower",
				"Rodada 2",
				5,
				seededLoserOf("lower", "s1", "s2"),
				winnerOf("l1"),
			),
			series("uf", "upper", "Final", 5, winnerOf("s1"), winnerOf("s2")),
			series(
				"l3",
				"lower",
				"Semifinal",
				5,
				seededLoserOf("higher", "s1", "s2"),
				winnerOf("l2"),
			),
			series("lf", "lower", "Final", 5, loserOf("uf"), winnerOf("l3")),
			series("gf", "final", "Grande final", 5, winnerOf("uf"), winnerOf("lf")),
		],
		placements: [
			winnerOf("gf"),
			loserOf("gf"),
			loserOf("lf"),
			loserOf("l3"),
			loserOf("l2"),
			loserOf("l1"),
			loserOf("e3"),
			loserOf("e2"),
		],
	});
};
export const cblolKnockout: Readonly<Record<CblolPath, BracketFormat>> = {
	q1: knockout("q1"),
	q2: knockout("q2"),
};

/** The play-in and quarterfinals, which come before the first seed's choice. */
export const cblolOpening: BracketFormat = {
	...cblolKnockout.q1,
	series: cblolKnockout.q1.series.filter(({ key }) => /^[eq]/.test(key)),
	placements: [],
};

export type CblolPicks = {
	regular: BracketResults;
	knockout: BracketResults;
	/** null lets the first seed face the worse placed quarterfinal winner. */
	path: CblolPath | null;
};
export type CblolReal = {
	regular: BracketResults;
	knockout: BracketResults;
	path: CblolPath | null;
};
export type CblolState = { real: CblolReal; picks: CblolPicks };
export const emptyCblolPicks: CblolPicks = {
	regular: {},
	knockout: {},
	path: null,
};

const entrants = cblolTeams.map(({ id }) => id);

export function cblolStandings(regular: readonly BracketSeries[]) {
	return {
		standings: rankTeams(entrants, regular),
		complete: regular.every(({ winner }) => winner),
	};
}

/** The worse placed quarterfinal winner, or q1 while a quarterfinal is open. */
function automaticPath(
	seeds: readonly string[],
	played: readonly BracketSeries[],
) {
	const [first, second] = (["q1", "q2"] as const).map((key) => {
		const winner = played.find((item) => item.key === key)?.winner;
		return winner ? seeds.indexOf(winner) : -1;
	});
	return first !== undefined &&
		second !== undefined &&
		first >= 0 &&
		second > first
		? "q2"
		: "q1";
}

/** Knockout picks only count once every regular season match is decided. */
export function simulateCblol(
	{ real, picks }: CblolState,
	fillScore?: (series: BracketSeries) => Score | undefined,
) {
	const regular = simulateBracket(
		cblolRegular,
		{ entrants, real: real.regular, picks: picks.regular },
		fillScore,
	);
	const { standings, complete } = cblolStandings(regular.series);
	const bracket = {
		entrants: standings.map((row) => row.team),
		real: complete ? real.knockout : {},
		picks: complete ? picks.knockout : {},
	};
	const fill = complete ? fillScore : undefined;
	// Scores filled here decide the path, so the full bracket must reuse them.
	const opening = simulateBracket(cblolOpening, bracket, fill);
	const path =
		real.path ?? picks.path ?? automaticPath(bracket.entrants, opening.series);
	const format = cblolKnockout[path];
	const result = simulateBracket(
		format,
		{ ...bracket, picks: { ...opening.picks, ...bracket.picks } },
		fill,
	);
	return {
		regular: regular.series,
		standings,
		complete,
		path,
		automatic: real.path === null && picks.path === null,
		format,
		bracket,
		knockout: result.series,
		placements: result.placements,
		picks: {
			regular: regular.picks,
			knockout: result.picks,
			path: picks.path,
		},
	};
}

export function setCblolPick(
	state: CblolState,
	key: string,
	score: Score | null,
): CblolPicks {
	const { picks, complete, format, bracket } = simulateCblol(state);
	if (!complete && !cblolSchedule.has(key))
		throw new Error("A fase de entrada depende da fase regular completa.");
	const next = cblolSchedule.has(key)
		? {
				...picks,
				regular: setBracketPick(
					cblolRegular,
					{ entrants, real: state.real.regular, picks: picks.regular },
					key,
					score,
				),
			}
		: { ...picks, knockout: setBracketPick(format, bracket, key, score) };
	return simulateCblol({ ...state, picks: next }).picks;
}

export function setCblolPath(
	state: CblolState,
	path: CblolPath | null,
): CblolPicks {
	return simulateCblol({ ...state, picks: { ...state.picks, path } }).picks;
}

const picksSchema = z.object({
	regular: z.unknown(),
	knockout: z.unknown(),
	path: z.enum(cblolPaths).nullable(),
});
export function parseCblolPicks(value: unknown): CblolPicks {
	const { data } = picksSchema.safeParse(value);
	return data
		? {
				regular: parseBracketPicks(data.regular),
				knockout: parseBracketPicks(data.knockout),
				path: data.path,
			}
		: emptyCblolPicks;
}
