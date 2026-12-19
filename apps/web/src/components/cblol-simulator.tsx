import {
	type CblolPath,
	type CblolPicks,
	cblolCup,
	cblolPaths,
	cblolRegular,
	cblolSchedule,
	cblolTeams,
	emptyCblolPicks,
	parseCblolPicks,
	setCblolPath,
	setCblolPick,
	simulateCblol,
} from "@esports-simulator/api/cblol/cup";
import { resolveCblol } from "@esports-simulator/api/cblol/results";
import { cblolPollInterval } from "@esports-simulator/api/cblol/schedule";
import {
	openSharedCblol,
	shareCblol,
	sharedCblolPicks,
	sharedCblolState,
} from "@esports-simulator/api/cblol/share";
import type { SeriesSlot } from "@esports-simulator/api/formats/bracket";
import type {
	Standing,
	Tiebreak,
} from "@esports-simulator/api/formats/standings";
import type { Score } from "@esports-simulator/api/worlds/model";
import { useQuery } from "@tanstack/react-query";
import { Link, linkOptions, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Dices, Lock, RotateCcw, Undo2 } from "lucide-react";
import { useState } from "react";
import { revealInRow } from "@/lib/reveal";
import { usePicksDraft } from "@/lib/use-picks-draft";
import { orpc } from "@/utils/orpc";
import {
	BrokenShare,
	SharedToolbar,
	ShareSimulation,
} from "./share-simulation";
import {
	formatMatchDate,
	PickLegend,
	Places,
	ResultsStatus,
	randomScore,
	SeriesCard,
	SeriesRounds,
	StorageNotice,
	TeamLogo,
	toastLostPicks,
	toastUsedShared,
	UnplacedNotice,
} from "./simulator-parts";
import { EventHeader } from "./site-shell";

export type CblolStage = "regular" | "playoffs";

const teams = new Map(cblolTeams.map((team) => [team.id, team]));
const weeks = [...new Set(cblolRegular.series.map(({ round }) => round))];
const podium = [
	{ title: "Campeão", detail: "Vence a grande final" },
	{ title: "Vice", detail: "Perde a grande final" },
	{ title: "3º lugar", detail: "Perde a final inferior" },
];
const lanes = [
	{
		id: "playIn",
		name: "Fase de entrada",
		short: "Entrada",
		rule: "5º a 8º da tabela disputam as duas últimas vagas.",
		brackets: ["playIn"],
	},
	{
		id: "upper",
		name: "Chave superior",
		short: "Superior",
		rule: "1º e 2º entram na semifinal; 3º, 4º e os dois da entrada, nas quartas.",
		brackets: ["upper", "final"],
	},
	{
		id: "lower",
		name: "Chave inferior",
		short: "Inferior",
		rule: "Quem perde na chave superior cai aqui. Perder de novo elimina.",
		brackets: ["lower"],
	},
] as const;
const labels: Record<string, string> = {
	e1: "5º contra 6º",
	e2: "7º contra 8º",
	e3: "Última vaga",
	q1: "Quartas 1",
	q2: "Quartas 2",
	s1: "Semifinal 1",
	s2: "Semifinal 2",
	l1: "Rodada 1",
	l2: "Rodada 2",
	uf: "Final superior",
	l3: "Semifinal inferior",
	lf: "Final inferior",
	gf: "Grande final",
};
const tiebreaks: Record<Exclude<Tiebreak, "wins">, string> = {
	gameRate: "% de jogos vencidos",
	headToHead: "confronto direto",
	headToHeadGames: "jogos no confronto direto",
	strengthOfVictory: "força das vitórias",
	strengthOfVictoryGames: "jogos dos times vencidos",
	previous: "posição na Copa 2026",
};

function slotLabel(slot: SeriesSlot | undefined) {
	if (!slot || slot.from === "entrant") return "A definir";
	if (slot.from === "seededLoser")
		return slot.seed === "lower"
			? "Pior colocado que perder a semi"
			: "Melhor colocado que perder a semi";
	return `${slot.from === "winner" ? "Vence" : "Perde"}: ${labels[slot.series] ?? ""}`;
}
const picksCount = ({ regular, knockout }: CblolPicks) =>
	Object.keys(regular).length + Object.keys(knockout).length;

