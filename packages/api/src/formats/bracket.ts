import { z } from "zod";
import { pickSchema, type Score, validScore } from "../worlds/model";

export type SeriesSlot =
	| { from: "entrant"; index: number }
	| { from: "winner" | "loser"; series: string }
	| {
			from: "seededLoser";
			seed: "higher" | "lower";
			series: readonly [string, string];
	  };
export type SeriesSpec = {
	key: string;
	bracket: string;
	round: string;
	bestOf: 1 | 3 | 5;
	slots: readonly [SeriesSlot, SeriesSlot];
};
export type BracketFormat = {
	entrants: number;
	series: readonly SeriesSpec[];
	placements: readonly SeriesSlot[];
};
export type BracketResult = z.infer<typeof pickSchema>;
export type BracketResults = Readonly<Record<string, BracketResult>>;
export type BracketState = {
	entrants: readonly string[];
	real: BracketResults;
	picks: BracketResults;
};
export type BracketSeries = Omit<SeriesSpec, "slots"> & {
	teams: readonly [string | null, string | null];
	score: Score | null;
	origin: "real" | "simulated" | null;
	winner: string | null;
	loser: string | null;
};

export const entrant = (index: number): SeriesSlot => ({
	from: "entrant",
	index,
});
export const winnerOf = (series: string): SeriesSlot => ({
	from: "winner",
	series,
});
export const loserOf = (series: string): SeriesSlot => ({
	from: "loser",
	series,
});
/** Loser of two series, picked by entrant order. Stays open until both series are decided. */
export const seededLoserOf = (
	seed: "higher" | "lower",
	...series: [string, string]
): SeriesSlot => ({ from: "seededLoser", seed, series });

const sourcesOf = (slot: SeriesSlot) =>
	slot.from === "entrant" ? [] : [slot.series].flat();

function slotId(slot: SeriesSlot) {
	if (slot.from === "entrant") return `entrant:${slot.index}`;
	if (slot.from === "seededLoser")
		return `${slot.seed}Loser:${slot.series.join("+")}`;
	return `${slot.from}:${slot.series}`;
}

export function defineBracket(format: BracketFormat): BracketFormat {
	const known = new Set<string>();
	const used = new Set<string>();
	function use(slot: SeriesSlot) {
		const id = slotId(slot);
		if (
			slot.from === "entrant"
				? !Number.isInteger(slot.index) ||
					slot.index < 0 ||
					slot.index >= format.entrants
				: !sourcesOf(slot).every((key) => known.has(key))
		)
			throw new Error(`Origem inválida na chave: ${id}.`);
		if (used.has(id)) throw new Error(`Origem repetida na chave: ${id}.`);
		used.add(id);
	}
	for (const series of format.series) {
		if (known.has(series.key))
			throw new Error(`Série repetida na chave: ${series.key}.`);
		series.slots.forEach(use);
		known.add(series.key);
	}
	format.placements.forEach(use);
	for (let index = 0; index < format.entrants; index++)
		if (!used.has(slotId(entrant(index))))
			throw new Error(`Participante sem série na chave: ${index}.`);
	return format;
}

export function simulateBracket(
	format: BracketFormat,
	state: BracketState,
	fillScore?: (series: BracketSeries) => Score | undefined,
) {
	if (
		state.entrants.length !== format.entrants ||
		new Set(state.entrants).size !== format.entrants
	)
		throw new Error("Participantes inválidos para a chave.");

	const played = new Map<string, BracketSeries>();
	const picks: Record<string, BracketResult> = {};
	function resolve(slot: SeriesSlot) {
		if (slot.from === "entrant") return state.entrants[slot.index] ?? null;
		if (slot.from !== "seededLoser")
			return played.get(slot.series)?.[slot.from] ?? null;
		const losers = state.entrants.filter((team) =>
			slot.series.some((key) => played.get(key)?.loser === team),
		);
		return losers.length === 2
			? (losers[slot.seed === "higher" ? 0 : 1] ?? null)
			: null;
	}

	for (const { slots, ...spec } of format.series) {
		const a = resolve(slots[0]);
		const b = resolve(slots[1]);
		const pending: BracketSeries = {
			...spec,
			teams: [a, b],
			score: null,
			origin: null,
			winner: null,
			loser: null,
		};
		const matches = (result: BracketResult | undefined) =>
			result?.teams[0] === a &&
			result.teams[1] === b &&
			validScore(result.score, spec.bestOf);
		const real = state.real[spec.key];
		if (real && !matches(real))
			throw new Error(`Resultado real incompatível com a chave: ${spec.key}.`);
		const pick = state.picks[spec.key];
		const score =
			real?.score ??
			(matches(pick) ? pick?.score : undefined) ??
			(a && b ? fillScore?.(pending) : undefined);
		if (!a || !b || !score) {
			played.set(spec.key, pending);
			continue;
		}
		if (!validScore(score, spec.bestOf))
			throw new Error(`Placar inválido para a série: ${spec.key}.`);
		if (!real) picks[spec.key] = { teams: [a, b], score };
		const firstWon = score[0] > score[1];
		played.set(spec.key, {
			...pending,
			score,
			origin: real ? "real" : "simulated",
			winner: firstWon ? a : b,
			loser: firstWon ? b : a,
		});
	}

	return {
		series: [...played.values()],
		picks,
		placements: format.placements.map(resolve),
	};
}

export function setBracketPick(
	format: BracketFormat,
	state: BracketState,
	key: string,
	score: Score | null,
): BracketResults {
	const current = simulateBracket(format, state);
	const series = current.series.find((item) => item.key === key);
	if (!series) throw new Error(`Série inexistente: ${key}.`);
	if (series.origin === "real")
		throw new Error("Resultados reais não podem ser alterados.");
	const { [key]: _, ...others } = current.picks;
	const [a, b] = series.teams;
	if (score && (!a || !b || !validScore(score, series.bestOf)))
		throw new Error("Palpite inválido para a série.");
	const picks: BracketResults =
		score && a && b ? { ...others, [key]: { teams: [a, b], score } } : others;
	return simulateBracket(format, { ...state, picks }).picks;
}

const picksSchema = z.record(z.string().max(50), pickSchema);
export const parseBracketPicks = (value: unknown): BracketResults =>
	picksSchema.safeParse(value).data ?? {};
