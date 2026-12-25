import { createGrid } from "@esports-simulator/api/grid";
import { createAuth } from "@esports-simulator/auth";
import { createDb } from "@esports-simulator/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const grid = ENV.GRID_API_KEY ? createGrid(ENV.GRID_API_KEY) : null;
export const auth = createAuth(ENV, db);
