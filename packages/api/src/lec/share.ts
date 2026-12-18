import {
	confirmShared,
	decodeSeries,
	encodeSeries,
	openCode,
	type SharedBracket,
	sealCode,
} from "../formats/share";
import {
	emptyLecPicks,
	type LecOpponent,
	type LecPicks,
	type LecReal,
	type LecState,
	lecOpponents,
	lecPlayoffs,
	lecRegular,
	lecTeams,
	simulateLec,
} from "./winter";

const entrants = lecTeams.map(({ id }) => id);
const basis = ["lec-winter-2027", lecRegular, lecPlayoffs, entrants];
const regularLength = lecRegular.series.length;

export type SharedLec = {
	regular: SharedBracket;
	playoffs: SharedBracket;
	opponent: LecOpponent;
};

export const shareLec = ({
	regular,
	playoffs,
	opponent,
}: Pick<ReturnType<typeof simulateLec>, "regular" | "playoffs" | "opponent">) =>
	sealCode(encodeSeries(regular) + opponent + encodeSeries(playoffs), basis);

export function openSharedLec(sealed: string): SharedLec | null {
	const code = openCode(sealed, basis);
	if (code === null) return null;
	const opponent = lecOpponents.find(
		(seed) => String(seed) === code[regularLength],
	);
	const regular = decodeSeries(
		lecRegular,
		entrants,
		code.slice(0, regularLength),
	);
	if (!opponent || !regular) return null;
	const { bracket, complete } = simulateLec({
		real: { regular: {}, playoffs: {}, opponent: null },
		picks: { ...emptyLecPicks, regular: regular.picks, opponent },
	});
	const playoffs = decodeSeries(
		lecPlayoffs[opponent],
		bracket.entrants,
		code.slice(regularLength + 1),
	);
	if (!playoffs || (!complete && Object.keys(playoffs.picks).length))
		return null;
	return { regular, playoffs, opponent };
}

export const sharedLecPicks = (shared: SharedLec): LecPicks => ({
	regular: shared.regular.picks,
	playoffs: shared.playoffs.picks,
	opponent: shared.opponent,
});

export function sharedLecState(shared: SharedLec, real: LecReal): LecState {
	const regular = confirmShared(shared.regular, real.regular);
	const playoffs = confirmShared(shared.playoffs, real.playoffs);
	return {
		real: { regular: regular.real, playoffs: playoffs.real, opponent: null },
		picks: {
			regular: regular.picks,
			playoffs: playoffs.picks,
			opponent: shared.opponent,
		},
	};
}
