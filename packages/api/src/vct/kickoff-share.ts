import type { BracketSeries } from "../formats/bracket";
import {
	decodeSeries,
	encodeSeries,
	openCode,
	sealCode,
} from "../formats/share";
import { type KickoffRegion, kickoffFormat, kickoffs } from "./kickoff";

const entrantsOf = (region: KickoffRegion) =>
	kickoffs[region].teams.map(({ id }) => id);
const basis = (region: KickoffRegion) => [
	region,
	kickoffFormat,
	entrantsOf(region),
];

export const shareKickoff = (
	region: KickoffRegion,
	series: readonly BracketSeries[],
) => sealCode(encodeSeries(series), basis(region));

export function openSharedKickoff(region: KickoffRegion, sealed: string) {
	const code = openCode(sealed, basis(region));
	return code === null
		? null
		: decodeSeries(kickoffFormat, entrantsOf(region), code);
}
