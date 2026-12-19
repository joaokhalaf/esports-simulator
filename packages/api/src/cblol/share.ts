import {
	confirmShared,
	decodeSeries,
	encodeSeries,
	openCode,
	type SharedBracket,
	sealCode,
} from "../formats/share";
import {
	type CblolPath,
	type CblolPicks,
	type CblolReal,
	type CblolState,
	cblolKnockout,
	cblolPaths,
	cblolRegular,
	cblolTeams,
	emptyCblolPicks,
	simulateCblol,
} from "./cup";

const entrants = cblolTeams.map(({ id }) => id);
const basis = ["cblol-cup-2027", cblolRegular, cblolKnockout, entrants];
const regularLength = cblolRegular.series.length;

export type SharedCblol = {
	regular: SharedBracket;
	knockout: SharedBracket;
	path: CblolPath;
};

export const shareCblol = ({
	regular,
	knockout,
	path,
}: Pick<ReturnType<typeof simulateCblol>, "regular" | "knockout" | "path">) =>
	sealCode(encodeSeries(regular) + path + encodeSeries(knockout), basis);

export function openSharedCblol(sealed: string): SharedCblol | null {
	const code = openCode(sealed, basis);
	if (code === null) return null;
	const path = cblolPaths.find(
		(item) => code.slice(regularLength, regularLength + 2) === item,
	);
	const regular = decodeSeries(
		cblolRegular,
		entrants,
		code.slice(0, regularLength),
	);
	if (!path || !regular) return null;
	const { bracket, complete } = simulateCblol({
		real: { regular: {}, knockout: {}, path: null },
		picks: { ...emptyCblolPicks, regular: regular.picks, path },
	});
	const knockout = decodeSeries(
		cblolKnockout[path],
		bracket.entrants,
		code.slice(regularLength + 2),
	);
	if (!knockout || (!complete && Object.keys(knockout.picks).length))
		return null;
	return { regular, knockout, path };
}

export const sharedCblolPicks = (shared: SharedCblol): CblolPicks => ({
	regular: shared.regular.picks,
	knockout: shared.knockout.picks,
	path: shared.path,
});

export function sharedCblolState(
	shared: SharedCblol,
	real: CblolReal,
): CblolState {
	const regular = confirmShared(shared.regular, real.regular);
	const knockout = confirmShared(shared.knockout, real.knockout);
	return {
		real: { regular: regular.real, knockout: knockout.real, path: null },
		picks: {
			regular: regular.picks,
			knockout: knockout.picks,
			path: shared.path,
		},
	};
}
