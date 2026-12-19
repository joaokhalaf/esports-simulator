import type { Score } from "../worlds/model";
import {
	type AmericasRegion,
	americasTeams,
	newStanding,
	publishedAmericasDraft,
	type QualifierMatch,
	type Standing,
	simulateAmericas,
	standingsOrder,
	updateStandings,
} from "./americas";
import { newBrazilDraft, simulateBrazil } from "./brazil";
import type { VctEventId, VctMatch, VctSnapshot } from "./results";

type Round = {
	source: string;
	name: string;
	stage: "swiss" | "playoffs";
	count: number;
};

const swiss = (sizes: [number, number, number]): Round[] => [
	{
		source: "Round 1 (0-0)",
		name: "Rodada 1 · 0-0",
		stage: "swiss",
		count: sizes[0],
	},
	{
		source: "Round 2 (1-0)",
		name: "Rodada 2 · 1-0",
		stage: "swiss",
		count: sizes[1],
	},
	{
		source: "Round 2 (0-1)",
		name: "Rodada 2 · 0-1",
		stage: "swiss",
		count: sizes[1],
	},
	{
		source: "Round 3 (1-1)",
		name: "Rodada 3 · 1-1",
		stage: "swiss",
		count: sizes[2],
	},
];
const upper = (source: string, count: number): Round => ({
	source,
	name: "Chave superior",
	stage: "playoffs",
	count,
});
const lower = (source: string, count: number): Round => ({
	source,
	name: "Chave inferior",
	stage: "playoffs",
	count,
});
const grandFinal: Round = {
	source: "Grand Final",
	name: "Grande final",
	stage: "playoffs",
	count: 1,
};

/** Sixteen teams: eight reach a double-elimination bracket that starts in the quarterfinals. */
const sixteenTeams = [
	...swiss([8, 4, 4]),
	upper("Upper Quarterfinals", 4),
	upper("Upper Semifinals", 2),
	upper("Upper Final", 1),
	lower("Lower Round 1", 2),
	lower("Lower Round 2", 2),
	lower("Lower Round 3", 1),
	lower("Lower Final", 1),
	grandFinal,
];
/** Eight teams: four reach a double-elimination bracket that starts in the semifinals. */
const eightTeams = [
	...swiss([4, 2, 2]),
	upper("Upper Semifinals", 2),
	upper("Upper Final", 1),
	lower("Lower Round 1", 1),
	lower("Lower Final", 1),
	grandFinal,
];

export const officialRegionals: Record<
	AmericasRegion,
	{ eventId: VctEventId; teams: 16 | 8; rounds: Round[] }
> = {
	br: { eventId: 3183, teams: 16, rounds: sixteenTeams },
	na: { eventId: 3179, teams: 16, rounds: sixteenTeams },
	"latam-north": { eventId: 3184, teams: 8, rounds: eightTeams },
	"latam-south": { eventId: 3185, teams: 8, rounds: eightTeams },
};

/** VLR names that differ from the names in the published rosters. */
const aliases: Record<string, string> = {
	"2game esports": "2game",
	qor: "qor gaming",
	contra: "bonbonbumcontra",
	"9z globant": "9z",
};
export const officialTeamId = (region: AmericasRegion, name: string) => {
	const key = name.trim().toLowerCase();
	return `${region}:${aliases[key] ?? key}`;
};

export function finalScore({ status, outcome }: VctMatch): Score | null {
	if (status !== "completed" || outcome.kind !== "reported-score") return null;
	const [high, low] = outcome.score.toSorted((a, b) => b - a);
	return high !== undefined && low !== undefined && high >= 2 && low < high
		? outcome.score
		: null;
}

export type OfficialRegional = {
	matches: QualifierMatch[];
	names: Map<string, string>;
	standings: Standing[];
	qualified: string[];
	champion: string;
	runnerUp: string;
};

