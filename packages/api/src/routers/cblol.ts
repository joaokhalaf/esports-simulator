import * as repository from "@esports-simulator/db/vct";
import { validateCblolSnapshot } from "../cblol/results";
import { publicProcedure } from "../index";

export const cblolRouter = {
	cup: publicProcedure.handler(async ({ context }) => {
		try {
			const payload = await repository.latestVctResults(
				context.db,
				"cblol-cup-2027",
			);
			return {
				snapshot: payload ? validateCblolSnapshot(payload) : null,
				storageAvailable: true,
			};
		} catch {
			return { snapshot: null, storageAvailable: false };
		}
	}),
};
