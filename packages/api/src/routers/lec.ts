import * as repository from "@esports-simulator/db/vct";
import { publicProcedure } from "../index";
import { validateLecSnapshot } from "../lec/results";

export const lecRouter = {
	winter: publicProcedure.handler(async ({ context }) => {
		try {
			const payload = await repository.latestVctResults(
				context.db,
				"lec-winter-2027",
			);
			return {
				snapshot: payload ? validateLecSnapshot(payload) : null,
				storageAvailable: true,
			};
		} catch {
			return { snapshot: null, storageAvailable: false };
		}
	}),
};
