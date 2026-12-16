import type { SeriesSlot } from "@esports-simulator/api/formats/bracket";
import type {
	Standing,
	Tiebreak,
} from "@esports-simulator/api/formats/standings";
import { resolveLec } from "@esports-simulator/api/lec/results";
import { lecPollInterval } from "@esports-simulator/api/lec/schedule";
import {
	emptyLecPicks,
	type LecPicks,
	lecOpponents,
	lecRegular,
	lecSchedule,
	lecTeams,
	lecWinter,
	parseLecPicks,
	setLecOpponent,
	setLecPick,
	simulateLec,
} from "@esports-simulator/api/lec/winter";
import type { Score } from "@esports-simulator/api/worlds/model";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	ArrowRight,
	ArrowUpRight,
	Dices,
	Lock,
	RotateCcw,
	Trophy,
	Undo2,
} from "lucide-react";
import { useState } from "react";
import { usePicksDraft } from "@/lib/use-picks-draft";
import { orpc } from "@/utils/orpc";
import {
	formatMatchDate,
	ResultsStatus,
	randomScore,
	SeriesCard,
	SeriesRounds,
	StorageNotice,
	TeamLogo,
	toastLostPicks,
	UnplacedNotice,
} from "./simulator-parts";
import { SiteHeader } from "./site-header";
import "./simulator.css";
import "./lec-simulator.css";

export type LecStage = "regular" | "playoffs";

const teams = new Map(lecTeams.map((team) => [team.id, team]));
const weeks = [...new Set(lecRegular.series.map(({ round }) => round))];
const podium = [
	{ title: "Campeão", detail: "Vence a grande final" },
	{ title: "Vice", detail: "Perde a grande final" },
	{ title: "3º lugar", detail: "Perde a final inferior" },
];
const lanes = [
	{
		id: "upper",
		name: "Chave superior",
		short: "Superior",
		rule: "1º a 4º da tabela. Quem perde cai para a inferior.",
		brackets: ["upper", "final"],
	},
	{
		id: "lower",
		name: "Chave inferior",
		short: "Inferior",
		rule: "5º e 6º entram aqui. Quem perde está fora.",
		brackets: ["lower"],
	},
] as const;
const labels: Record<string, string> = {
	m1: "Semifinal 1",
	m2: "Semifinal 2",
	m3: "Rodada 1 · A",
	m4: "Rodada 1 · B",
	m5: "Final superior",
	m6: "Semifinal inferior",
	m7: "Final inferior",
	m8: "Grande final",
};
const tiebreaks: Record<Exclude<Tiebreak, "wins">, string> = {
	gameRate: "% de jogos vencidos",
	headToHead: "confronto direto",
	headToHeadGames: "jogos no confronto direto",
	strengthOfVictory: "força das vitórias",
	strengthOfVictoryGames: "jogos dos times vencidos",
	previous: "posição no split anterior",
};

