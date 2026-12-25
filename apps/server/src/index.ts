import {
	collectCblol,
	syncCblolResults,
} from "@esports-simulator/api/cblol/sync";
import type { Grid } from "@esports-simulator/api/grid";
import { collectLec, syncLecResults } from "@esports-simulator/api/lec/sync";
import { syncKickoffResults } from "@esports-simulator/api/vct/kickoff-sync";
import { importWorlds } from "@esports-simulator/api/worlds/import";
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { ENV } from "./env.server";
import { RESULTS_SYNC_INTERVAL, syncWorldsResults } from "./results-sync";
import { auth, db, grid } from "./services";

const app = createApp({ auth, db, grid }, ENV);
serve({ fetch: app.fetch, port: ENV.PORT }, (info) => {
	console.log(`Server is running on http://localhost:${info.port}`);
});

const gridSyncs = (source: Grid) => [
	syncWorldsResults(db, () => importWorlds(source)),
	syncLecResults(db, collectLec(source)),
	syncCblolResults(db, collectCblol(source)),
];

// Tests use deterministic fixtures. Production Node and local development collect automatically.
if (process.env.NODE_ENV !== "test") {
	let running = false;
	if (!grid)
		console.warn("Sem GRID_API_KEY: Worlds, LEC e CBLOL não serão coletados.");
	const sync = async () => {
		if (running) return;
		running = true;
		try {
			const results = await Promise.allSettled([
				syncKickoffResults(db),
				...(grid ? gridSyncs(grid) : []),
			]);
			if (results.some((result) => result.status === "rejected"))
				console.error(
					"Coleta incompleta; últimos resultados válidos preservados.",
				);
		} catch {
			console.error(
				"Falha na sincronização dos resultados; últimos dados preservados.",
			);
		} finally {
			running = false;
		}
	};
	void sync();
	const timer = setInterval(() => {
		void sync();
	}, RESULTS_SYNC_INTERVAL);
	timer.unref();
	for (const signal of ["SIGINT", "SIGTERM"] as const)
		process.on(signal, () => clearInterval(timer));
}
