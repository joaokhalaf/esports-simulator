import type { BracketSeries } from "@esports-simulator/api/formats/bracket";
import type { OfficialMatch } from "@esports-simulator/api/formats/official";
import type { Score } from "@esports-simulator/api/worlds/model";
import { Lock, Shield } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";

export type SimulatorTeam = { name: string; code: string; image?: string };

const matchDate = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
});
export const formatMatchDate = (value: string) =>
	matchDate.format(new Date(value));

export function randomScore({ bestOf }: BracketSeries): Score {
	const target = Math.ceil(bestOf / 2);
	const other = Math.floor(Math.random() * target);
	return Math.random() < 0.5 ? [target, other] : [other, target];
}

export function toastLostPicks(count: number, restore: () => void) {
	toast(
		count === 1
			? "1 palpite que dependia desta série saiu."
			: `${count} palpites que dependiam desta série saíram.`,
		{
			id: "lost-picks",
			action: { label: "Desfazer", onClick: restore },
		},
	);
}

export function toastUsedShared(undo: () => void) {
	toast("Agora esta simulação é sua.", {
		id: "used-shared",
		action: { label: "Desfazer", onClick: undo },
	});
}

export function StorageNotice() {
	return (
		<p role="alert" className="notice">
			Não foi possível salvar neste navegador. Seus palpites continuam valendo
			até você fechar a página.
		</p>
	);
}

export function UnplacedNotice({ count }: { count: number }) {
	if (!count) return null;
	return (
		<p role="status" className="notice">
			{count === 1
				? "1 resultado oficial ainda não aparece na chave."
				: `${count} resultados oficiais ainda não aparecem na chave.`}{" "}
			Estamos conferindo os confrontos.
		</p>
	);
}

/** Warns only when the official results on screen are out of date. */
export function ResultsStatus({
	failed,
	collectedAt,
	pollInterval,
}: {
	failed: boolean;
	collectedAt: string | undefined;
	pollInterval: (now: Date) => number;
}) {
	if (!collectedAt) return null;
	const now = new Date();
	const late = now.getTime() - Date.parse(collectedAt) > 3 * pollInterval(now);
	if (!failed && !late) return null;
	return (
		<p role="status" className="notice">
			Resultados oficiais atrasados. Último dado: {formatMatchDate(collectedAt)}
			.
		</p>
	);
}

export function TeamLogo({ team }: { team: SimulatorTeam | undefined }) {
	const [failed, setFailed] = useState(false);
	return (
		<span
			className={team ? "team-mark" : "team-mark is-empty"}
			aria-hidden="true"
		>
			{team?.image && !failed ? (
				<img src={team.image} alt="" onError={() => setFailed(true)} />
			) : team ? (
				team.code.slice(0, team.code.length > 4 ? 2 : 4)
			) : (
				<Shield size={17} strokeWidth={1.5} />
			)}
		</span>
	);
}

export function SeriesRounds({
	series,
	renderCard,
}: {
	series: readonly BracketSeries[];
	renderCard: (series: BracketSeries) => ReactNode;
}) {
	const rounds = [...new Set(series.map(({ round }) => round))];
	return (
		<div className="sim-scroll">
			<div className="sim-rounds">
				{rounds.map((round, index) => {
					const matches = series.filter((match) => match.round === round);
					const following = series.filter(
						(match) => match.round === rounds[index + 1],
					).length;
					return (
						<section
							key={round}
							className="sim-round"
							data-link={
								!following
									? undefined
									: following < matches.length
										? "merge"
										: "straight"
							}
						>
							<h3>
								{round}
								<span>MD{matches[0]?.bestOf}</span>
							</h3>
							<div>
								{matches.map((match) => (
									<div className="sim-cell" key={match.key}>
										{renderCard(match)}
									</div>
								))}
							</div>
						</section>
					);
				})}
			</div>
		</div>
	);
}

