import {
	parseBracketPicks,
	type SeriesSlot,
	setBracketPick,
	simulateBracket,
} from "@esports-simulator/api/formats/bracket";
import {
	type Kickoff,
	type KickoffRegion,
	kickoffFormat,
} from "@esports-simulator/api/vct/kickoff";
import { resolveKickoff } from "@esports-simulator/api/vct/kickoff-results";
import { kickoffPollInterval } from "@esports-simulator/api/vct/kickoff-schedule";
import type { Score } from "@esports-simulator/api/worlds/model";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Dices, RotateCcw, Trophy, Undo2 } from "lucide-react";
import { useState } from "react";
import { usePicksDraft } from "@/lib/use-picks-draft";
import { orpc } from "@/utils/orpc";
import {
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
	if (!slot || slot.from === "entrant" || slot.from === "seededLoser")
		return "A definir";
	const label = seriesLabel(slot.series);
	const from = label.startsWith("Final") ? `a ${label.toLowerCase()}` : label;
	return `${slot.from === "winner" ? "Vence" : "Perde"} ${from}`;
}
export function KickoffSimulator({
	region,
	info,
}: {
	region: KickoffRegion;
	info: Kickoff;
}) {
	const draft = usePicksDraft(
		`vct-kickoff-2027-${region}-picks-v1`,
		parseBracketPicks,
	);
	const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("upper");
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

	function pick(key: string, score: Score | null) {
		const next = setBracketPick(kickoffFormat, state, key, score);
		const lost = Object.keys(picks).filter(
			(other) => other !== key && !next[other],
		).length;
		draft.change(next, picks);
		if (lost) toastLostPicks(lost, () => draft.restore(picks));
	}
	function simulateRest() {
		draft.change(
			simulateBracket(kickoffFormat, { ...state, picks }, randomScore).picks,
			picks,
		);
	}

	return (
		<div className="sim">
			<SiteHeader current="simulator" />
			<main className="sim-main">
				<header className="sim-heading">
					<div>
						<p>
							VALORANT · {info.city} · {info.dates}
						</p>
						<h1>{info.name}</h1>
					</div>
					<nav className="sim-regions" aria-label="Região do Kickoff">
						<Link
							to="/simulacoes/kickoff"
							search={{}}
							activeOptions={{ exact: true }}
						>
							Americas
						</Link>
						<Link
							to="/simulacoes/kickoff"
							search={{ region: "emea" }}
							activeOptions={{ exact: true }}
						>
							EMEA
						</Link>
					</nav>
				</header>

				<ol className="sim-places" aria-label="Vagas no Masters Seul">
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

				<div className="sim-toolbar">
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
						<button
							type="button"
							disabled={!draft.canUndo}
							onClick={draft.undo}
						>
							<Undo2 size={15} aria-hidden="true" /> Desfazer
						</button>
						<button
							type="button"
							disabled={!Object.keys(picks).length}
							onClick={() => draft.change({}, picks)}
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

				{draft.storageError && <StorageNotice />}
				<UnplacedNotice count={official.unplaced} />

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

				{lanes.map(({ id, name, rule, brackets }) => {
					const inLane = series.filter(({ bracket }) =>
						brackets.some((item) => item === bracket),
					);
					return (
						<section
							key={id}
							className={`sim-lane ${lane === id ? "is-active" : ""}`}
							aria-labelledby={`lane-${id}`}
						>
							<header>
								<h2 id={`lane-${id}`}>{name}</h2>
								<p>{rule}</p>
							</header>
							<SeriesRounds
								series={inLane}
								renderCard={(match) => (
									<SeriesCard
										series={match}
										label={seriesLabel(match.key)}
										waiting={(side) => slotLabel(slots.get(match.key)?.[side])}
										teams={teams}
										scheduled={official.scheduled[match.key]}
										onPick={(score) => pick(match.key, score)}
									/>
								)}
							/>
						</section>
					);
				})}

				<footer className="sim-footer">
					<p role="status">
						<ResultsStatus
							loading={results.isPending}
							failed={
								results.isError || results.data?.storageAvailable === false
							}
							collectedAt={snapshot?.collectedAt}
							pollInterval={kickoffPollInterval}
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