export function CblolSimulator({
	stage,
	code,
}: {
	stage: CblolStage;
	code: string | undefined;
}) {
	const draft = usePicksDraft("cblol-cup-2027-picks-v1", parseCblolPicks);
	const navigate = useNavigate();
	const shared = code === undefined ? undefined : openSharedCblol(code);
	const [chosenWeek, setWeek] = useState<string>();
	const [panel, setPanel] = useState<"matches" | "table">("matches");
	const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("playIn");
	const results = useQuery({
		...orpc.cblol.cup.queryOptions(),
		refetchInterval: 60_000,
		staleTime: 30_000,
	});
	const snapshot = results.data?.snapshot;
	const official = resolveCblol(snapshot?.matches ?? []);
	const state = shared
		? sharedCblolState(shared, official.real)
		: { real: official.real, picks: draft.picks };
	const season = simulateCblol(state);
	const { picks, complete, standings } = season;
	const places = podium.map((place, index) => ({
		...place,
		team: teams.get(season.placements[index] ?? ""),
	}));

	const week =
		chosenWeek ??
		season.regular.find(({ origin }) => origin !== "real")?.round ??
		weeks[0];
	const nextWeek = weeks[weeks.indexOf(week ?? "") + 1];
	const current = stage === "regular" ? season.regular : season.knockout;
	const decided = current.filter(({ winner }) => winner).length;
	const missing = season.regular.filter(({ winner }) => !winner).length;
	const stagePicks = stage === "regular" ? picks.regular : picks.knockout;

	function change(next: CblolPicks, replaced = 0) {
		const lost = picksCount(picks) - picksCount(next) - replaced;
		draft.change(next, picks);
		if (lost > 0) toastLostPicks(lost, () => draft.restore(picks));
	}
	const pick = (key: string, score: Score | null) =>
		change(setCblolPick(state, key, score), score ? 0 : 1);
	function adoptShared(next: CblolPicks) {
		draft.change(next, draft.picks);
		toastUsedShared(() => draft.restore(draft.picks));
		navigate({
			to: "/simulacoes/cblol",
			search: stage === "playoffs" ? { etapa: stage } : {},
		});
	}
	function simulateRegular() {
		const { regular } = simulateCblol(state, randomScore).picks;
		change({ ...picks, regular });
	}
	const simulateRest = () =>
		stage === "regular"
			? simulateRegular()
			: change(simulateCblol(state, randomScore).picks);
	const reset = () =>
		draft.change(
			stage === "regular" ? emptyCblolPicks : { ...picks, knockout: {} },
			picks,
		);

	return (
		<>
			<EventHeader id="cblol" place={cblolCup.region}>
				<nav className="tabs" aria-label="Etapa da Copa CBLOL">
					<Link
						to="/simulacoes/cblol"
						search={{ palpite: code }}
						activeOptions={{ exact: true }}
					>
						1. Fase regular
					</Link>
					<Link
						to="/simulacoes/cblol"
						search={{ etapa: "playoffs", palpite: code }}
						activeOptions={{ exact: true }}
					>
						2. Entrada e playoffs
					</Link>
				</nav>
			</EventHeader>
			<main className="wrap">
				{shared === null ? (
					<BrokenShare id="cblol" />
				) : (
					<>
						{stage === "playoffs" && (
							<Places label="Pódio da Copa CBLOL" places={places} />
						)}

						{shared ? (
							<SharedToolbar
								id="cblol"
								ownPicks={picksCount(draft.picks)}
								onUse={() => adoptShared(sharedCblolPicks(shared))}
							/>
						) : (
							<div className="toolbar">
								<p>
									<strong>
										{decided}/{current.length}
									</strong>{" "}
									{stage === "regular"
										? "jogos decididos."
										: "séries decididas."}{" "}
									{decided === current.length
										? stage === "regular"
											? "Sua tabela está completa."
											: "Sua chave está completa."
										: stage === "playoffs" && !complete
											? "Complete a fase regular primeiro."
											: "Toque em quem vence."}
								</p>
								<div className="toolbar-actions">
									<PickLegend />
									<ShareSimulation
										id="cblol"
										link={linkOptions({
											to: "/simulacoes/cblol",
											search: {
												...(complete && { etapa: "playoffs" }),
												palpite: shareCblol(season),
											},
										})}
										places={places}
										disabled={!picksCount(picks)}
									/>
									<button
										type="button"
										className="btn"
										disabled={!draft.canUndo}
										onClick={draft.undo}
									>
										<Undo2 size={15} aria-hidden="true" /> Desfazer
									</button>
									<button
										type="button"
										className="btn"
										disabled={!Object.keys(stagePicks).length}
										onClick={reset}
									>
										<RotateCcw size={15} aria-hidden="true" /> Reiniciar
									</button>
									{stage === "regular" && complete ? (
										<Link
											className="btn btn-primary"
											to="/simulacoes/cblol"
											search={{ etapa: "playoffs" }}
										>
											Ir para os playoffs{" "}
											<ArrowRight size={15} aria-hidden="true" />
										</Link>
									) : (
										<button
											type="button"
											className="btn btn-primary"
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
						)}

						{draft.storageError && <StorageNotice />}
						<UnplacedNotice count={official.unplaced} />

						{stage === "regular" ? (
							<div className="lec-regular" data-panel={panel}>
								<fieldset
									className="tabs tabs-ruled sim-lane-tabs"
									aria-label="Painel exibido"
								>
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
								<section className="lec-games" aria-labelledby="cblol-matches">
									<h2 id="cblol-matches" className="section-title">
										Jogos
									</h2>
									<fieldset
										className="tabs tabs-ruled lec-weeks"
										aria-label="Semana exibida"
									>
										{weeks.map((name) => {
											const open = season.regular.filter(
												({ round, winner }) => round === name && !winner,
											).length;
											return (
												<button
													key={name}
													ref={week === name ? revealInRow : undefined}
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
												const scheduled = shared
													? undefined
													: official.scheduled[match.key];
												return (
													<SeriesCard
														key={match.key}
														series={match}
														label={formatMatchDate(
															scheduled?.startTime ??
																cblolSchedule.get(match.key) ??
																"",
														)}
														waiting={() => "A definir"}
														teams={teams}
														scheduled={scheduled}
														locked={Boolean(shared)}
														onPick={(score) => pick(match.key, score)}
													/>
												);
											})}
									</div>
									{nextWeek && (
										<button
											type="button"
											className="btn lec-next"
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
									<div className="notice" role="status">
										<p>
											{missing === 1
												? "Falta 1 jogo da fase regular."
												: `Faltam ${missing} jogos da fase regular.`}{" "}
											A chave abaixo mostra quem se enfrentaria com a tabela de
											agora.
										</p>
										{!shared && (
											<button
												type="button"
												className="btn"
												onClick={simulateRegular}
											>
												<Dices size={15} aria-hidden="true" /> Simular jogos que
												faltam
											</button>
										)}
									</div>
								) : (
									<PathChoice
										seeds={season.bracket.entrants}
										knockout={season.knockout}
										path={season.path}
										automatic={season.automatic}
										official={!shared && official.real.path !== null}
										locked={Boolean(shared)}
										onChoose={(path) => change(setCblolPath(state, path))}
									/>
								)}
								<fieldset
									className="tabs tabs-ruled sim-lane-tabs"
									aria-label="Chave exibida"
								>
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
										className={`sim-lane lec-lane cblol-lane ${lane === id ? "is-active" : ""}`}
										aria-labelledby={`lane-${id}`}
									>
										<header>
											<h2 id={`lane-${id}`}>{name}</h2>
											<p>{rule}</p>
										</header>
										<SeriesRounds
											series={season.knockout.filter(({ bracket }) =>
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
													scheduled={
														shared ? undefined : official.scheduled[match.key]
													}
													locked={!complete || Boolean(shared)}
													onPick={(score) => pick(match.key, score)}
												/>
											)}
										/>
									</section>
								))}
							</>
						)}
					</>
				)}
				<footer className="sources">
					<p role="status">
						<ResultsStatus
							loading={results.isPending}
							failed={
								results.isError || results.data?.storageAvailable === false
							}
							collectedAt={snapshot?.collectedAt}
							pollInterval={cblolPollInterval}
						/>
					</p>
					<p>
						O regulamento de 2027 ainda não foi publicado. Desempates e chave
						seguem o que aconteceu na Copa 2026. Formato e datas:{" "}
						{cblolCup.sources.map(({ name, url }) => (
							<a
								key={url}
								href={url}
								target="_blank"
								rel="noreferrer"
								className="link"
							>
								{name}
							</a>
						))}
					</p>
				</footer>
			</main>
		</>
	);
}