export function SeriesCard({
	series,
	label,
	waiting,
	teams,
	scheduled,
	locked = false,
	traced,
	onPick,
}: {
	series: BracketSeries;
	label: string;
	waiting: (side: number) => string;
	teams: ReadonlyMap<string, SimulatorTeam>;
	scheduled: OfficialMatch | undefined;
	locked?: boolean;
	traced?: string | null;
	onPick: (score: Score | null) => void;
}) {
	const target = Math.ceil(series.bestOf / 2);
	const real = series.origin === "real";
	const ready = !locked && series.teams.every(Boolean);
	const names = series.teams.map(
		(id, side) => teams.get(id ?? "")?.name ?? waiting(side),
	);
	const won = series.score ? Number(series.score[1] > series.score[0]) : null;
	const scoreFor = (side: number, lost: number): Score =>
		side === 0 ? [target, lost] : [lost, target];
	return (
		<article
			className={`sim-card ${real ? "is-real" : ""}`}
			data-series={series.key}
			data-traced={(traced && series.teams.includes(traced)) || undefined}
			aria-label={`${label}: ${names.join(" contra ")}`}
		>
			<header>
				{scheduled?.state === "inProgress" ? (
					<span className="sim-live">
						Ao vivo · {scheduled.score.join("–")}
					</span>
				) : (
					<span>
						{scheduled && !series.score
							? formatMatchDate(scheduled.startTime)
							: label}
					</span>
				)}
				{real ? (
					<span className="sim-official">
						<Lock size={11} aria-hidden="true" /> Oficial
					</span>
				) : won === null || locked || target === 1 ? null : (
					<fieldset aria-label={`Placar de ${label}`}>
						{[0, 1, 2]
							.filter((lost) => lost < target)
							.map((lost) => (
								<button
									key={`${target}-${lost}`}
									type="button"
									aria-pressed={series.score?.[1 - won] === lost}
									onClick={() => onPick(scoreFor(won, lost))}
								>
									{target}–{lost}
								</button>
							))}
					</fieldset>
				)}
			</header>
			<div>
				{series.teams.map((id, side) => {
					const team = teams.get(id ?? "");
					const chosen = won === side;
					return (
						<button
							key={side === 0 ? "first" : "second"}
							type="button"
							className="sim-team"
							data-team={id ?? undefined}
							disabled={!ready || real}
							aria-pressed={chosen}
							aria-label={`${names[side]} vence`}
							onClick={() => onPick(chosen ? null : scoreFor(side, 0))}
						>
							{team && <TeamLogo key={team.image} team={team} />}
							<span
								title={names[side]}
								className={team ? "sim-name" : "sim-waiting"}
							>
								{names[side]}
							</span>
							<strong>{series.score?.[side] ?? ""}</strong>
						</button>
					);
				})}
			</div>
		</article>
	);
}

type Place = {
	title: string;
	detail: string;
	team: SimulatorTeam | undefined;
};

/** Until the final has a winner, both finalists stand in for champion and runner-up. */
export function placesWithFinalists(
	places: readonly Place[],
	final: BracketSeries | undefined,
	teams: ReadonlyMap<string, SimulatorTeam>,
	detail: string,
): readonly Place[] {
	if (!final || final.winner || !final.teams.every(Boolean)) return places;
	return [
		...final.teams.map((id) => ({
			title: "Na grande final",
			detail,
			team: teams.get(id ?? ""),
		})),
		...places.slice(2),
	];
}

export function Places({
	label,
	places,
	official = false,
}: {
	label: string;
	official?: boolean;
	places: readonly Place[];
}) {
	const filled = places.flatMap(({ team, ...place }) =>
		team ? [{ ...place, team }] : [],
	);
	if (!filled.length) return null;
	return (
		<section className={`places ${official ? "is-official" : ""}`}>
			<ol aria-label={label}>
				{filled.map(({ title, detail, team }) => (
					<li key={`${title}:${team.name}`}>
						<TeamLogo key={team.image} team={team} />
						<div>
							<span>{title}</span>
							<strong title={team.name}>{team.name}</strong>
							<small>{detail}</small>
						</div>
					</li>
				))}
			</ol>
		</section>
	);
}

export function PickLegend({ pick = "Seu palpite" }: { pick?: string }) {
	return (
		<p className="legend">
			<span className="is-pick">{pick}</span>
			<span className="is-official">Resultado oficial</span>
		</p>
	);
}
