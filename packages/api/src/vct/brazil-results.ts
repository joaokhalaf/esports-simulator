import type { Score } from "../worlds/model";
import {
	newStanding,
	type QualifierMatch,
	type Standing,
	standingsOrder,
	updateStandings,
} from "./americas";
import { newBrazilDraft, simulateBrazil } from "./brazil";
import type { VctMatch, VctSnapshot } from "./results";

const playoffsEventId = 3183;
const aliases: Record<string, string> = { "2game esports": "2game" };

const rounds = [
	{ source: "Round 1 (0-0)", name: "Rodada 1 · 0-0", stage: "swiss", count: 8 },
	{ source: "Round 2 (1-0)", name: "Rodada 2 · 1-0", stage: "swiss", count: 4 },
	{ source: "Round 2 (0-1)", name: "Rodada 2 · 0-1", stage: "swiss", count: 4 },
	{ source: "Round 3 (1-1)", name: "Rodada 3 · 1-1", stage: "swiss", count: 4 },
	{
		source: "Upper Quarterfinals",
		name: "Chave superior",
		stage: "playoffs",
		count: 4,
	},
	{
		source: "Upper Semifinals",
		name: "Chave superior",
		stage: "playoffs",
		count: 2,
	},
	{
		source: "Upper Final",
		name: "Chave superior",
		stage: "playoffs",
		count: 1,
	},
	{
		source: "Lower Round 1",
		name: "Chave inferior",
		stage: "playoffs",
		count: 2,
	},
	{
		source: "Lower Round 2",
		name: "Chave inferior",
		stage: "playoffs",
		count: 2,
	},
	{
		source: "Lower Round 3",
		name: "Chave inferior",
		stage: "playoffs",
		count: 1,
	},
	{
		source: "Lower Final",
		name: "Chave inferior",
		stage: "playoffs",
		count: 1,
	},
	{ source: "Grand Final", name: "Grande final", stage: "playoffs", count: 1 },
] as const;

function finalScore({ status, outcome }: VctMatch): Score | null {
	if (status !== "completed" || outcome.kind !== "reported-score") return null;
	const [high, low] = outcome.score.toSorted((a, b) => b - a);
	return high !== undefined && low !== undefined && high >= 2 && low < high
		? outcome.score
		: null;
}

/** The finished official tournament, or null while any series is missing. */
export function officialBrazil(snapshot: VctSnapshot) {
	const { teams } = simulateBrazil(newBrazilDraft());
	const collected = snapshot.matches.filter(
		({ eventId }) => eventId === playoffsEventId,
	);
	const teamId = (name: string) => {
		const key = name.trim().toLowerCase();
		const id = `br:${aliases[key] ?? key}`;
		return teams.has(id) ? id : null;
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
				region: "br",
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
	const swiss = matches.filter(({ stage }) => stage === "swiss");
	const records = new Map<string, Standing>();
	for (const team of swiss.flatMap((match) => match.teams))
		if (team && !records.has(team))
			records.set(team, newStanding(team, records.size));
	for (const match of swiss) updateStandings(records, match);
	const standings = [...records.values()].sort(standingsOrder);
	const qualified = standings
		.filter(({ wins }) => wins === 2)
		.map(({ team }) => team);
	const final = matches.at(-1);
	if (records.size !== 16 || qualified.length !== 8 || !final?.score)
		return null;
	const [home, away] = final.teams;
	const homeWon = final.score[0] > final.score[1];
	return {
		matches,
		teams,
		standings,
		qualified,
		champion: homeWon ? home : away,
		runnerUp: homeWon ? away : home,
	};
}
