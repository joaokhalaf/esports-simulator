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
export type LecTeam = ReturnType<typeof team>;

/** In 2026 Summer regular season order, the last tiebreak. */
export const lecTeams: readonly LecTeam[] = [
	team(
		"karmine-corp",
		"Karmine Corp",
		"KC",
		"111692118851466302",
		"1704714951336_KC.png",
	),
	team(
		"vitality",
		"Team Vitality",
		"VIT",
		"99322214695067838",
		"1675865863968_Vitality_FullColor.png",
	),
	team("g2", "G2 Esports", "G2", "98767991926151025", "G2-FullonDark.png"),
	team(
		"giantx",
		"GIANTX",
		"GX",
		"101383793572656373",
		"1765897105091_GIANTX-logotype-white.png",
	),
	team(
		"navi",
		"Natus Vincere",
		"NAVI",
		"114868016111590239",
		"1752746833620_NAVI_FullColor.png",
	),
	team(
		"movistar-koi",
		"Movistar KOI",
		"MKOI",
		"103461966965149786",
		"1734012609283_MKOI_FullColor_Blue.png",
	),
	team(
		"fnatic",
		"Fnatic",
		"FNC",
		"98767991866488695",
		"1631819669150_fnc-2021-worlds.png",
	),
	team(
		"sk",
		"SK Gaming",
		"SK",
		"101383793567806688",
		"1643979272144_SK_Monochrome.png",
	),
	team(
		"heretics",
		"Team Heretics",
		"TH",
		"109637393694097670",
		"1672933861879_Heretics-Full-Color.png",
	),
	team(
		"shifters",
		"Shifters",
		"SHFT",
		"107563714667537640",
		"1765897071435_600px-Shifters_allmode.png",
	),
];

