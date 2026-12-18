import * as repository from "@esports-simulator/db/vct";
import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import { validateVctSnapshot, vctPollInterval } from "./results";
import { collectVlrAmericas } from "./vlr";

export async function syncAmericasResults(
	db: WorldsDatabase,
	collect = collectVlrAmericas,
	now = new Date(),
) {
	const stored = await repository.latestVctResults(db, "americas");
	const current = stored ? validateVctSnapshot(stored) : undefined;
	if (
		current &&
		now.getTime() - Date.parse(current.collectedAt) < vctPollInterval(now)
	)
		return { changed: false, snapshot: current };
	const snapshot = validateVctSnapshot(await collect());
	if (Date.parse(snapshot.collectedAt) > now.getTime() + 60_000)
		throw new Error("Future VLR snapshot");
	if (current) {
		if (Date.parse(snapshot.collectedAt) <= Date.parse(current.collectedAt))
			return { changed: false, snapshot: current };
		for (const match of current.matches) {
			const next = snapshot.matches.find((m) => m.id === match.id);
			if (
				!next ||
				(match.status === "completed" && next.status !== "completed") ||
				(match.outcome.kind !== "unavailable" &&
					next.outcome.kind === "unavailable")
			)
				throw new Error("Regressive VLR snapshot");
		}
	}
	await repository.publishVctResults(db, "americas", snapshot);
	const published = validateVctSnapshot(
		await repository.latestVctResults(db, "americas"),
	);
	return { changed: published.id !== current?.id, snapshot: published };
}
