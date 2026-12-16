import { type Score, validScore } from "../worlds/model";
import {
	type BracketFormat,
	type BracketResults,
	type BracketSeries,
	simulateBracket,
} from "./bracket";

// One symbol per series: 0 is open, 1-6 a pick and a-f the same scores as official results.
const picked = "123456";
const official = "abcdef";
const checksumLength = 7;

export type SharedBracket = {
	picks: BracketResults;
	/** Series the sender saw as official. Check them before showing them as such. */
	official: readonly string[];
};

export function encodeSeries(series: readonly BracketSeries[]) {
	return series
		.map(({ score, origin }) => {
			if (!score) return "0";
			const index = Math.min(...score) + (score[0] > score[1] ? 0 : 3);
			return (origin === "real" ? official : picked)[index];
		})
		.join("");
}

function scoreOf(index: number, bestOf: number): Score {
	const target = Math.ceil(bestOf / 2);
	return index < 3 ? [target, index] : [index - 3, target];
}

export function decodeSeries(
	format: BracketFormat,
	entrants: readonly string[],
	code: string,
): SharedBracket | null {
	if (code.length !== format.series.length) return null;
	const scores = new Map<string, Score>();
	const claimed: string[] = [];
	for (const [position, { key, bestOf }] of format.series.entries()) {
		const symbol = code[position] ?? "";
		if (symbol === "0") continue;
		const index = Math.max(picked.indexOf(symbol), official.indexOf(symbol));
		if (index < 0) return null;
		const score = scoreOf(index, bestOf);
		if (!validScore(score, bestOf)) return null;
		scores.set(key, score);
		if (official.includes(symbol)) claimed.push(key);
	}
	const { picks } = simulateBracket(
		format,
		{ entrants, real: {}, picks: {} },
		({ key }) => scores.get(key),
	);
	return Object.keys(picks).length === scores.size
		? { picks, official: claimed }
		: null;
}

function checksum(value: string) {
	let hash = 0x811c9dc5;
	for (let index = 0; index < value.length; index++)
		hash = Math.imul(hash ^ value.charCodeAt(index), 0x01000193) >>> 0;
	return hash.toString(36).padStart(checksumLength, "0");
}

/** `basis` is everything the code depends on, so a link never changes meaning when a draw does. */
export const sealCode = (code: string, basis: unknown) =>
	`p${code}${checksum(JSON.stringify(basis) + code)}`;

export function openCode(sealed: string, basis: unknown) {
	const code = sealed.slice(1, -checksumLength);
	return sealCode(code, basis) === sealed ? code : null;
}

/** Splits a shared bracket into results confirmed by the current data and picks. */
export function confirmShared(
	{ picks, official: claimed }: SharedBracket,
	real: BracketResults,
) {
	const confirmed = new Set(
		claimed.filter(
			(key) => JSON.stringify(real[key]) === JSON.stringify(picks[key]),
		),
	);
	const entries = Object.entries(picks);
	return {
		real: Object.fromEntries(entries.filter(([key]) => confirmed.has(key))),
		picks: Object.fromEntries(entries.filter(([key]) => !confirmed.has(key))),
	};
}