export const lecWinter = {
	name: "LEC Winter 2027",
	tournamentId: "117682466379299911",
	leagueId: "98767991302996019",
	dates: "15 jan. a 14 mar.",
	region: "EMEA",
	sources: [
		{ name: "lolesports.com", url: "https://lolesports.com/en-GB/leagues/lec" },
		{
			name: "regulamento (PDF)",
			url: "https://cdn.sanity.io/files/dsfx7636/news_live/c9b1ec234a036d08d794c71fd3ab6710c8f46a78.pdf",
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
	[1, "2027-01-15T16:00:00Z", "vitality", "giantx"],
	[1, "2027-01-15T18:15:00Z", "movistar-koi", "karmine-corp"],
	[1, "2027-01-16T16:00:00Z", "shifters", "navi"],
	[1, "2027-01-16T18:15:00Z", "g2", "heretics"],
	[1, "2027-01-17T16:00:00Z", "giantx", "sk"],
	[1, "2027-01-17T18:15:00Z", "karmine-corp", "fnatic"],
	[1, "2027-01-18T16:00:00Z", "heretics", "shifters"],
	[1, "2027-01-18T18:15:00Z", "fnatic", "movistar-koi"],
	[2, "2027-01-21T16:00:00Z", "shifters", "sk"],
	[2, "2027-01-21T18:15:00Z", "navi", "giantx"],
	[2, "2027-01-22T16:00:00Z", "vitality", "fnatic"],
	[2, "2027-01-22T18:15:00Z", "sk", "karmine-corp"],
	[2, "2027-01-23T16:00:00Z", "giantx", "g2"],
	[2, "2027-01-23T18:15:00Z", "heretics", "movistar-koi"],
	[2, "2027-01-24T13:00:00Z", "sk", "navi"],
	[2, "2027-01-24T15:15:00Z", "fnatic", "shifters"],
	[2, "2027-01-24T17:30:00Z", "movistar-koi", "vitality"],
	[2, "2027-01-25T16:00:00Z", "g2", "shifters"],
	[2, "2027-01-25T18:15:00Z", "karmine-corp", "heretics"],
	[3, "2027-01-28T16:00:00Z", "vitality", "g2"],
	[3, "2027-01-28T18:15:00Z", "fnatic", "heretics"],
	[3, "2027-01-29T16:00:00Z", "shifters", "vitality"],
	[3, "2027-01-29T18:15:00Z", "giantx", "movistar-koi"],
	[3, "2027-01-30T16:00:00Z", "sk", "fnatic"],
	[3, "2027-01-30T18:15:00Z", "navi", "karmine-corp"],
	[3, "2027-01-31T13:00:00Z", "giantx", "shifters"],
	[3, "2027-01-31T15:15:00Z", "movistar-koi", "navi"],
	[3, "2027-01-31T17:30:00Z", "g2", "fnatic"],
	[3, "2027-02-01T16:00:00Z", "heretics", "sk"],
	[3, "2027-02-01T18:15:00Z", "karmine-corp", "giantx"],
	[4, "2027-02-04T16:00:00Z", "sk", "movistar-koi"],
	[4, "2027-02-04T18:15:00Z", "fnatic", "navi"],
	[4, "2027-02-05T16:00:00Z", "vitality", "heretics"],
	[4, "2027-02-05T18:15:00Z", "g2", "sk"],
	[4, "2027-02-06T16:00:00Z", "shifters", "movistar-koi"],
	[4, "2027-02-06T18:15:00Z", "heretics", "giantx"],
	[4, "2027-02-07T13:00:00Z", "sk", "vitality"],
	[4, "2027-02-07T15:15:00Z", "giantx", "fnatic"],
	[4, "2027-02-07T17:30:00Z", "movistar-koi", "g2"],
	[4, "2027-02-08T16:00:00Z", "karmine-corp", "shifters"],
	[4, "2027-02-08T18:15:00Z", "navi", "heretics"],
	[5, "2027-02-20T16:00:00Z", "g2", "navi"],
	[5, "2027-02-20T18:15:00Z", "vitality", "karmine-corp"],
	[5, "2027-02-21T16:00:00Z", "navi", "vitality"],
	[5, "2027-02-21T18:15:00Z", "karmine-corp", "g2"],
];
const entrantOf = (id: string) =>
	entrant(lecTeams.findIndex((item) => item.id === id));

export const lecSchedule: ReadonlyMap<string, string> = new Map(
	fixtures.map(([, startTime, home, away]) => [`${home}-${away}`, startTime]),
);
export const lecRegular: BracketFormat = {
	entrants: lecTeams.length,
	series: fixtures.map(([week, , home, away]) => ({
		key: `${home}-${away}`,
		bracket: "regular",
		round: `Semana ${week}`,
		bestOf: 3,
		slots: [entrantOf(home), entrantOf(away)],
	})),
	placements: [],
};

const bestOf5 = (
	key: string,
	bracket: "upper" | "lower" | "final",
	round: string,
	a: SeriesSlot,
	b: SeriesSlot,
): SeriesSpec => ({ key, bracket, round, bestOf: 5, slots: [a, b] });
const playoffs = (first: number, second: number) =>
	defineBracket({
		entrants: 6,
		series: [
			bestOf5("m1", "upper", "Semifinal", entrant(0), entrant(first)),
			bestOf5("m2", "upper", "Semifinal", entrant(1), entrant(second)),
			bestOf5(
				"m3",
				"lower",
				"Rodada 1",
				seededLoserOf("lower", "m1", "m2"),
				entrant(4),
			),
			bestOf5(
				"m4",
				"lower",
				"Rodada 1",
				seededLoserOf("higher", "m1", "m2"),
				entrant(5),
			),
			bestOf5("m5", "upper", "Final", winnerOf("m1"), winnerOf("m2")),
			bestOf5("m6", "lower", "Semifinal", winnerOf("m3"), winnerOf("m4")),
			bestOf5("m7", "lower", "Final", loserOf("m5"), winnerOf("m6")),
			bestOf5("m8", "final", "Grande final", winnerOf("m5"), winnerOf("m7")),
		],
		placements: [
			winnerOf("m8"),
			loserOf("m8"),
			loserOf("m7"),
			loserOf("m6"),
			loserOf("m3"),
			loserOf("m4"),
		],
	});

/** The first seed chooses which of these seeds it faces. */
export const lecOpponents = [3, 4] as const;
export type LecOpponent = (typeof lecOpponents)[number];
export const lecPlayoffs: Readonly<Record<LecOpponent, BracketFormat>> = {
	3: playoffs(2, 3),
	4: playoffs(3, 2),
};

export type LecPicks = {
	regular: BracketResults;
	playoffs: BracketResults;
	opponent: LecOpponent;
};
export type LecReal = {
	regular: BracketResults;
	playoffs: BracketResults;
	opponent: LecOpponent | null;
};
export type LecState = { real: LecReal; picks: LecPicks };
export const emptyLecPicks: LecPicks = {
	regular: {},
	playoffs: {},
	opponent: 4,
};

const entrants = lecTeams.map(({ id }) => id);

export function lecStandings(regular: readonly BracketSeries[]) {
	return {
		standings: rankTeams(entrants, regular),
		complete: regular.every(({ winner }) => winner),
	};
}

/** Playoff picks only count once every regular season match is decided. */
export function simulateLec(
	{ real, picks }: LecState,
	fillScore?: (series: BracketSeries) => Score,
) {
	const regular = simulateBracket(
		lecRegular,
		{ entrants, real: real.regular, picks: picks.regular },
		fillScore,
	);
	const { standings, complete } = lecStandings(regular.series);
	const opponent = real.opponent ?? picks.opponent;
	const bracket = {
		entrants: standings.slice(0, 6).map((row) => row.team),
		real: complete ? real.playoffs : {},
		picks: complete ? picks.playoffs : {},
	};
	const format = lecPlayoffs[opponent];
	const knockout = simulateBracket(
		format,
		bracket,
		complete ? fillScore : undefined,
	);
	return {
		regular: regular.series,
		standings,
		complete,
		opponent,
		format,
		bracket,
		playoffs: knockout.series,
		placements: knockout.placements,
		picks: { regular: regular.picks, playoffs: knockout.picks, opponent },
	};
}

export function setLecPick(
	state: LecState,
	key: string,
	score: Score | null,
): LecPicks {
	const { picks, complete, format, bracket } = simulateLec(state);
	if (!complete && !lecSchedule.has(key))
		throw new Error("Os playoffs dependem da fase de pontos completa.");
	const next = lecSchedule.has(key)
		? {
				...picks,
				regular: setBracketPick(
					lecRegular,
					{ entrants, real: state.real.regular, picks: picks.regular },
					key,
					score,
				),
			}
		: { ...picks, playoffs: setBracketPick(format, bracket, key, score) };
	return simulateLec({ ...state, picks: next }).picks;
}

export function setLecOpponent(
	state: LecState,
	opponent: LecOpponent,
): LecPicks {
	return simulateLec({ ...state, picks: { ...state.picks, opponent } }).picks;
}

const picksSchema = z.object({
	regular: z.unknown(),
	playoffs: z.unknown(),
	opponent: z.union([z.literal(3), z.literal(4)]),
});
export function parseLecPicks(value: unknown): LecPicks {
	const { data } = picksSchema.safeParse(value);
	return data
		? {
				regular: parseBracketPicks(data.regular),
				playoffs: parseBracketPicks(data.playoffs),
				opponent: data.opponent,
			}
		: emptyLecPicks;
}
