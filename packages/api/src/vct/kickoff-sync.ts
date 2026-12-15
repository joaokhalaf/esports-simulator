import * as repository from "@esports-simulator/db/vct";
import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import { z } from "zod";
import { homeEvents } from "../lolesports";
import { kickoffRegions, kickoffs } from "./kickoff";
import {
	type KickoffSnapshot,
	validateKickoffSnapshot,
} from "./kickoff-results";
import { kickoffPollInterval } from "./kickoff-schedule";

const responseSchema = z.object({
	data: z.object({
		esports: z.object({
			events: z.array(
				z.object({
					id: z.string(),
					startTime: z.string(),
					state: z.string(),
					tournament: z.object({ id: z.string() }),
					matchTeams: z
						.array(
							z.object({
								teamId: z.string(),
								name: z.string(),
								code: z.string(),
								image: z.string().nullable(),
								result: z.object({ gameWins: z.number() }).nullable(),
							}),
						)
						.length(2),
					match: z.object({ strategy: z.object({ count: z.number() }) }),
				}),
			),
			pages: z.object({
				older: z.string().nullable(),
				newer: z.string().nullable(),
			}),
		}),
	}),
});

export function normalizeKickoff(
	payload: unknown,
	collectedAt: Date,
): KickoffSnapshot {
	const { events, pages } = responseSchema.parse(payload).data.esports;
	if (pages.older || pages.newer)
		throw new Error("A fonte devolveu uma lista parcial do Kickoff.");
	return validateKickoffSnapshot({
		collectedAt: collectedAt.toISOString(),
		matches: events.flatMap((event) => {
			const region = kickoffRegions.find(
				(id) => kickoffs[id].tournamentId === event.tournament.id,
			);
			if (!region) return [];
			return {
				id: event.id,
				region,
				startTime: event.startTime,
				bestOf: event.match.strategy.count,
				state: event.state,
				teams: event.matchTeams.map(({ teamId, name, code, image }) =>
					teamId === "0"
						? null
						: {
								sourceId: teamId,
								name,
								code,
								image: (image ?? "").replace(/^http:/, "https:"),
							},
				),
				score: event.matchTeams.map(({ result }) => result?.gameWins ?? 0),
			};
		}),
	});
}

const collect = async (now: Date) =>
	normalizeKickoff(
		await homeEvents({
			sport: ["val"],
			leagues: kickoffRegions.map((id) => kickoffs[id].leagueId),
			eventDateStart: "2027-01-01",
			eventDateEnd: "2027-02-28",
			pageSize: 200,
		}),
		now,
	);

export async function syncKickoffResults(
	db: WorldsDatabase,
	source = collect,
	now = new Date(),
) {
	const stored = await repository.latestVctResults(db, "kickoff");
	const current = stored ? validateKickoffSnapshot(stored) : undefined;
	if (
		current &&
		now.getTime() - Date.parse(current.collectedAt) <
			kickoffPollInterval(now) - 30_000
	)
		return { changed: false, snapshot: current };
	const snapshot = await source(now);
	for (const match of current?.matches ?? [])
		if (
			match.state === "completed" &&
			snapshot.matches.find(({ id }) => id === match.id)?.state !== "completed"
		)
			throw new Error("A fonte removeu um resultado já publicado.");
	await repository.publishVctResults(db, "kickoff", snapshot);
	return { changed: true, snapshot };
}
