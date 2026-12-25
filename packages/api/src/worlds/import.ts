import { createHash } from "node:crypto";
import type { Grid, GridSeries } from "../grid";
import { validateRealProgression } from "./engine";
import { type Match, type Snapshot, validateSnapshot } from "./model";
import seed from "./seed.json";

const GRID_TOURNAMENT = "831629";
const initial = validateSnapshot(seed);
/** The 46 series are played strictly in phase order. */
const phases = initial.matches.map(({ phase }) => phase);
/** GRID team ID to the team ID used by saved scenarios. */
const teamIds = new Map([
	["47351", "98767991877340524"],
	["53165", "111692118851466302"],
	["47389", "100205576309502431"],
	["52978", "107251245690956393"],
	["47558", "100205573495116443"],
	["47472", "99566404848691211"],
	["406", "100205573496804586"],
	["375", "99566404854685458"],
	["356", "99566404853854212"],
	["47619", "103461966965149786"],
	["20483", "99566404856367466"],
	["47380", "98767991926151025"],
	["48179", "100725845018863243"],
	["47363", "98926509885559666"],
	["3946", "107700199633958891"],
	["47946", "109480204628225868"],
	["47494", "98767991853197861"],
	["54305", "113661839307879869"],
	["54198", "99566405941863385"],
]);

export function makeSnapshot(
	data: Omit<Snapshot, "id" | "importedAt">,
	importedAt = new Date().toISOString(),
): Snapshot {
	const id = createHash("sha256").update(JSON.stringify(data)).digest("hex");
	const snapshot = validateSnapshot({ ...data, id, importedAt });
	validateRealProgression(snapshot);
	return snapshot;
}

/** Match IDs are the LoL Esports ones, as in saved scenarios. */
export function normalizeWorlds(series: readonly GridSeries[]): Snapshot {
	const team = (id: string | null) => {
		if (id === null) return null;
		const known = teamIds.get(id);
		if (!known) throw new Error(`Equipe desconhecida na GRID: ${id}.`);
		return known;
	};
	const matches = series
		.toSorted(
			(a, b) =>
				a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id),
		)
		.map((item, index): Match => {
			const phase = phases[index];
			if (!phase || !item.officialId)
				throw new Error("A GRID devolveu uma partida fora do formato.");
			const [home, away] = item.teams;
			return {
				id: item.officialId,
				startTime: item.startTime,
				phase,
				teams: [team(home), team(away)],
				bestOf: item.bestOf,
				score: item.state === "completed" ? item.score : null,
			};
		});
	return makeSnapshot({
		source: "riot",
		tournamentId: initial.tournamentId,
		teams: initial.teams,
		matches,
	});
}

let cache: { value: Snapshot; until: number } | undefined;
let pending: Promise<Snapshot> | undefined;
let retryAfter = 0;
export function importWorlds(grid: Grid): Promise<Snapshot> {
	if (cache && cache.until > Date.now()) return Promise.resolve(cache.value);
	if (pending) return pending;
	if (Date.now() < retryAfter)
		return Promise.reject(
			new Error(
				"Importação temporariamente indisponível. Tente novamente em 30 segundos.",
			),
		);
	pending = (async () => {
		const value = normalizeWorlds(
			await grid.tournament(GRID_TOURNAMENT, { now: new Date() }),
		);
		cache = { value, until: Date.now() + 300_000 };
		return value;
	})()
		.catch((error: unknown) => {
			retryAfter = Date.now() + 30_000;
			throw error;
		})
		.finally(() => {
			pending = undefined;
		});
	return pending;
}
