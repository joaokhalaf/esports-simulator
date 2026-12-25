import type { Grid, GridSeries } from "../src/grid";

export const gridWith = (series: readonly GridSeries[]): Grid => ({
	tournament: async () => [...series],
});
