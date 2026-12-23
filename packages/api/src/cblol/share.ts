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
	cblolOpening,
	cblolPaths,
	cblolRegular,
	cblolTeams,
	emptyCblolPicks,
	simulateCblol,
} from "./cup";

const entrants = cblolTeams.map(({ id }) => id);
const basis = ["cblol-cup-2027", cblolRegular, cblolKnockout, entrants];
const regularLength = cblolRegular.series.length;
const openingLength = cblolOpening.series.length;
const automaticPath = "q0";

export type SharedCblol = {
	regular: SharedBracket;
	knockout: SharedBracket;
	path: CblolPath | null;
};

export const shareCblol = ({
	regular,
	knockout,
	path,
	automatic,
}: Pick<
	ReturnType<typeof simulateCblol>,
	"regular" | "knockout" | "path" | "automatic"
>) =>
	sealCode(
		encodeSeries(regular) +
			(automatic ? automaticPath : path) +
			encodeSeries(knockout),
		basis,
	);

export function openSharedCblol(sealed: string): SharedCblol | null {
	const code = openCode(sealed, basis);
	if (code === null) return null;
	const pathCode = code.slice(regularLength, regularLength + 2);
	const path =
		pathCode === automaticPath
			? null
			: cblolPaths.find((item) => pathCode === item);
	const regular = decodeSeries(
		cblolRegular,
		entrants,
		code.slice(0, regularLength),
	);
	if (path === undefined || !regular) return null;
	const knockoutCode = code.slice(regularLength + 2);
	const season = (knockout: SharedBracket["picks"]) =>
		simulateCblol({
			real: { regular: {}, knockout: {}, path: null },
			picks: { ...emptyCblolPicks, regular: regular.picks, knockout, path },
		});
	const { bracket } = season({});
	const opening = decodeSeries(
		cblolOpening,
		bracket.entrants,
		knockoutCode.slice(0, openingLength),
	);
	if (!opening) return null;
	const { complete, path: chosen } = season(opening.picks);
	const knockout = decodeSeries(
		cblolKnockout[chosen],
		bracket.entrants,
		knockoutCode,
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
