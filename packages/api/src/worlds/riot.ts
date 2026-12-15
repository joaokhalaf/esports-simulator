import { createHash } from "node:crypto";
import { z } from "zod";
import { homeEvents } from "../lolesports";
import { validateRealProgression } from "./engine";
import {
	type Match,
	type Snapshot,
	type Team,
	validateSnapshot,
} from "./model";

const TOURNAMENT = "115660540725177488";
const rawTeam = z.object({
	teamId: z.string(),
	name: z.string(),
	code: z.string(),
	image: z.string().nullable(),
	homeLeague: z.object({ regionSlug: z.string().nullable() }).nullable(),
	result: z
		.object({ gameWins: z.number(), outcome: z.string().nullable() })
		.nullable(),
});
const responseSchema = z.object({
	data: z.object({
		esports: z.object({
			events: z.array(
				z.object({
					id: z.string(),
					startTime: z.string(),
					blockName: z.string(),
					state: z.string(),
					tournament: z.object({ id: z.string() }),
					matchTeams: z.array(rawTeam).length(2),
					match: z.object({
						strategy: z.object({
							type: z.literal("bestOf"),
							count: z.union([z.literal(1), z.literal(3), z.literal(5)]),
						}),
					}),
				}),
			),
			pages: z.object({
				older: z.string().nullable(),
				newer: z.string().nullable(),
			}),
		}),
	}),
});

export function makeSnapshot(
	data: Omit<Snapshot, "id" | "importedAt">,
	importedAt = new Date().toISOString(),
): Snapshot {
	const id = createHash("sha256").update(JSON.stringify(data)).digest("hex");
	const snapshot = validateSnapshot({ ...data, id, importedAt });
	validateRealProgression(snapshot);
	return snapshot;
}

export function normalizeRiot(payload: unknown): Snapshot {
	const response = responseSchema.parse(payload);
	const events = response.data.esports.events;
	if (response.data.esports.pages.older || response.data.esports.pages.newer)
		throw new Error(
			"A API retornou dados paginados; importação incompleta recusada.",
		);
	const teams = new Map<string, Team>();
	const phases: Record<string, Match["phase"]> = {
		"Fase de Entrada": "playin",
		"Fase Suíça": "swiss",
		"Quartas de Final": "quarter",
		Semifinais: "semi",
		Finais: "final",
	};
	const matches: Match[] = events.map((event) => {
		if (
			event.tournament.id !== TOURNAMENT ||
			!event.startTime.startsWith("2026-")
		)
			throw new Error("A API retornou outra edição do campeonato.");
		const phase = phases[event.blockName];
		if (!phase) throw new Error(`Fase não suportada: ${event.blockName}.`);
		for (const team of event.matchTeams)
			if (team.teamId !== "0")
				teams.set(team.teamId, {
					id: team.teamId,
					name: team.name,
					code: team.code,
					image: (team.image ?? "").replace(/^http:/, "https:"),
					region: team.homeLeague?.regionSlug ?? "",
				});
		const a = event.matchTeams[0];
		const b = event.matchTeams[1];
		if (!a || !b) throw new Error("Adversários ausentes.");
		return {
			id: event.id,
			startTime: event.startTime,
			phase,
			teams: [
				a.teamId === "0" ? null : a.teamId,
				b.teamId === "0" ? null : b.teamId,
			],
			bestOf: event.match.strategy.count,
			score:
				event.state === "completed" && a.result && b.result
					? [a.result.gameWins, b.result.gameWins]
					: null,
		};
	});
	matches.sort(
		(a, b) =>
			a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id),
	);
	return makeSnapshot({
		source: "riot",
		tournamentId: TOURNAMENT,
		teams: [...teams.values()].sort((a, b) => a.id.localeCompare(b.id)),
		matches,
	});
}

let cache: { value: Snapshot; until: number } | undefined;
let pending: Promise<Snapshot> | undefined;
let retryAfter = 0;
export function importWorlds(): Promise<Snapshot> {
	if (cache && cache.until > Date.now()) return Promise.resolve(cache.value);
	if (pending) return pending;
	if (Date.now() < retryAfter)
		return Promise.reject(
			new Error(
				"Importação temporariamente indisponível. Tente novamente em 30 segundos.",
			),
		);
	pending = (async () => {
		const payload = await homeEvents({
			sport: ["lol"],
			leagues: ["98767975604431411"],
			eventDateStart: "2026-01-01",
			eventDateEnd: "2026-12-31",
			pageSize: 100,
		});
		const value = normalizeRiot(payload);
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
