import * as repository from "@esports-simulator/db/vct";
import { publicProcedure } from "../index";
import { validateKickoffSnapshot } from "../vct/kickoff-results";

export const vctRouter = {
	kickoff: publicProcedure.handler(async ({ context }) => {
		try {
			const payload = await repository.latestVctResults(context.db, "kickoff");
			return {
				snapshot: payload ? validateKickoffSnapshot(payload) : null,
				storageAvailable: true,
			};
		} catch {
			return { snapshot: null, storageAvailable: false };
		}
	}),
};
