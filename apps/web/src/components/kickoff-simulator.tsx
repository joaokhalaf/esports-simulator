import {
	type BracketResults,
	type BracketSeries,
	parseBracketPicks,
	type SeriesSlot,
	setBracketPick,
	simulateBracket,
} from "@esports-simulator/api/formats/bracket";
import {
	type Kickoff,
	type KickoffRegion,
	type KickoffTeam,
	kickoffFormat,
} from "@esports-simulator/api/vct/kickoff";
import {
	type KickoffMatch,
	resolveKickoff,
} from "@esports-simulator/api/vct/kickoff-results";
import { kickoffPollInterval } from "@esports-simulator/api/vct/kickoff-schedule";
import type { Score } from "@esports-simulator/api/worlds/model";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	ArrowUpRight,
	Dices,
	Lock,
	RotateCcw,
	Shield,
	Trophy,
	Undo2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { orpc } from "@/utils/orpc";
import { SiteHeader } from "./site-header";
import "./kickoff-simulator.css";

const lanes = [
	{
		id: "upper",
		name: "Chave superior",
		short: "Superior",
		code: "S",
		final: "Final superior",
		rule: "Quem perde cai para a chave do meio.",
		brackets: ["upper", "final"],
	},
	{
		id: "middle",
		name: "Chave do meio",
		short: "Meio",
		code: "M",
		final: "Final do meio",
		rule: "Uma derrota. Quem perde cai para a inferior.",
		brackets: ["middle"],
	},
	{
		id: "lower",
		name: "Chave inferior",
		short: "Inferior",
		code: "I",
		final: "Final inferior",
		rule: "Duas derrotas. Quem perde está fora.",
		brackets: ["lower"],
	},
] as const;
const prizes = [
	{ title: "Campeão", detail: "Vai direto aos playoffs do Masters Seul" },
	{ title: "Vice", detail: "Vaga no Masters Seul" },
	{ title: "3ª vaga", detail: "Vencedor da chave inferior" },
];
const slots = new Map(
	kickoffFormat.series.map(({ key, slots }) => [key, slots]),
);

function seriesLabel(key: string) {
	if (key === "gf") return "Grande final";
	const lane = lanes.find(({ id }) => id[0] === key[0]);
	if (!lane) return key;
	return key.endsWith("f")
		? lane.final
		: `${lane.code}${key.slice(1).replace("-", "·")}`;
}
function slotLabel(slot: SeriesSlot | undefined) {
	if (!slot || slot.from === "entrant") return "A definir";
	const label = seriesLabel(slot.series);
	const from = label.startsWith("Final") ? `a ${label.toLowerCase()}` : label;
	return `${slot.from === "winner" ? "Vence" : "Perde"} ${from}`;
}
const matchDate = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
});

const draftKey = (region: KickoffRegion) =>
	`vct-kickoff-2027-${region}-picks-v1`;
function readPicks(region: KickoffRegion) {
	try {
		return parseBracketPicks(
			JSON.parse(localStorage.getItem(draftKey(region)) ?? "{}"),
		);
	} catch {
		return {};
	}
}

type Draft = { picks: BracketResults; past: readonly BracketResults[] };

