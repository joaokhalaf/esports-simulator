import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	type CblolReal,
	emptyCblolPicks,
	setCblolPath,
	setCblolPick,
	simulateCblol,
} from "../src/cblol/cup";
import {
	openSharedCblol,
	shareCblol,
	sharedCblolState,
} from "../src/cblol/share";
import {
	type BracketResults,
	setBracketPick,
	simulateBracket,
} from "../src/formats/bracket";
import { confirmShared } from "../src/formats/share";
import { openSharedLec, sharedLecState, shareLec } from "../src/lec/share";
import {
	emptyLecPicks,
	type LecReal,
	setLecPick,
	simulateLec,
} from "../src/lec/winter";
import {
	newAmericasDraft,
	publishedAmericasDraft,
	simulateAmericas,
} from "../src/vct/americas";
import {
	newBrazilDraft,
	setBrazilScore,
	simulateBrazil,
} from "../src/vct/brazil";
import { kickoffFormat, kickoffRegions, kickoffs } from "../src/vct/kickoff";
import { openSharedKickoff, shareKickoff } from "../src/vct/kickoff-share";
import {
	getDrawTarget,
	matchDrawKey,
	redrawRound,
	type SimMatch,
	setPick,
	simulate,
} from "../src/worlds/engine";
import {
	drawKeys,
	RULES_VERSION,
	type Scenario,
	type Score,
	validateSnapshot,
} from "../src/worlds/model";

type Random = () => number;
function seeded(seed: number): Random {
	let state = seed >>> 0;
	return () => {
		state = (Math.imul(1664525, state) + 1013904223) >>> 0;
		return state / 4294967296;
	};
}
const anyScore =
	(random: Random) =>
	({ bestOf }: { bestOf: number }): Score => {
		const target = Math.ceil(bestOf / 2);
		const lost = Math.floor(random() * target);
		return random() < 0.5 ? [target, lost] : [lost, target];
	};
const someScores =
	(random: Random, chance: number) => (series: { bestOf: number }) =>
		random() < chance ? anyScore(random)(series) : undefined;
const pickOne = <Item>(random: Random, items: readonly Item[]) =>
	items[Math.floor(random() * items.length)];
/** The first entries in schedule order, as if they were already played. */
const firstOf = (results: BracketResults, count: number) =>
	Object.fromEntries(Object.entries(results).slice(0, Math.max(0, count)));

function assertNoSelfMatch(teams: readonly (readonly (string | null)[])[]) {
	for (const [a, b] of teams)
		if (a) assert.notEqual(a, b, `${a} plays against itself`);
}
function assertDistinct(items: readonly (string | null | undefined)[]) {
	const present = items.filter(Boolean);
	assert.equal(new Set(present).size, present.length, `repeated: ${present}`);
}
const teamsOf = (series: readonly { teams: readonly (string | null)[] }[]) =>
	series.map(({ teams }) => teams);

test("random Kickoff brackets keep teams apart and reopen from a link", () => {
	for (let seed = 1; seed <= 150; seed++) {
		const random = seeded(seed);
		for (const region of kickoffRegions) {
			const entrants = kickoffs[region].teams.map(({ id }) => id);
			const played = simulateBracket(
				kickoffFormat,
				{ entrants, real: {}, picks: {} },
				anyScore(random),
			);
			const real = firstOf(played.picks, Math.floor(random() * 32));
			const state = { entrants, real, picks: {} };
			const mine = simulateBracket(
				kickoffFormat,
				state,
				someScores(random, 0.8),
			);
			assertNoSelfMatch(teamsOf(mine.series));
			assertDistinct(mine.placements);

			const shared = openSharedKickoff(
				region,
				shareKickoff(region, mine.series),
			);
			assert.ok(shared);
			const reopened = simulateBracket(kickoffFormat, {
				entrants,
				...confirmShared(shared, real),
			});
			assert.deepEqual(reopened.series, mine.series);

			const open = mine.series.filter(
				(series) => series.origin !== "real" && series.teams.every(Boolean),
			);
			const series = pickOne(random, open);
			if (!series) continue;
			const picks = setBracketPick(
				kickoffFormat,
				{ ...state, picks: mine.picks },
				series.key,
				anyScore(random)(series),
			);
			const changed = simulateBracket(kickoffFormat, { ...state, picks });
			assertNoSelfMatch(teamsOf(changed.series));
			assertDistinct(changed.placements);
		}
	}
});

