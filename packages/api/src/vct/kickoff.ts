import {
	defineBracket,
	entrant,
	loserOf,
	type SeriesSlot,
	type SeriesSpec,
	winnerOf,
} from "../formats/bracket";

const series = (
	bracket: "upper" | "middle" | "lower" | "final",
	round: string,
	key: string,
	a: SeriesSlot,
	b: SeriesSlot,
	bestOf: 3 | 5 = 3,
): SeriesSpec => ({ key, bracket, round, bestOf, slots: [a, b] });

/** Entrants: the four opening pairs from top to bottom, then the four byes in the same order. */
export const kickoffFormat = defineBracket({
	entrants: 12,
	series: [
		series("upper", "Rodada 1", "u1-1", entrant(0), entrant(1)),
		series("upper", "Rodada 1", "u1-2", entrant(2), entrant(3)),
		series("upper", "Rodada 1", "u1-3", entrant(4), entrant(5)),
		series("upper", "Rodada 1", "u1-4", entrant(6), entrant(7)),
		series("upper", "Rodada 2", "u2-1", entrant(8), winnerOf("u1-1")),
		series("upper", "Rodada 2", "u2-2", entrant(9), winnerOf("u1-2")),
		series("upper", "Rodada 2", "u2-3", entrant(10), winnerOf("u1-3")),
		series("upper", "Rodada 2", "u2-4", entrant(11), winnerOf("u1-4")),
		series("middle", "Rodada 1", "m1-1", loserOf("u1-1"), loserOf("u2-4")),
		series("middle", "Rodada 1", "m1-2", loserOf("u1-2"), loserOf("u2-3")),
		series("middle", "Rodada 1", "m1-3", loserOf("u1-3"), loserOf("u2-2")),
		series("middle", "Rodada 1", "m1-4", loserOf("u1-4"), loserOf("u2-1")),
		series("upper", "Rodada 3", "u3-1", winnerOf("u2-1"), winnerOf("u2-2")),
		series("upper", "Rodada 3", "u3-2", winnerOf("u2-3"), winnerOf("u2-4")),
		series("middle", "Rodada 2", "m2-1", winnerOf("m1-1"), winnerOf("m1-2")),
		series("middle", "Rodada 2", "m2-2", winnerOf("m1-3"), winnerOf("m1-4")),
		series("lower", "Rodada 1", "l1-1", loserOf("m1-1"), loserOf("m1-2")),
		series("lower", "Rodada 1", "l1-2", loserOf("m1-3"), loserOf("m1-4")),
		series("middle", "Rodada 3", "m3-1", loserOf("u3-1"), winnerOf("m2-1")),
		series("middle", "Rodada 3", "m3-2", loserOf("u3-2"), winnerOf("m2-2")),
		series("lower", "Rodada 2", "l2-1", loserOf("m2-2"), winnerOf("l1-1")),
		series("lower", "Rodada 2", "l2-2", loserOf("m2-1"), winnerOf("l1-2")),
		series("lower", "Rodada 3", "l3-1", loserOf("m3-1"), winnerOf("l2-1")),
		series("lower", "Rodada 3", "l3-2", loserOf("m3-2"), winnerOf("l2-2")),
		series("lower", "Rodada 4", "l4", winnerOf("l3-1"), winnerOf("l3-2")),
		series("upper", "Final", "uf", winnerOf("u3-1"), winnerOf("u3-2")),
		series("middle", "Rodada 4", "m4", winnerOf("m3-1"), winnerOf("m3-2")),
		series("middle", "Final", "mf", loserOf("uf"), winnerOf("m4")),
		series("lower", "Rodada 5", "l5", loserOf("m4"), winnerOf("l4")),
		series("lower", "Final", "lf", loserOf("mf"), winnerOf("l5"), 5),
		series("final", "Grande final", "gf", winnerOf("uf"), winnerOf("mf"), 5),
	],
	placements: [winnerOf("gf"), loserOf("gf"), winnerOf("lf")],
});

export type KickoffTeam = {
	id: string;
	name: string;
	code: string;
	/** Empty while a qualifier still has to decide who takes the slot. */
	sourceId: string;
	image: string;
};
export type Kickoff = {
	name: string;
	region: string;
	tournamentId: string;
	leagueId: string;
	dates: string;
	city: string;
	teams: readonly KickoffTeam[];
	sources: readonly string[];
};

const team = (
	id: string,
	name: string,
	code: string,
	sourceId = "",
	image = "",
): KickoffTeam => ({
	id,
	name,
	code,
	sourceId,
	image: image && `https://static.lolesports.com/teams/${image}`,
});

