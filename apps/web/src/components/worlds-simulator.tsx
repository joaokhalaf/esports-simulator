import {
	getDrawTarget,
	redrawRound,
	type SimMatch,
	setPick,
	simulate,
	updateResults,
} from "@esports-simulator/api/worlds/engine";
import {
	type DrawKey,
	RULES_VERSION,
	type Scenario,
	type Score,
	type Snapshot,
	scenarioSchema,
	validateSnapshot,
} from "@esports-simulator/api/worlds/model";
import seed from "@esports-simulator/api/worlds/seed.json";
import { useQuery } from "@tanstack/react-query";
import {
	ArrowDownToLine,
	ChevronRight,
	Dices,
	LoaderCircle,
	MoreHorizontal,
	RotateCcw,
	Shuffle,
	Undo2,
} from "lucide-react";
import {
	useEffect,
	useEffectEvent,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";
import { ENV } from "@/env.public";
import { client, orpc } from "@/utils/orpc";
import { ChampionBanner } from "./champion-banner";
import { PickLegend, TeamLogo } from "./simulator-parts";
import { EventHeader } from "./site-shell";
import { TournamentBracket } from "./tournament-bracket";
import { TournamentRounds } from "./tournament-rounds";

const DRAFT_KEY = "worlds-2026-draft-v1";
const phases = [
	{ id: "playin", label: "Fase de entrada", detail: "4 equipes · MD5" },
	{ id: "swiss", label: "Fase suíça", detail: "16 equipes · MD1 / MD3" },
	{ id: "knockout", label: "Playoffs", detail: "8 equipes · MD5" },
] as const;
type Phase = (typeof phases)[number]["id"];
type Draft = { snapshot: Snapshot; scenario: Scenario };
function newScenario(mode: Scenario["mode"]): Scenario {
	return {
		name: "Meu cenário",
		mode,
		seed: Math.floor(Math.random() * 2147483646) + 1,
		picks: {},
		rulesVersion: RULES_VERSION,
	};
}
function readDraft(): Draft | null {
	try {
		const text = localStorage.getItem(DRAFT_KEY);
		if (!text) return null;
		const d = JSON.parse(text);
		return {
			snapshot: validateSnapshot(d.snapshot),
			scenario: scenarioSchema.parse(d.scenario),
		};
	} catch {
		return null;
	}
}
const date = (value: string) =>
	new Date(value).toLocaleString("pt-BR", {
		dateStyle: "short",
		timeStyle: "short",
	});

export function WorldsSimulator() {
	const latest = useQuery(orpc.worlds.latest.queryOptions());
	const [draft] = useState(readDraft);
	if (latest.isPending && !draft)
		return (
			<div className="worlds-loading">
				<LoaderCircle className="animate-spin" />
				Carregando o Worlds…
			</div>
		);
	return (
		<Editor
			initial={
				draft ?? {
					snapshot: latest.data?.snapshot ?? validateSnapshot(seed),
					scenario: newScenario("current"),
				}
			}
			latestSnapshot={latest.data?.snapshot}
		/>
	);
}

function Editor({
	initial,
	latestSnapshot,
}: {
	initial: Draft;
	latestSnapshot?: Snapshot;
}) {
	const [snapshot, setSnapshot] = useState(initial.snapshot);
	const [scenario, setScenario] = useState(initial.scenario);
	const currentSnapshot = useRef(snapshot);
	currentSnapshot.current = snapshot;
	const currentScenario = useRef(scenario);
	currentScenario.current = scenario;
	const resetToastId = useId();
	const redrawToast = useRef<string | null>(null);
	const redrawSequence = useRef(0);
	useEffect(
		() => () => {
			toast.dismiss(resetToastId);
			toast.dismiss(`${resetToastId}-draw-status`);
			if (redrawToast.current !== null) toast.dismiss(redrawToast.current);
		},
		[resetToastId],
	);
	const [phase, setPhase] = useState<Phase>("knockout");
	const [history, setHistory] = useState<Draft[]>([]);
	const [busy, setBusy] = useState(false);
	const [syncStatus, setSyncStatus] = useState("Conectando atualizações…");
	const [candidate, setCandidate] = useState<Snapshot | null>(null);
	const [localError, setLocalError] = useState(false);
	const simulation = useMemo(
		() => simulate(snapshot, scenario),
		[snapshot, scenario],
	);
	const drawTarget =
		phase === "playin"
			? null
			: getDrawTarget(simulation, phase === "swiss" ? "swiss" : "quarter");
	const teams = new Map(snapshot.teams.map((t) => [t.id, t]));
	const champion = teams.get(simulation.champion ?? "");
	const available = candidate ?? latestSnapshot ?? snapshot;
	const matches = simulation.matches.filter((m) =>
		phase === "knockout"
			? ["quarter", "semi", "final"].includes(m.phase)
			: m.phase === phase,
	);
	const standings = [...simulation.standings].sort(
		(a, b) =>
			b.wins - a.wins ||
			a.losses - b.losses ||
			(teams.get(a.teamId)?.code ?? "").localeCompare(
				teams.get(b.teamId)?.code ?? "",
			),
	);
	useEffect(() => {
		try {
			localStorage.setItem(DRAFT_KEY, JSON.stringify({ snapshot, scenario }));
			setLocalError(false);
		} catch {
			setLocalError(true);
		}
	}, [snapshot, scenario]);
	const receiveResults = useEffectEvent((value: unknown) => {
		let imported: Snapshot;
		try {
			imported = validateSnapshot(value);
		} catch {
			return;
		}
		const previous = {
			snapshot: currentSnapshot.current,
			scenario: currentScenario.current,
		};
		// Ignore duplicates and stale deliveries, including fallback data after storage failure.
		if (
			imported.id === previous.snapshot.id ||
			new Date(imported.importedAt).getTime() <
				new Date(previous.snapshot.importedAt).getTime()
		)
			return;
		setCandidate((current) =>
			!current ||
			new Date(imported.importedAt).getTime() >=
				new Date(current.importedAt).getTime()
				? imported
				: current,
		);
		if (previous.scenario.mode !== "current") return;
		const next = updateResults(imported, previous.scenario);
		currentSnapshot.current = imported;
		currentScenario.current = next;
		setHistory((items) => [...items, previous]);
		setSnapshot(imported);
		setScenario(next);
		toast.success("Resultados atualizados automaticamente.", {
			id: "worlds-auto-results",
			description: "Palpites compatíveis preservados.",
		});
	});
	useEffect(() => {
		if (latestSnapshot) receiveResults(latestSnapshot);
	}, [latestSnapshot]);
	useEffect(() => {
		if (typeof EventSource === "undefined") return;
		let source: EventSource | undefined;
		const connect = () => {
			source?.close();
			if (document.hidden) {
				setSyncStatus("Atualização pausada");
				return;
			}
			source = new EventSource(
				`${ENV.VITE_SERVER_URL.replace(/\/$/, "")}/api/stream`,
				{ withCredentials: true },
			);
			source.onopen = () => setSyncStatus("Atualização automática");
			source.onerror = () => setSyncStatus("Reconectando atualizações…");
			source.addEventListener("worlds", (event) => {
				try {
					receiveResults(JSON.parse((event as MessageEvent).data));
				} catch {
					/* Keep the current scenario on malformed data. */
				}
			});
		};
		connect();
		document.addEventListener("visibilitychange", connect);
		return () => {
			source?.close();
			document.removeEventListener("visibilitychange", connect);
		};
	}, []);
	function start(
		mode: Scenario["mode"],
		base = mode === "current" ? available : snapshot,
	) {
		if (
			Object.keys(scenario.picks).length &&
			!window.confirm(
				"Criar outra simulação? Seus palpites atuais serão substituídos neste navegador.",
			)
		)
			return;
		setHistory([]);
		setSnapshot(base);
		setScenario(newScenario(mode));
		setPhase(mode === "current" ? "swiss" : "playin");
		if (mode === "current") setCandidate(null);
	}
	function applyResults(imported: Snapshot) {
		const previous = {
			snapshot: currentSnapshot.current,
			scenario: currentScenario.current,
		};
		setHistory((items) => [...items, previous]);
		setSnapshot(imported);
		setScenario(updateResults(imported, previous.scenario));
		setCandidate(imported);
		toast.success("Resultados reais aplicados ao cenário.", {
			description:
				"Palpites compatíveis preservados. Você pode desfazer a atualização.",
		});
	}
	async function refresh() {
		setBusy(true);
		try {
			const imported = await client.worlds.live();
			applyResults(imported);
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "Falha ao importar dados.",
			);
		} finally {
			setBusy(false);
		}
	}
	function changePick(match: SimMatch, score: Score | null) {
		const current = currentScenario.current;
		const updated = setPick(snapshot, current, match.id, score);
		if (updated === current) return;
		setHistory((items) => [...items, { snapshot, scenario: current }]);
		setScenario(updated);
		if (!score) return;
		const progression = simulate(snapshot, updated);
		const round = progression.matches.filter(
			(item) => item.phase === match.phase && item.round === match.round,
		);
		if (!round.every((item) => item.score)) return;
		const next = progression.matches.find(
			(item) => !item.score && item.teams.every(Boolean),
		);
		if (next)
			setPhase(
				next.phase === "playin" || next.phase === "swiss"
					? next.phase
					: "knockout",
			);
	}
	function applyRedraw(key: DrawKey, label: string) {
		const current = currentScenario.current;
		const updated = redrawRound(
			currentSnapshot.current,
			current,
			key,
			Math.floor(Math.random() * 2147483646) + 1,
		);
		if (updated === current) {
			toast.info(
				"Não foi encontrado outro sorteio válido para esta rodada. Tente novamente.",
				{ id: `${resetToastId}-draw-status` },
			);
			return;
		}
		setHistory((items) => [
			...items,
			{ snapshot: currentSnapshot.current, scenario: current },
		]);
		setScenario(updated);
		setPhase(key === "quarter" ? "knockout" : "swiss");
		toast.success(`Novo sorteio: ${label}.`, {
			id: `${resetToastId}-draw-status`,
			description: "Rodadas anteriores preservadas.",
		});
	}
	function redraw() {
		if (!drawTarget) return;
		if (redrawToast.current !== null) toast.dismiss(redrawToast.current);
		if (!drawTarget.matches.some((match) => match.score)) {
			applyRedraw(drawTarget.key, drawTarget.label);
			return;
		}
		const toastId = `${resetToastId}-draw-${++redrawSequence.current}`;
		redrawToast.current = toastId;
		toast(`Refazer sorteio: ${drawTarget.label}?`, {
			id: toastId,
			description:
				"Os palpites desta rodada e das próximas serão apagados. As rodadas anteriores serão mantidas.",
			duration: Number.POSITIVE_INFINITY,
			className: "reset-confirmation",
			action: {
				label: "Sortear",
				onClick: () => applyRedraw(drawTarget.key, drawTarget.label),
			},
			cancel: {
				label: "Cancelar",
				onClick: () => {
					toast.dismiss(toastId);
				},
			},
		});
	}
	const playoffMatches: SimMatch[] = snapshot.matches
		.filter((match) => ["quarter", "semi", "final"].includes(match.phase))
		.map(
			(match) =>
				simulation.matches.find((item) => item.id === match.id) ?? {
					...match,
					teams: [null, null],
					score: null,
					origin: null,
					round:
						match.phase === "quarter"
							? "Quartas de final"
							: match.phase === "semi"
								? "Semifinais"
								: "Final",
					draw: "simulated",
				},
		);
	const visibleMatches = phase === "knockout" ? playoffMatches : matches;
	const totalPhaseMatches =
		phase === "knockout"
			? playoffMatches.length
			: snapshot.matches.filter(
					(match) => match.phase === (phase === "swiss" ? "swiss" : "playin"),
				).length;
	const phaseCompleted = visibleMatches.filter((match) => match.score).length;
	function clearPicks() {
		if (!Object.keys(scenario.picks).length) return;
		toast("Reiniciar simulação?", {
			id: resetToastId,
			description:
				"Seus palpites serão apagados. Os resultados reais serão mantidos.",
			duration: Number.POSITIVE_INFINITY,
			className: "reset-confirmation",
			action: {
				label: "Reiniciar",
				onClick: () => {
					const current = currentScenario.current;
					if (!Object.keys(current.picks).length) return;
					setHistory((items) => [
						...items,
						{ snapshot: currentSnapshot.current, scenario: current },
					]);
					setScenario({ ...current, picks: {} });
					toast.success("Simulação reiniciada.");
				},
			},
			cancel: {
				label: "Cancelar",
				onClick: () => {
					toast.dismiss(resetToastId);
				},
			},
		});
	}
	function undo() {
		const previous = history.at(-1);
		if (!previous) return;
		setSnapshot(previous.snapshot);
		setScenario(previous.scenario);
		setHistory((items) => items.slice(0, -1));
	}
	function simulateRest(beforePlayoffs = false) {
		const current = currentScenario.current;
		const base = currentSnapshot.current;
		let updated = current;
		let random = (current.seed + Object.keys(current.picks).length) >>> 0;
		for (let step = 0; step < 46; step++) {
			const result = simulate(base, updated);
			const match = result.matches.find(
				(item) => !item.score && item.teams.every(Boolean),
			);
			if (
				!match ||
				(beforePlayoffs && ["quarter", "semi", "final"].includes(match.phase))
			)
				break;
			random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
			const target = Math.ceil(match.bestOf / 2);
			const losing = random % target;
			updated = setPick(
				base,
				updated,
				match.id,
				random % 2 ? [target, losing] : [losing, target],
			);
		}
		if (updated === current) return;
		currentScenario.current = updated;
		setHistory((items) => [...items, { snapshot: base, scenario: current }]);
		setScenario(updated);
	}
	return (
		<>
			<EventHeader id="worlds" place="Estados Unidos">
				<nav className="tabs" aria-label="Fases do campeonato">
					{phases.map((item) => (
						<button
							type="button"
							key={item.id}
							onClick={() => setPhase(item.id)}
							aria-current={phase === item.id ? "page" : undefined}
						>
							{item.label}
						</button>
					))}
				</nav>
			</EventHeader>
			<main className="wrap worlds">
				<section
					className="toolbar simulation-controls"
					aria-label="Controles da simulação"
				>
					<div className="toolbar-actions">
						<div className="segmented mode-actions">
							<button
								type="button"
								aria-pressed={scenario.mode === "beginning"}
								onClick={() => start("beginning")}
							>
								Do início
							</button>
							<button
								type="button"
								aria-pressed={scenario.mode === "current"}
								onClick={() => start("current")}
							>
								Situação atual
							</button>
						</div>
						<PickLegend />
					</div>
					<div className="toolbar-actions simulation-actions">
						<p className="scenario-count">
							<strong>
								{phaseCompleted}/{totalPhaseMatches}
							</strong>{" "}
							séries
						</p>
						<button
							type="button"
							className="btn"
							onClick={clearPicks}
							disabled={!Object.keys(scenario.picks).length}
						>
							<RotateCcw size={15} aria-hidden="true" />
							Reiniciar
						</button>
						<button
							type="button"
							className="btn draw-button"
							onClick={redraw}
							disabled={!drawTarget}
							title={
								drawTarget
									? `Gerar outros confrontos para ${drawTarget.label}`
									: "O sorteio fica disponível quando os participantes de uma rodada sem resultados reais estão definidos."
							}
						>
							<Shuffle size={15} aria-hidden="true" />
							Refazer sorteio{drawTarget && `: ${drawTarget.label}`}
						</button>
						<button
							type="button"
							className="btn btn-primary"
							disabled={!!champion}
							onClick={() => simulateRest()}
						>
							<Dices size={15} aria-hidden="true" />
							Simular restantes
						</button>
						<details className="scenario-options">
							<summary className="btn" aria-label="Opções do cenário">
								<MoreHorizontal size={18} />
							</summary>
							<div>
								<button
									type="button"
									aria-label="Desfazer última alteração"
									disabled={!history.length}
									onClick={undo}
								>
									<Undo2 size={15} /> Desfazer
								</button>
								<button type="button" disabled={busy} onClick={refresh}>
									<ArrowDownToLine size={15} />
									Atualizar resultados reais
								</button>
							</div>
						</details>
					</div>
				</section>
				{localError && (
					<p role="alert" className="notice">
						Não foi possível salvar o rascunho neste navegador. Mantenha esta
						página aberta para preservar seus palpites.
					</p>
				)}
				{available.id !== snapshot.id && (
					<div className="notice">
						<p>Há resultados oficiais novos.</p>
						<button
							type="button"
							className="btn"
							onClick={() => applyResults(available)}
						>
							Aplicar resultados reais <ChevronRight size={14} />
						</button>
					</div>
				)}
				{phase === "knockout" ? (
					<>
						<h2 className="sr-only">Playoffs</h2>
						{champion && <ChampionBanner key={champion.id} team={champion} />}
						{playoffMatches.some((match) => match.teams.some(Boolean)) ? (
							<TournamentBracket
								matches={playoffMatches}
								teams={teams}
								onPick={changePick}
								champion={champion}
							/>
						) : (
							<div className="notice">
								<p>Os oito times saem dos resultados das fases anteriores.</p>
								<button
									type="button"
									className="btn"
									onClick={() => simulateRest(true)}
								>
									Simular fases anteriores <ChevronRight size={14} />
								</button>
							</div>
						)}
					</>
				) : (
					<>
						<h2 className="sr-only">
							{phase === "playin" ? "Fase de entrada" : "Fase Suíça"}
						</h2>
						<div>
							<div>
								{matches.length ? (
									<TournamentRounds
										key={phase}
										kind={phase === "swiss" ? "swiss" : "playin"}
										matches={matches}
										templates={snapshot.matches.filter(
											(match) =>
												match.phase ===
												(phase === "swiss" ? "swiss" : "playin"),
										)}
										teams={teams}
										onPick={changePick}
									/>
								) : (
									<div className="empty-stage">
										<h3>Complete a fase de entrada</h3>
										<p>
											As equipes do suíço aparecem quando as seis séries
											estiverem decididas.
										</p>
										<button
											type="button"
											className="btn"
											onClick={() => setPhase("playin")}
										>
											Ir para a fase de entrada
										</button>
									</div>
								)}
							</div>
							{phase === "swiss" && matches.length > 0 && (
								<details className="standings-card" open>
									<summary>
										<h3>Classificação do suíço</h3>
									</summary>
									<table className="stat-table">
										<thead>
											<tr>
												<th scope="col">Equipe</th>
												<th scope="col">V</th>
												<th scope="col">D</th>
												<th scope="col">Situação</th>
											</tr>
										</thead>
										<tbody>
											{standings.map((standing) => {
												const team = teams.get(standing.teamId);
												return (
													<tr
														key={standing.teamId}
														className={
															standing.wins === 3
																? "qualified"
																: standing.losses === 3
																	? "eliminated"
																	: ""
														}
													>
														<th scope="row">
															<div>
																<TeamLogo key={team?.image} team={team} />
																{team?.name}
															</div>
														</th>
														<td>{standing.wins}</td>
														<td>{standing.losses}</td>
														<td>
															{standing.wins === 3
																? "Classificada"
																: standing.losses === 3
																	? "Eliminada"
																	: "Em disputa"}
														</td>
													</tr>
												);
											})}
										</tbody>
									</table>
									<p>
										Atualizada a cada resultado confirmado. Equipes com o mesmo
										retrospecto estão empatadas.
									</p>
								</details>
							)}
						</div>
						{phase === "playin" && (
							<section className="participants">
								<h3 className="section-title">Participantes</h3>
								<div>
									{snapshot.teams.map((team) => (
										<span key={team.id}>
											<TeamLogo team={team} />
											{team.name}
										</span>
									))}
								</div>
							</section>
						)}
					</>
				)}
				{simulation.blocked && (
					<p role="alert" className="notice">
						{simulation.blocked}
					</p>
				)}

				<footer className="sources">
					<p>
						Riot Games Open Access (GRID). Dados importados em{" "}
						{date(snapshot.importedAt)}.{" "}
						{scenario.mode === "beginning"
							? "Cenário livre, sem atualização automática."
							: `${syncStatus}.`}
					</p>
					<a
						href="https://lolesports.com/en-GB/news/worlds-2026-primer"
						target="_blank"
						rel="noreferrer"
						className="link"
					>
						Formato oficial
					</a>
				</footer>
			</main>
		</>
	);
}
