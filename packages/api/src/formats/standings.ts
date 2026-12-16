import type { BracketSeries } from "./bracket";

export type Tiebreak =
	| "wins"
	| "gameRate"
	| "headToHead"
	| "headToHeadGames"
	| "strengthOfVictory"
	| "strengthOfVictoryGames"
	| "previous";
export type Standing = {
	team: string;
	position: number;
	wins: number;
	losses: number;
	gameWins: number;
	gameLosses: number;
	/** What placed this team below the one above it. */
	separatedBy: Tiebreak | null;
};
type Result = Pick<BracketSeries, "teams" | "score" | "winner" | "loser">;

const rate = (won: number, lost: number) =>
	won + lost ? won / (won + lost) : 0;

function tally(team: string, results: readonly Result[]) {
	const total = { wins: 0, losses: 0, gameWins: 0, gameLosses: 0 };
	for (const { teams, score, winner } of results) {
		const side = teams.indexOf(team);
		if (!score || side < 0) continue;
		total.gameWins += score[side] ?? 0;
		total.gameLosses += score[1 - side] ?? 0;
		if (winner === team) total.wins++;
		else total.losses++;
	}
	return total;
}

/** Ranks by the LEC criteria. `teams` comes in previous-split order, the last tiebreak. */
export function rankTeams(
	teams: readonly string[],
	results: readonly Result[],
): Standing[] {
	const totals = new Map(teams.map((team) => [team, tally(team, results)]));
	const total = (team: string) => totals.get(team) ?? tally(team, results);
	const beatenBy = (team: string) =>
		results.flatMap(({ winner, loser }) =>
			winner === team && loser ? [total(loser)] : [],
		);
	const among = (team: string, group: readonly string[]) =>
		tally(
			team,
			results.filter((result) =>
				result.teams.every((item) => item !== null && group.includes(item)),
			),
		);
	const criteria: readonly {
		id: Tiebreak;
		value: (team: string, group: readonly string[]) => number;
	}[] = [
		{
			id: "wins",
			value: (team) =>
				total(team).wins * (results.length + 1) - total(team).losses,
		},
		{
			id: "gameRate",
			value: (team) => rate(total(team).gameWins, total(team).gameLosses),
		},
		{
			id: "headToHead",
			value: (team, group) => {
				const { wins, losses } = among(team, group);
				return wins - losses;
			},
		},
		{
			id: "headToHeadGames",
			value: (team, group) => {
				const { gameWins, gameLosses } = among(team, group);
				return rate(gameWins, gameLosses);
			},
		},
		{
			id: "strengthOfVictory",
			value: (team) =>
				beatenBy(team).reduce((sum, beaten) => sum + beaten.wins, 0),
		},
		{
			id: "strengthOfVictoryGames",
			value: (team) =>
				beatenBy(team).reduce((sum, beaten) => sum + beaten.gameWins, 0),
		},
	];

	type Ranked = { team: string; separatedBy: Tiebreak | null };
	function rank(group: readonly string[]): Ranked[] {
		for (const { id, value } of criteria) {
			const values = new Map(group.map((team) => [team, value(team, group)]));
			const levels = [...new Set(values.values())].sort((a, b) => b - a);
			if (levels.length < 2) continue;
			return levels.flatMap((level, index) => {
				const [first, ...others] = rank(
					group.filter((team) => values.get(team) === level),
				);
				if (!first) return [];
				return [index ? { ...first, separatedBy: id } : first, ...others];
			});
		}
		return group.map((team, index) => ({
			team,
			separatedBy: index ? "previous" : null,
		}));
	}
	return rank(teams).map((item, index) => ({
		...item,
		...total(item.team),
		position: index + 1,
	}));
}
