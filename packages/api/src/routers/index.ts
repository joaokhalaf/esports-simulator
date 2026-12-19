import type { RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";
import { cblolRouter } from "./cblol";
import { lecRouter } from "./lec";
import { vctRouter } from "./vct";
import { worldsRouter } from "./worlds";

export const appRouter = {
	worlds: worldsRouter,
	vct: vctRouter,
	lec: lecRouter,
	cblol: cblolRouter,
	healthCheck: publicProcedure.handler(() => {
		return "OK";
	}),
	privateData: protectedProcedure.handler(({ context }) => {
		return {
			message: "This is private",
			user: context.session?.user,
		};
	}),
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