test("random LEC seasons keep teams apart and reopen from a link", () => {
	for (let seed = 1; seed <= 150; seed++) {
		const random = seeded(seed);
		const played = simulateLec(
			{
				real: { regular: {}, playoffs: {}, opponent: null },
				picks: { ...emptyLecPicks, opponent: random() < 0.5 ? 3 : 4 },
			},
			anyScore(random),
		);
		const cut = Math.floor(random() * 54);
		const real: LecReal = {
			regular: firstOf(played.picks.regular, cut),
			playoffs: firstOf(played.picks.playoffs, cut - 45),
			opponent: cut > 45 ? played.opponent : null,
		};
		const mine = simulateLec(
			{ real, picks: { ...emptyLecPicks, opponent: random() < 0.5 ? 3 : 4 } },
			random() < 0.5 ? anyScore(random) : someScores(random, 0.7),
		);
		assertNoSelfMatch(teamsOf([...mine.regular, ...mine.playoffs]));
		assertDistinct(mine.placements);
		assertDistinct(mine.standings.map(({ team }) => team));

		const shared = openSharedLec(shareLec(mine));
		assert.ok(shared);
		const reopened = simulateLec(sharedLecState(shared, real));
		assert.deepEqual(reopened.regular, mine.regular);
		assert.deepEqual(reopened.playoffs, mine.playoffs);
		assert.equal(reopened.opponent, mine.opponent);
	}
});

test("random Copa CBLOL seasons keep teams apart and reopen from a link", () => {
	const noReal: CblolReal = { regular: {}, knockout: {}, path: null };
	for (let seed = 1; seed <= 150; seed++) {
		const random = seeded(seed);
		const played = simulateCblol(
			{ real: noReal, picks: emptyCblolPicks },
			anyScore(random),
		);
		const cut = Math.floor(random() * 42);
		const real: CblolReal =
			random() < 0.5
				? noReal
				: {
						regular: firstOf(played.picks.regular, cut),
						knockout: firstOf(played.picks.knockout, cut - 28),
						path: cut > 33 ? played.path : null,
					};
		const path = pickOne(random, [null, "q1", "q2"] as const) ?? null;
		const mine = simulateCblol(
			{ real, picks: { ...emptyCblolPicks, path } },
			random() < 0.5 ? anyScore(random) : someScores(random, 0.7),
		);
		assertNoSelfMatch(teamsOf([...mine.regular, ...mine.knockout]));
		assertDistinct(mine.placements);

		const shared = openSharedCblol(shareCblol(mine));
		assert.ok(shared);
		const reopened = simulateCblol(sharedCblolState(shared, real));
		assert.deepEqual(reopened.regular, mine.regular);
		assert.deepEqual(reopened.knockout, mine.knockout);
		assert.equal(reopened.automatic, mine.automatic);
	}
});

test("picking series one by one keeps LEC and Copa CBLOL podiums distinct", () => {
	for (let seed = 1; seed <= 20; seed++) {
		const random = seeded(seed);
		const cblolReal: CblolReal = { regular: {}, knockout: {}, path: null };
		let cblol = emptyCblolPicks;
		for (let step = 0; step < 45; step++) {
			const season = simulateCblol({ real: cblolReal, picks: cblol });
			const series = pickOne(
				random,
				[...season.regular, ...(season.complete ? season.knockout : [])].filter(
					({ teams }) => teams.every(Boolean),
				),
			);
			if (!series) break;
			const state = { real: cblolReal, picks: cblol };
			cblol =
				random() < 0.05
					? setCblolPath(state, random() < 0.5 ? "q1" : "q2")
					: setCblolPick(state, series.key, anyScore(random)(series));
			const next = simulateCblol({ real: cblolReal, picks: cblol });
			assertNoSelfMatch(teamsOf(next.knockout));
			assertDistinct(next.placements);
		}

		const lecReal: LecReal = { regular: {}, playoffs: {}, opponent: null };
		let lec = emptyLecPicks;
		for (let step = 0; step < 56; step++) {
			const season = simulateLec({ real: lecReal, picks: lec });
			const series = pickOne(
				random,
				[...season.regular, ...(season.complete ? season.playoffs : [])].filter(
					({ teams }) => teams.every(Boolean),
				),
			);
			if (!series) break;
			lec = setLecPick(
				{ real: lecReal, picks: lec },
				series.key,
				anyScore(random)(series),
			);
			assertDistinct(simulateLec({ real: lecReal, picks: lec }).placements);
		}
	}
});

