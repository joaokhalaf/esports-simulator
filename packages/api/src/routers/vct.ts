import * as repository from "@esports-simulator/db/vct";
import { publicProcedure } from "../index";
import { validateKickoffSnapshot } from "../vct/kickoff-results";
import { validateVctSnapshot } from "../vct/results";

export const vctRouter = {
	brazil: publicProcedure.handler(async ({ context }) => {
		try {
			const payload = await repository.latestVctResults(context.db, "brazil");
			return {
				snapshot: payload ? validateVctSnapshot(payload) : null,
				storageAvailable: true,
			};
		} catch {
			return { snapshot: null, storageAvailable: false };
		}
	}),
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
