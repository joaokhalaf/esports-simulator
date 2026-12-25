import type { Session } from "@esports-simulator/auth";
import type { WorldsDatabase } from "@esports-simulator/db/worlds";
import type { Grid } from "./grid";

export type Context = {
	session: Session | null;
	db: WorldsDatabase;
	grid: Grid | null;
	isAdmin: boolean;
};