function slotLabel(slot: SeriesSlot | undefined) {
	if (!slot || slot.from === "entrant") return "A definir";
	if (slot.from === "seededLoser")
		return slot.seed === "lower"
			? "Pior colocado que perder a semi"
			: "Melhor colocado que perder a semi";
	const label = labels[slot.series] ?? "";
	return `${slot.from === "winner" ? "Vence" : "Perde"} a ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}
const picksCount = ({ regular, playoffs }: LecPicks) =>
	Object.keys(regular).length + Object.keys(playoffs).length;

export function LecSimulator({ stage }: { stage: LecStage }) {
	const draft = usePicksDraft("lec-winter-2027-picks-v1", parseLecPicks);
	const [chosenWeek, setWeek] = useState<string>();
	const [panel, setPanel] = useState<"matches" | "table">("matches");
	const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("upper");
	const results = useQuery({
		...orpc.lec.winter.queryOptions(),
		refetchInterval: 60_000,
		staleTime: 30_000,
	});
	const snapshot = results.data?.snapshot;
	const official = resolveLec(snapshot?.matches ?? []);
	const state = { real: official.real, picks: draft.picks };
	const season = simulateLec(state);
	const { picks, complete, standings } = season;

	const week =
		chosenWeek ??
		season.regular.find(({ origin }) => origin !== "real")?.round ??
		weeks[0];
	const nextWeek = weeks[weeks.indexOf(week ?? "") + 1];
	const current = stage === "regular" ? season.regular : season.playoffs;
	const decided = current.filter(({ winner }) => winner).length;
	const missing = season.regular.filter(({ winner }) => !winner).length;
	const stagePicks = stage === "regular" ? picks.regular : picks.playoffs;

	function change(next: LecPicks, replaced = 0) {
		const lost = picksCount(picks) - picksCount(next) - replaced;
		draft.change(next, picks);
		if (lost > 0) toastLostPicks(lost, () => draft.restore(picks));
	}
	const pick = (key: string, score: Score | null) =>
		change(setLecPick(state, key, score), score ? 0 : 1);
	function simulateRegular() {
		const { regular } = simulateLec(state, randomScore).picks;
		change({ ...picks, regular });
	}
	const simulateRest = () =>
		stage === "regular"
			? simulateRegular()
			: change(simulateLec(state, randomScore).picks);
	const reset = () =>
		draft.change(
			stage === "regular" ? emptyLecPicks : { ...picks, playoffs: {} },
			picks,
		);

	return (
		<div className="sim">
			<SiteHeader current="simulator" />
			<main className="sim-main">
				<header className="sim-heading">
					<div>
						<p>
							LEAGUE OF LEGENDS · {lecWinter.region} · {lecWinter.dates}
						</p>
						<h1>{lecWinter.name}</h1>
					</div>
					<nav className="sim-regions" aria-label="Etapa da LEC">
						<Link
							to="/simulacoes/lec"
							search={{}}
							activeOptions={{ exact: true }}
						>
							1. Fase de pontos
						</Link>
						<Link
							to="/simulacoes/lec"
							search={{ etapa: "playoffs" }}
							activeOptions={{ exact: true }}
						>
							2. Playoffs
						</Link>
					</nav>
				</header>

				{stage === "playoffs" && (
					<ol className="sim-places" aria-label="Pódio da LEC">
						{podium.map(({ title, detail }, index) => {
							const team = teams.get(season.placements[index] ?? "");
							return (
								<li key={title} className={team ? "is-filled" : undefined}>
									{team ? (
										<TeamLogo key={team.id} team={team} />
									) : (
										<Trophy size={22} strokeWidth={1.4} aria-hidden="true" />
									)}
									<div>
										<span>{title}</span>
										<strong>{team?.name ?? "A definir"}</strong>
										<small>{detail}</small>
									</div>
								</li>
							);
						})}
					</ol>
				)}

				<div className="sim-toolbar">
					<p>
						<strong>
							{decided}/{current.length}
						</strong>{" "}
						{stage === "regular" ? "jogos decididos." : "séries decididas."}{" "}
						{decided === current.length
							? stage === "regular"
								? "Sua tabela está completa."
								: "Sua chave está completa."
							: stage === "playoffs" && !complete
								? "Complete a fase de pontos primeiro."
								: "Toque em quem vence."}
					</p>
					<div>
						<button
							type="button"
							disabled={!draft.canUndo}
							onClick={draft.undo}
						>
							<Undo2 size={15} aria-hidden="true" /> Desfazer
						</button>
						<button
							type="button"
							disabled={!Object.keys(stagePicks).length}
							onClick={reset}
						>
							<RotateCcw size={15} aria-hidden="true" /> Reiniciar
						</button>
						{stage === "regular" && complete ? (
							<Link
								className="is-primary"
								to="/simulacoes/lec"
								search={{ etapa: "playoffs" }}
							>
								Ir para os playoffs <ArrowRight size={15} aria-hidden="true" />
							</Link>
						) : (
							<button
								type="button"
								className="is-primary"
								disabled={
									decided === current.length ||
									(stage === "playoffs" && !complete)
								}
								onClick={simulateRest}
							>
								<Dices size={15} aria-hidden="true" /> Simular restantes
							</button>
						)}
					</div>
				</div>

				{draft.storageError && <StorageNotice />}
				<UnplacedNotice count={official.unplaced} />

				{stage === "regular" ? (
					<div className="lec-regular" data-panel={panel}>
						<fieldset className="sim-lane-tabs" aria-label="Painel exibido">
							<button
								type="button"
								aria-pressed={panel === "matches"}
								onClick={() => setPanel("matches")}
							>
								Jogos
							</button>
							<button
								type="button"
								aria-pressed={panel === "table"}
								onClick={() => setPanel("table")}
							>
								Tabela
							</button>
						</fieldset>
						<section className="lec-games" aria-labelledby="lec-matches">
							<h2 id="lec-matches" className="lec-title">
								Jogos
							</h2>
							<fieldset className="lec-weeks" aria-label="Semana exibida">
								{weeks.map((name) => {
									const open = season.regular.filter(
										({ round, winner }) => round === name && !winner,
									).length;
									return (
										<button
											key={name}
											type="button"
											aria-pressed={week === name}
											onClick={() => setWeek(name)}
										>
											{name}
											<small>{open ? `faltam ${open}` : "completa"}</small>
										</button>
									);
								})}
							</fieldset>
							<div className="lec-matches">
								{season.regular
									.filter(({ round }) => round === week)
									.map((match) => {
										const scheduled = official.scheduled[match.key];
										return (
											<SeriesCard
												key={match.key}
												series={match}
												label={formatMatchDate(
													scheduled?.startTime ??
														lecSchedule.get(match.key) ??
														"",
												)}
												waiting={() => "A definir"}
												teams={teams}
												scheduled={scheduled}
												onPick={(score) => pick(match.key, score)}
											/>
										);
									})}
							</div>
							{nextWeek && (
								<button
									type="button"
									className="lec-next"
									onClick={() => setWeek(nextWeek)}
								>
									Próxima: {nextWeek}{" "}
									<ArrowRight size={15} aria-hidden="true" />
								</button>
							)}
						</section>
						<StandingsTable standings={standings} complete={complete} />
					</div>
				) : (
					<>
						{missing > 0 ? (
							<div className="sim-notice lec-locked" role="status">
								<p>
									{missing === 1
										? "Falta 1 jogo da fase de pontos."
										: `Faltam ${missing} jogos da fase de pontos.`}{" "}
									A chave abaixo mostra quem se enfrentaria com a tabela de
									agora.
								</p>
								<button type="button" onClick={simulateRegular}>
									<Dices size={15} aria-hidden="true" /> Simular jogos que
									faltam
								</button>
							</div>
						) : (
							<OpponentChoice
								seeds={season.bracket.entrants}
								opponent={season.opponent}
								official={official.real.opponent !== null}
								onChoose={(opponent) => change(setLecOpponent(state, opponent))}
							/>
						)}
						<fieldset className="sim-lane-tabs" aria-label="Chave exibida">
							{lanes.map(({ id, short }) => (
								<button
									key={id}
									type="button"
									aria-pressed={lane === id}
									onClick={() => setLane(id)}
								>
									{short}
								</button>
							))}
						</fieldset>
						{lanes.map(({ id, name, rule, brackets }) => (
							<section
								key={id}
								className={`sim-lane lec-lane ${lane === id ? "is-active" : ""}`}
								aria-labelledby={`lane-${id}`}
							>
								<header>
									<h2 id={`lane-${id}`}>{name}</h2>
									<p>{rule}</p>
								</header>
								<SeriesRounds
									series={season.playoffs.filter(({ bracket }) =>
										brackets.some((item) => item === bracket),
									)}
									renderCard={(match) => (
										<SeriesCard
											series={match}
											label={labels[match.key] ?? match.round}
											waiting={(side) =>
												slotLabel(
													season.format.series.find(
														({ key }) => key === match.key,
													)?.slots[side],
												)
											}
											teams={teams}
											scheduled={official.scheduled[match.key]}
											locked={!complete}
											onPick={(score) => pick(match.key, score)}
										/>
									)}
								/>
							</section>
						))}
					</>
				)}

				<footer className="sim-footer">
					<p role="status">
						<ResultsStatus
							loading={results.isPending}
							failed={
								results.isError || results.data?.storageAvailable === false
							}
							collectedAt={snapshot?.collectedAt}
							pollInterval={lecPollInterval}
						/>
					</p>
					<p>
						Projeto independente, sem vínculo com a Riot Games. Desempates e
						chave seguem o regulamento de 2026, o último publicado:{" "}
						{lecWinter.sources.map(({ name, url }) => (
							<a key={url} href={url} target="_blank" rel="noreferrer">
								{name}
								<ArrowUpRight size={12} aria-hidden="true" />
							</a>
						))}
					</p>
				</footer>
			</main>
		</div>
	);
}

function OpponentChoice({
	seeds,
	opponent,
	official,
	onChoose,
}: {
	seeds: readonly string[];
	opponent: (typeof lecOpponents)[number];
	official: boolean;
	onChoose: (opponent: (typeof lecOpponents)[number]) => void;
}) {
	return (
		<div className="lec-opponent">
			<p id="lec-opponent">
				<strong>{teams.get(seeds[0] ?? "")?.name}</strong> terminou em 1º e
				escolhe quem enfrenta:
			</p>
			<fieldset className="sim-regions" aria-labelledby="lec-opponent">
				{lecOpponents.map((seed) => (
					<button
						key={seed}
						type="button"
						disabled={official}
						aria-pressed={opponent === seed}
						onClick={() => onChoose(seed)}
					>
						{seed}º · {teams.get(seeds[seed - 1] ?? "")?.name}
					</button>
				))}
			</fieldset>
			{official && (
				<span className="sim-official">
					<Lock size={11} aria-hidden="true" /> Oficial
				</span>
			)}
		</div>
	);
}

function StandingsTable({
	standings,
	complete,
}: {
	standings: readonly Standing[];
	complete: boolean;
}) {
	const started = standings.some(({ wins }) => wins);
	return (
		<section className="lec-table" aria-labelledby="lec-standings">
			<h2 id="lec-standings" className="lec-title">
				Tabela
			</h2>
			<table>
				<thead>
					<tr>
						<th scope="col">#</th>
						<th scope="col">Time</th>
						<th scope="col">
							<abbr title="Vitórias e derrotas">V–D</abbr>
						</th>
						<th scope="col">Jogos</th>
						<th scope="col">Destino</th>
					</tr>
				</thead>
				<tbody>
					{standings.map((row) => {
						const team = teams.get(row.team);
						const zone =
							row.position <= 4 ? "upper" : row.position <= 6 ? "lower" : "out";
						const reason =
							row.separatedBy &&
							row.separatedBy !== "wins" &&
							(complete || row.separatedBy !== "previous")
								? tiebreaks[row.separatedBy]
								: null;
						return (
							<tr key={row.team} data-zone={zone}>
								<td>{row.position}</td>
								<th scope="row">
									<TeamLogo team={team} />
									<div>
										<span>{team?.name}</span>
										{reason && <small>Atrás por {reason}</small>}
									</div>
								</th>
								<td>
									{row.wins}–{row.losses}
								</td>
								<td>
									{row.gameWins}–{row.gameLosses}
								</td>
								<td>
									{zone === "upper"
										? "Superior"
										: zone === "lower"
											? "Inferior"
											: "Fora"}
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
			<p>
				{started
					? complete
						? "Classificação final da sua simulação."
						: "Parcial. Destino se a fase terminasse agora."
					: "Na ordem do último split até o primeiro jogo."}
			</p>
		</section>
	);
}