export function KickoffSimulator({
	region,
	info,
}: {
	region: KickoffRegion;
	info: Kickoff;
}) {
	const [draft, setDraft] = useState<Draft>(() => ({
		picks: readPicks(region),
		past: [],
	}));
	const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("upper");
	const [storageError, setStorageError] = useState(false);
	const results = useQuery({
		...orpc.vct.kickoff.queryOptions(),
		refetchInterval: 60_000,
		staleTime: 30_000,
	});
	const snapshot = results.data?.snapshot;
	const official = resolveKickoff(region, snapshot?.matches ?? []);
	const state = {
		entrants: official.entrants,
		real: official.real,
		picks: draft.picks,
	};
	const { series, picks, placements } = simulateBracket(kickoffFormat, state);
	const teams = new Map(official.teams.map((team) => [team.id, team]));
	const decided = series.filter(({ winner }) => winner).length;

	function commit(next: Draft) {
		setDraft(next);
		try {
			localStorage.setItem(draftKey(region), JSON.stringify(next.picks));
			setStorageError(false);
		} catch {
			setStorageError(true);
		}
	}
	const change = (next: BracketResults) =>
		commit({ picks: next, past: [...draft.past, picks] });
	function undo() {
		const previous = draft.past.at(-1);
		if (previous) commit({ picks: previous, past: draft.past.slice(0, -1) });
	}
	function pick(key: string, score: Score | null) {
		const next = setBracketPick(kickoffFormat, state, key, score);
		const lost = Object.keys(picks).filter(
			(other) => other !== key && !next[other],
		).length;
		change(next);
		if (lost)
			toast(
				lost === 1
					? "1 palpite que dependia desta série saiu."
					: `${lost} palpites que dependiam desta série saíram.`,
				{
					id: "kickoff-discarded",
					action: {
						label: "Desfazer",
						onClick: () => commit({ picks, past: draft.past }),
					},
				},
			);
	}
	function simulateRest() {
		change(
			simulateBracket(kickoffFormat, { ...state, picks }, ({ bestOf }) => {
				const target = Math.ceil(bestOf / 2);
				const other = Math.floor(Math.random() * target);
				return Math.random() < 0.5 ? [target, other] : [other, target];
			}).picks,
		);
	}

	return (
		<div className="kickoff">
			<SiteHeader current="simulator" />
			<main className="kickoff-main">
				<header className="kickoff-heading">
					<div>
						<p>
							VALORANT · {info.city} · {info.dates}
						</p>
						<h1>{info.name}</h1>
					</div>
					<nav className="kickoff-regions" aria-label="Região do Kickoff">
						<Link
							to="/simulacoes/kickoff"
							search={{}}
							aria-current={region === "americas" ? "page" : undefined}
						>
							Americas
						</Link>
						<Link
							to="/simulacoes/kickoff"
							search={{ region: "emea" }}
							aria-current={region === "emea" ? "page" : undefined}
						>
							EMEA
						</Link>
					</nav>
				</header>

				<ol className="kickoff-places" aria-label="Vagas no Masters Seul">
					{prizes.map(({ title, detail }, index) => {
						const team = teams.get(placements[index] ?? "");
						return (
							<li key={title} className={team ? "is-filled" : undefined}>
								{team ? (
									<TeamLogo team={team} />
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

				<div className="kickoff-toolbar">
					<p>
						<strong>
							{decided}/{series.length}
						</strong>{" "}
						séries decididas.{" "}
						{decided === series.length
							? "Sua chave está completa."
							: "Toque em quem vence."}
					</p>
					<div>
						<button type="button" disabled={!draft.past.length} onClick={undo}>
							<Undo2 size={15} aria-hidden="true" /> Desfazer
						</button>
						<button
							type="button"
							disabled={!Object.keys(picks).length}
							onClick={() => change({})}
						>
							<RotateCcw size={15} aria-hidden="true" /> Reiniciar
						</button>
						<button
							type="button"
							className="is-primary"
							disabled={decided === series.length}
							onClick={simulateRest}
						>
							<Dices size={15} aria-hidden="true" /> Simular restantes
						</button>
					</div>
				</div>

				{storageError && (
					<p role="alert" className="kickoff-notice">
						Não foi possível salvar neste navegador. Seus palpites continuam
						valendo até você fechar a página.
					</p>
				)}
				{official.unplaced > 0 && (
					<p role="status" className="kickoff-notice">
						{official.unplaced === 1
							? "1 resultado oficial ainda não aparece na chave."
							: `${official.unplaced} resultados oficiais ainda não aparecem na chave.`}{" "}
						Estamos conferindo os confrontos.
					</p>
				)}

				<fieldset className="kickoff-lane-tabs" aria-label="Chave exibida">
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

				{lanes.map(({ id, name, rule, brackets }) => {
					const inLane = series.filter(({ bracket }) =>
						brackets.some((item) => item === bracket),
					);
					const rounds = [...new Set(inLane.map(({ round }) => round))];
					return (
						<section
							key={id}
							className={`kickoff-lane ${lane === id ? "is-active" : ""}`}
							aria-labelledby={`lane-${id}`}
						>
							<header>
								<h2 id={`lane-${id}`}>{name}</h2>
								<p>{rule}</p>
							</header>
							<div className="kickoff-scroll">
								<div className="kickoff-rounds">
									{rounds.map((round, index) => {
										const matches = inLane.filter(
											(match) => match.round === round,
										);
										const following = inLane.filter(
											(match) => match.round === rounds[index + 1],
										).length;
										return (
											<section
												key={round}
												className="kickoff-round"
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
														<div className="kickoff-cell" key={match.key}>
															<SeriesCard
																series={match}
																teams={teams}
																scheduled={official.scheduled[match.key]}
																onPick={(score) => pick(match.key, score)}
															/>
														</div>
													))}
												</div>
											</section>
										);
									})}
								</div>
							</div>
						</section>
					);
				})}

				<footer className="kickoff-footer">
					<p role="status">
						<ResultsStatus
							loading={results.isPending}
							failed={
								results.isError || results.data?.storageAvailable === false
							}
							collectedAt={snapshot?.collectedAt}
						/>
					</p>
					<p>
						Projeto independente, sem vínculo com a Riot Games. Formato e
						sorteio:{" "}
						{info.sources.map((source) => (
							<a key={source} href={source} target="_blank" rel="noreferrer">
								{new URL(source).hostname.replace("www.", "")}
								<ArrowUpRight size={12} aria-hidden="true" />
							</a>
						))}
					</p>
				</footer>
			</main>
		</div>
	);
}

function ResultsStatus({
	loading,
	failed,
	collectedAt,
}: {
	loading: boolean;
	failed: boolean;
	collectedAt: string | undefined;
}) {
	if (loading) return "Buscando resultados oficiais…";
	if (!collectedAt)
		return failed
			? "Resultados oficiais fora do ar. Sua simulação continua funcionando."
			: "Os resultados oficiais aparecem aqui quando o torneio começar.";
	const now = new Date();
	const late =
		now.getTime() - Date.parse(collectedAt) > 3 * kickoffPollInterval(now);
	return `Resultados do LoL Esports conferidos em ${matchDate.format(new Date(collectedAt))}.${
		failed || late
			? " A atualização está atrasada; este é o último dado válido."
			: ""
	}`;
}

function TeamLogo({ team }: { team: KickoffTeam | undefined }) {
	const [failed, setFailed] = useState(false);
	return (
		<span className="kickoff-logo" aria-hidden="true">
			{team?.image && !failed ? (
				<img src={team.image} alt="" onError={() => setFailed(true)} />
			) : (
				<Shield size={18} strokeWidth={1.4} />
			)}
		</span>
	);
}

function SeriesCard({
	series,
	teams,
	scheduled,
	onPick,
}: {
	series: BracketSeries;
	teams: ReadonlyMap<string, KickoffTeam>;
	scheduled: KickoffMatch | undefined;
	onPick: (score: Score | null) => void;
}) {
	const target = Math.ceil(series.bestOf / 2);
	const real = series.origin === "real";
	const ready = series.teams.every(Boolean);
	const label = seriesLabel(series.key);
	const names = series.teams.map(
		(id, index) =>
			teams.get(id ?? "")?.name ?? slotLabel(slots.get(series.key)?.[index]),
	);
	const won = series.score ? Number(series.score[1] > series.score[0]) : null;
	const scoreFor = (side: number, lost: number): Score =>
		side === 0 ? [target, lost] : [lost, target];
	return (
		<article
			className={`kickoff-card ${real ? "is-real" : ""}`}
			aria-label={`${label}: ${names.join(" contra ")}`}
		>
			{series.teams.map((id, side) => {
				const team = teams.get(id ?? "");
				const chosen = won === side;
				return (
					<button
						key={side === 0 ? "first" : "second"}
						type="button"
						className="kickoff-team"
						disabled={!ready || real}
						aria-pressed={chosen}
						aria-label={`${names[side]} vence`}
						onClick={() => onPick(chosen ? null : scoreFor(side, 0))}
					>
						{team && <TeamLogo key={team.image} team={team} />}
						<span
							title={names[side]}
							className={team ? "kickoff-name" : "kickoff-waiting"}
						>
							{names[side]}
						</span>
						<strong>{series.score?.[side] ?? ""}</strong>
					</button>
				);
			})}
			<footer>
				<span>
					{scheduled?.state === "inProgress"
						? `Ao vivo · ${scheduled.score.join("–")}`
						: scheduled && !series.score
							? matchDate.format(new Date(scheduled.startTime))
							: label}
				</span>
				{real ? (
					<span className="kickoff-official">
						<Lock size={11} aria-hidden="true" /> Oficial
					</span>
				) : won === null ? null : (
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
			</footer>
		</article>
	);
}
