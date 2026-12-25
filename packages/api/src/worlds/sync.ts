import * as repository from "@esports-simulator/db/worlds";
import { type Snapshot, validateSnapshot } from "./model";

/** Publishes only validated changes, and stops asking once every series is decided. */
export async function syncWorldsResults(
	db: repository.WorldsDatabase,
	collect: () => Promise<Snapshot>,
) {
	const current = await repository.latestSnapshot(db);
	const stored = current && validateSnapshot(current.payload);
	if (stored?.matches.every(({ score }) => score))
		return { changed: false, id: stored.id, snapshot: stored };
	const snapshot = validateSnapshot(await collect());
	if (
		stored &&
		(stored.id === snapshot.id ||
			Date.parse(stored.importedAt) > Date.parse(snapshot.importedAt))
	)
		return { changed: false, id: stored.id, snapshot: stored };
	await repository.publishSnapshot(db, snapshot, snapshot);
	return { changed: true, id: snapshot.id, snapshot };
}