const worldsSnapshot = validateSnapshot(
	JSON.parse(
		readFileSync(new URL("../src/worlds/seed.json", import.meta.url), "utf8"),
	),
);
const isBefore = (key: (typeof drawKeys)[number]) => (match: SimMatch) => {
	const draw = matchDrawKey(match);
	return (
		match.phase === "playin" ||
		(draw !== null && drawKeys.indexOf(draw) < drawKeys.indexOf(key))
	);
};

test("random Worlds scenarios respect the Swiss and keep earlier rounds when redrawn", () => {
	for (let seed = 1; seed <= 100; seed++) {
		const random = seeded(seed);
		let scenario: Scenario = {
			name: "Propriedades",
			mode: random() < 0.5 ? "beginning" : "current",
			seed,
			rulesVersion: RULES_VERSION,
			picks: {},
		};
		for (let step = 0; step < 80; step++) {
			const simulation = simulate(worldsSnapshot, scenario);
			assert.equal(simulation.blocked, null);
			assertNoSelfMatch(teamsOf(simulation.matches));
			const rounds = Map.groupBy(
				simulation.matches.filter(({ phase }) =>
					["swiss", "quarter"].includes(phase),
				),
				({ round }) => round,
			);
			for (const round of rounds.values())
				assertDistinct(round.flatMap(({ teams }) => teams));
			assertDistinct(
				simulation.matches
					.filter(({ phase, teams }) => phase === "swiss" && teams[0])
					.map(({ teams }) => [...teams].sort().join(":")),
			);
			if (simulation.champion) break;

			const target =
				random() < 0.15
					? getDrawTarget(simulation, random() < 0.6 ? "swiss" : "quarter")
					: null;
			if (target) {
				const redrawn = redrawRound(
					worldsSnapshot,
					scenario,
					target.key,
					1 + Math.floor(random() * 1e9),
				);
				const earlier = (matches: readonly SimMatch[]) =>
					matches
						.filter(isBefore(target.key))
						.map(({ id, teams, score }) => [id, teams, score]);
				assert.deepEqual(
					earlier(simulate(worldsSnapshot, redrawn).matches),
					earlier(simulation.matches),
				);
				scenario = redrawn;
				continue;
			}
			const match = pickOne(
				random,
				simulation.matches.filter(
					({ score, teams, origin }) =>
						!score && origin !== "real" && teams.every(Boolean),
				),
			);
			if (!match) break;
			scenario = setPick(
				worldsSnapshot,
				scenario,
				match.id,
				anyScore(random)(match),
			);
		}
	}
});

test("random Americas qualifiers never pair a team with itself or repeat a spot", () => {
	for (let seed = 1; seed <= 100; seed++) {
		const random = seeded(seed);
		const draft =
			random() < 0.5 ? newAmericasDraft() : publishedAmericasDraft();
		const result = simulateAmericas(draft, someScores(random, 0.9));
		assertNoSelfMatch(teamsOf(result.matches));
		assertDistinct(result.matches.map(({ id }) => id));
		assertDistinct(Object.values(result.qualifiers));
		assert.deepEqual(
			simulateAmericas({ ...draft, picks: result.picks }).picks,
			result.picks,
		);
	}
});

test("random Brazil qualifier picks never pair a team with itself", () => {
	for (let seed = 1; seed <= 15; seed++) {
		const random = seeded(seed);
		let draft = newBrazilDraft();
		for (let step = 0; step < 40; step++) {
			const result = simulateBrazil(draft);
			assertNoSelfMatch(teamsOf(result.matches));
			assertDistinct(result.qualified);
			const match = pickOne(
				random,
				result.matches.filter(
					({ teams, origin }) => origin !== "real" && teams.every(Boolean),
				),
			);
			if (!match) break;
			draft = setBrazilScore(
				draft,
				match.id,
				random() < 0.1 ? null : anyScore(random)(match),
			);
		}
	}
});