/** A region's finished swiss stage and playoffs, or null while any series is missing. */
export function officialRegional(
	snapshot: VctSnapshot,
	region: AmericasRegion,
	known: (id: string) => boolean = () => true,
): OfficialRegional | null {
	const { eventId, teams, rounds } = officialRegionals[region];
	const collected = snapshot.matches.filter((m) => m.eventId === eventId);
	const names = new Map<string, string>();
	const teamId = (name: string) => {
		const id = officialTeamId(region, name);
		if (!known(id)) return null;
		names.set(id, name);
		return id;
	};
	const matches: QualifierMatch[] = [];
	for (const round of rounds) {
		const inRound = collected.filter((match) => match.round === round.source);
		if (inRound.length !== round.count) return null;
		for (const match of inRound) {
			const score = finalScore(match);
			const home = teamId(match.teams[0]);
			const away = teamId(match.teams[1]);
			if (!score || !home || !away) return null;
			matches.push({
				id: match.id,
				region,
				stage: round.stage,
				round: round.name,
				label: round.source,
				bestOf: Math.max(...score) === 3 ? 5 : 3,
				teams: [home, away],
				score,
				origin: "real",
			});
		}
	}
	const records = new Map<string, Standing>();
	for (const match of matches.filter(({ stage }) => stage === "swiss"))
		for (const team of match.teams)
			if (team && !records.has(team))
				records.set(team, newStanding(team, records.size));
	for (const match of matches)
		if (match.stage === "swiss") updateStandings(records, match);
	const standings = [...records.values()].sort(standingsOrder);
	const qualified = standings
		.filter(({ wins }) => wins === 2)
		.map(({ team }) => team);
	const final = matches.at(-1);
	if (records.size !== teams || qualified.length !== teams / 2 || !final?.score)
		return null;
	const [home, away] = final.teams;
	if (!home || !away) return null;
	const homeWon = final.score[0] > final.score[1];
	return {
		matches,
		names,
		standings,
		qualified,
		champion: homeWon ? home : away,
		runnerUp: homeWon ? away : home,
	};
}

/** The finished official Brazilian tournament, with the Brazil page's teams. */
export function officialBrazil(snapshot: VctSnapshot) {
	const { teams } = simulateBrazil(newBrazilDraft());
	const result = officialRegional(snapshot, "br", (id) => teams.has(id));
	return result && { ...result, teams };
}

export type OfficialFinalRound = "latam-final" | "lcq-group" | "lcq-final";
const finalRounds: {
	eventId: VctEventId;
	source: string;
	round: OfficialFinalRound;
}[] = [
	{ eventId: 3188, source: "Grand Final", round: "latam-final" },
	{ eventId: 3180, source: "Round Robin", round: "lcq-group" },
	{ eventId: 3180, source: "Grand Final", round: "lcq-final" },
];
const pair = (a: string, b: string) => JSON.stringify([a, b].sort());

export type OfficialAmericas = {
	collectedAt: string;
	regions: Partial<Record<AmericasRegion, OfficialRegional>>;
	names: Map<string, string>;
	/** A finished official series between these two teams, in their order. */
	score: (round: OfficialFinalRound, a: string, b: string) => Score | undefined;
};

export function officialAmericas(snapshot: VctSnapshot): OfficialAmericas {
	const regions: OfficialAmericas["regions"] = {};
	const names = new Map<string, string>();
	const byName = new Map<string, string>();
	for (const region of Object.keys(officialRegionals) as AmericasRegion[]) {
		const result = officialRegional(snapshot, region);
		if (!result) continue;
		regions[region] = result;
		for (const [id, name] of result.names) {
			names.set(id, name);
			byName.set(name.trim().toLowerCase(), id);
		}
	}
	const scores = new Map<string, { teams: [string, string]; score: Score }>();
	for (const match of snapshot.matches) {
		const round = finalRounds.find(
			(item) => item.eventId === match.eventId && item.source === match.round,
		)?.round;
		const score = finalScore(match);
		const home = byName.get(match.teams[0].trim().toLowerCase());
		const away = byName.get(match.teams[1].trim().toLowerCase());
		if (round && score && home && away)
			scores.set(`${round}|${pair(home, away)}`, {
				teams: [home, away],
				score,
			});
	}
	return {
		collectedAt: snapshot.collectedAt,
		regions,
		names,
		score(round, a, b) {
			const found = scores.get(`${round}|${pair(a, b)}`);
			if (!found) return undefined;
			return found.teams[0] === a
				? found.score
				: [found.score[1], found.score[0]];
		},
	};
}

/** Names of the teams that already won the Kickoff slots Riot still lists as open. */
export function officialKickoffSlots(snapshot: VctSnapshot) {
	const official = officialAmericas(snapshot);
	const draft = publishedAmericasDraft();
	const { qualifiers, confirmed } = simulateAmericas(
		draft,
		undefined,
		official,
	);
	const teams = americasTeams(draft, official);
	const winner = (slot: "latam" | "lcq") =>
		confirmed[slot] ? teams.get(qualifiers[slot] ?? "")?.name : undefined;
	return { latam: winner("latam"), lcq: winner("lcq") };
}