const formatSource =
	"https://valorantesports.com/en-US/news/the-full-2027-vct-season-format";
const drawSource =
	"https://www.hotspawn.com/valorant/news/vct-2027-kickoff-draw-pacific-emea-americas";

export const kickoffs = {
	americas: {
		name: "VCT Americas Kickoff 2027",
		region: "Americas",
		tournamentId: "117285999069922468",
		leagueId: "109974795266458277",
		dates: "14 jan. a 7 fev.",
		city: "São Paulo",
		teams: [
			team(
				"leviatan",
				"LEVIATÁN",
				"LEV",
				"105788004225594471",
				"1644148043034_Leviatncolor.png",
			),
			team(
				"mibr",
				"MIBR",
				"MIBR",
				"108058641500699213",
				"1648844013086_mibr_white-logo.png",
			),
			team("latam", "Vaga LATAM", "LATAM"),
			team(
				"2game",
				"2Game Esports",
				"2G",
				"113906317657184742",
				"1777059002180_2g_c.png",
			),
			team(
				"kru",
				"KRÜ Esports",
				"KRU",
				"105623681847525855",
				"1630017626481_kru.png",
			),
			team("lcq", "Vaga LCQ", "LCQ"),
			team(
				"shopify-black",
				"Shopify Rebellion Black",
				"SRB",
				"108748932379353566",
				"1774827346791_srb_w.png",
			),
			team(
				"sentinels",
				"Sentinels",
				"SEN",
				"105665869861005803",
				"1739254422982_sent.png",
			),
			team(
				"nrg",
				"NRG",
				"NRG",
				"105665339248060878",
				"1731490666442_NRGWHT.png",
			),
			team(
				"g2",
				"G2 Esports",
				"G2",
				"105680891295502820",
				"1675329807714_G2-Esports-Logo1.png",
			),
			team(
				"100t",
				"100 Thieves",
				"100T",
				"105748037960121143",
				"1644966311613_100TVAL.png",
			),
			team(
				"loud",
				"LOUD",
				"LOUD",
				"107745125595754895",
				"1644060140569_LOUDGreen.png",
			),
		],
		sources: [
			formatSource,
			drawSource,
			"https://www.vlr.gg/event/3178/vct-2027-americas-kickoff",
		],
	},
	emea: {
		name: "VCT EMEA Kickoff 2027",
		region: "EMEA",
		tournamentId: "117285969979445530",
		leagueId: "106109559530232966",
		dates: "14 jan. a 7 fev.",
		city: "Berlim",
		teams: [
			team(
				"mix-my-miks",
				"Mix My Miks",
				"MMM",
				"117648473741190030",
				"1795173236645_MixMyMiksColor.png",
			),
			team(
				"gentle-mates",
				"Gentle Mates",
				"M8",
				"109636584963315880",
				"1772419824776_M8-Logo.png",
			),
			team(
				"mandatory",
				"Mandatory",
				"MDR",
				"107739362986438061",
				"1795003072039_mdr_c.png",
			),
			team(
				"galatasaray",
				"Galatasaray Esports",
				"GS",
				"107763558759678293",
				"1644341402894_GalatasarayLogokare.png",
			),
			team(
				"heretics",
				"Team Heretics",
				"TH",
				"105751765959424656",
				"1674060672534_600px-Team_Heretics_2022_allmode1.png",
			),
			team(
				"barca",
				"Barça eSports",
				"FCB",
				"111624872727226223",
				"1795002576615_barca_c.png",
			),
			team(
				"fnatic",
				"Fnatic",
				"FNC",
				"105680972836508184",
				"1644542427486_download37.png",
			),
			team(
				"bbl",
				"BBL Esports",
				"BBL",
				"107735185441106189",
				"1674060310685_BBL-GOLD-EMBLEM1.png",
			),
			team(
				"fut",
				"FUT Esports",
				"FUT",
				"105720659034682989",
				"1644342678681_FUT_VRL_DARK.png",
			),
			team(
				"vitality",
				"Team Vitality",
				"VIT",
				"106013381894847385",
				"1722030793680_VITALITY_YELLOW.png",
			),
			team(
				"liquid",
				"Team Liquid",
				"TL",
				"105680883461219195",
				"1637252586938_teamliquid.png",
			),
			team(
				"karmine",
				"Karmine Corp",
				"KC",
				"108241004210065453",
				"1651626649157_download1.png",
			),
		],
		sources: [formatSource, drawSource],
	},
} satisfies Record<string, Kickoff>;
export type KickoffRegion = keyof typeof kickoffs;
export const kickoffRegions = ["americas", "emea"] as const;