function PathChoice({
	seeds,
	knockout,
	path,
	automatic,
	official,
	locked,
	onChoose,
}: {
	seeds: readonly string[];
	knockout: readonly { key: string; winner: string | null }[];
	path: CblolPath;
	automatic: boolean;
	official: boolean;
	locked: boolean;
	onChoose: (path: CblolPath) => void;
}) {
	return (
		<div className="lec-opponent">
			<p id="cblol-path">
				<strong>{teams.get(seeds[0] ?? "")?.name}</strong> terminou em 1º e
				escolhe quem enfrenta na semifinal
				{automatic && !official ? ". Sem escolha, pega o pior colocado" : ""}:
			</p>
			<fieldset className="segmented" aria-labelledby="cblol-path">
				{cblolPaths.map((item) => {
					const winner = knockout.find(({ key }) => key === item)?.winner;
					return (
						<button
							key={item}
							type="button"
							disabled={official || locked}
							aria-pressed={path === item}
							onClick={() => onChoose(item)}
						>
							{winner ? teams.get(winner)?.name : `Vence: ${labels[item]}`}
						</button>
					);
				})}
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
		<section className="lec-table" aria-labelledby="cblol-standings">
			<h2 id="cblol-standings" className="section-title">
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
						const zone = row.position <= 4 ? "upper" : "lower";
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
									<div className="lec-team">
										<TeamLogo team={team} />
										<div>
											<span>{team?.name}</span>
											{reason && <small>Atrás por {reason}</small>}
										</div>
									</div>
								</th>
								<td>
									{row.wins}–{row.losses}
								</td>
								<td>
									{row.gameWins}–{row.gameLosses}
								</td>
								<td>
									{row.position <= 2
										? "Semifinal"
										: row.position <= 4
											? "Quartas"
											: "Entrada"}
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
			<p>
				{started
					? complete
						? "Classificação final da simulação."
						: "Parcial. Destino se a fase terminasse agora."
					: "Na ordem da Copa 2026 até o primeiro jogo."}
			</p>
		</section>
	);
}
