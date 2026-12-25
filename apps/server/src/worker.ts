import type { D1Database, Fetcher } from "@cloudflare/workers-types";
import {
	collectCblol,
	syncCblolResults,
} from "@esports-simulator/api/cblol/sync";
import { createGrid } from "@esports-simulator/api/grid";
import { collectLec, syncLecResults } from "@esports-simulator/api/lec/sync";
import { syncKickoffResults } from "@esports-simulator/api/vct/kickoff-sync";
import { importWorlds } from "@esports-simulator/api/worlds/import";
import { createCloudflareAuth } from "@esports-simulator/auth/cloudflare";
import { createD1Store } from "@esports-simulator/db/d1/index";
import { createApp } from "./app";
import { syncWorldsResults } from "./results-sync";

export type WorkerEnv = {
	DB: D1Database;
	ASSETS: Pick<Fetcher, "fetch">;
	PUBLIC_URL: string;
	BETTER_AUTH_SECRET: string;
	GRID_API_KEY: string;
	ADMIN_USER_IDS?: string;
};

export default {
	async scheduled(_controller: unknown, env: WorkerEnv) {
		const db = createD1Store(env.DB);
		const grid = createGrid(env.GRID_API_KEY);
		const results = await Promise.allSettled([
			syncWorldsResults(db, () => importWorlds(grid)),
			syncKickoffResults(db),
			syncLecResults(db, collectLec(grid)),
			syncCblolResults(db, collectCblol(grid)),
		]);
		const failures = results.filter((result) => result.status === "rejected");
		for (const { reason } of failures) console.error(reason);
		if (failures.length)
			throw new Error(
				"Coleta incompleta; últimos resultados válidos preservados.",
			);
	},
	async fetch(request: Request, env: WorkerEnv): Promise<Response> {
		const path = new URL(request.url).pathname;
		if (path === "/health") return new Response("OK");
		if (
			path === "/rpc" ||
			path.startsWith("/rpc/") ||
			path.startsWith("/api/") ||
			path === "/api-reference" ||
			path.startsWith("/api-reference/")
		) {
			const auth = createCloudflareAuth(
				{
					BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET,
					BETTER_AUTH_URL: env.PUBLIC_URL,
					CORS_ORIGIN: env.PUBLIC_URL,
				},
				env.DB,
			);
			const app = createApp(
				{
					db: createD1Store(env.DB),
					auth,
					grid: createGrid(env.GRID_API_KEY),
				},
				{
					CORS_ORIGIN: env.PUBLIC_URL,
					ADMIN_USER_IDS: env.ADMIN_USER_IDS,
				},
			);
			return app.fetch(request);
		}
		return env.ASSETS.fetch(request);
	},
};
