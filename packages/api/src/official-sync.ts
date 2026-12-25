import * as repository from "@esports-simulator/db/vct";
import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import type { OfficialMatch } from "./formats/official";

type Snapshot = {
	collectedAt: string;
	matches: readonly Pick<OfficialMatch, "id" | "state">[];
};

export async function syncOfficialResults<Result extends Snapshot>(
	db: WorldsDatabase,
	tournament: {
		id: repository.VctResultsId;
		validate: (value: unknown) => Result;
		pollInterval: (now: Date) => number;
	},
	collect: (now: Date, current: Result | undefined) => Promise<Result>,
	now: Date,
) {
	const stored = await repository.latestVctResults(db, tournament.id);
	const current = stored ? tournament.validate(stored) : undefined;
	if (
		current &&
		now.getTime() - Date.parse(current.collectedAt) <
			tournament.pollInterval(now) - 30_000
	)
		return { changed: false, snapshot: current };
	const snapshot = await collect(now, current);
	for (const match of current?.matches ?? [])
		if (
			match.state === "completed" &&
			snapshot.matches.find(({ id }) => id === match.id)?.state !== "completed"
		)
			throw new Error("A fonte removeu um resultado já publicado.");
	await repository.publishVctResults(db, tournament.id, snapshot);
	return { changed: true, snapshot };
}
