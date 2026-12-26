import {
	type BracketResults,
	type BracketSeries,
	parseBracketPicks,
	type SeriesSlot,
	setBracketPick,
	simulateBracket,
} from "@esports-simulator/api/formats/bracket";
import { confirmShared } from "@esports-simulator/api/formats/share";
import {
	type Kickoff,
	type KickoffRegion,
	kickoffFormat,
} from "@esports-simulator/api/vct/kickoff";
import { resolveKickoff } from "@esports-simulator/api/vct/kickoff-results";
import { kickoffPollInterval } from "@esports-simulator/api/vct/kickoff-schedule";
import {
	openSharedKickoff,
	shareKickoff,
} from "@esports-simulator/api/vct/kickoff-share";
import type { Score } from "@esports-simulator/api/worlds/model";
import { useQuery } from "@tanstack/react-query";
import { linkOptions, useNavigate } from "@tanstack/react-router";
import { Dices, RotateCcw, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePicksDraft } from "@/lib/use-picks-draft";
import { orpc } from "@/utils/orpc";
import { KickoffTabs } from "./kickoff-tabs";
import { OffSeasonCallout } from "./off-season";
import {
	BrokenShare,
	SharedToolbar,
	ShareSimulation,
} from "./share-simulation";
import {
	PickLegend,
	Places,
	placesWithFinalists,
	ResultsStatus,
	randomScore,
	SeriesCard,
	SeriesRounds,
	StorageNotice,
	toastLostPicks,
	toastUsedShared,
	UnplacedNotice,
} from "./simulator-parts";
import { EventHeader } from "./site-shell";
import {
	revealSeries,
	TeamPathArea,
	TeamPicker,
	teamCampaign,
} from "./team-path";

const lanes = [
	{
		id: "upper",
		name: "Chave superior",
		short: "Superior",
		code: "S",
		final: "Final superior",
		brackets: ["upper", "final"],
	},
	{
		id: "middle",
		name: "Chave do meio",
		short: "Meio",
		code: "M",
		final: "Final do meio",
		brackets: ["middle"],
	},
	{
		id: "lower",
		name: "Chave inferior",
		short: "Inferior",
		code: "I",
		final: "Final inferior",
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
		return "";
	const label = seriesLabel(slot.series);
	const from = label.startsWith("Final") ? `a ${label.toLowerCase()}` : label;
	return `${slot.from === "winner" ? "Vence" : "Perde"} ${from}`;
}
const plural = (count: number, one: string) =>
	`${count} ${one}${count === 1 ? "" : "s"}`;

function trajectory(series: readonly BracketSeries[], team: string) {
	const { last, wins, losses } = teamCampaign(series, team);
	const record = `${plural(wins, "vitória")} e ${plural(losses, "derrota")}.`;
	if (!last) return record;
	if (!last.winner) return `${record} Próxima série: ${seriesLabel(last.key)}.`;
	if (last.winner === team)
		return `${record} ${last.key === "gf" ? "Campeão." : "Fica com a 3ª vaga."}`;
	return `${record} ${last.key === "gf" ? "Vice." : `Eliminado: ${seriesLabel(last.key)}.`}`;
}

export function KickoffSimulator({
	region,
	info,
	code,
}: {
	region: KickoffRegion;
	info: Kickoff;
	code: string | undefined;
}) {
	const draft = usePicksDraft(
		`vct-kickoff-2027-${region}-picks-v1`,
		parseBracketPicks,
	);
	const navigate = useNavigate();
	const id = `kickoff-${region}` as const;
	const regionSearch = region === "emea" ? { region } : {};
	const shared =
		code === undefined ? undefined : openSharedKickoff(region, code);
	const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("upper");
	const [traced, setTraced] = useState<string | null>(null);
	const board = useRef<HTMLElement>(null);
	const results = useQuery({
		...orpc.vct.kickoff.queryOptions(),
		refetchInterval: 60_000,
		staleTime: 30_000,
	});
	const snapshot = results.data?.snapshot;
	const official = resolveKickoff(region, snapshot?.matches ?? []);
	const state = {
		entrants: official.entrants,
		...(shared
			? confirmShared(shared, official.real)
			: { real: official.real, picks: draft.picks }),
	};
	const { series, picks, placements } = simulateBracket(kickoffFormat, state);
	const teams = new Map(official.teams.map((team) => [team.id, team]));
	const places = prizes.map((prize, index) => ({
		...prize,
		team: teams.get(placements[index] ?? ""),
	}));
	const decided = series.filter(({ winner }) => winner).length;

	function pick(key: string, score: Score | null) {
		const next = setBracketPick(kickoffFormat, state, key, score);
		const lost = Object.keys(picks).filter(
			(other) => other !== key && !next[other],
		).length;
		draft.change(next, picks);
		if (lost) toastLostPicks(lost, () => draft.restore(picks));
	}
	function trace(team: string | null) {
		const last = team && teamCampaign(series, team).last;
		if (!last) return setTraced(team);
		const home = lanes.find(({ brackets }) =>
			brackets.some((item) => item === last.bracket),
		);
		flushSync(() => {
			setTraced(team);
			if (home) setLane(home.id);
		});
		revealSeries(board.current, last.key);
	}
	function adoptShared(next: BracketResults) {
		draft.change(next, draft.picks);
		toastUsedShared(() => draft.restore(draft.picks));
		navigate({ to: "/simulacoes/kickoff", search: regionSearch });
	}
	function simulateRest() {
		draft.change(
			simulateBracket(kickoffFormat, { ...state, picks }, randomScore).picks,
			picks,
		);
	}

	return (
		<>
			<EventHeader id={id} place={info.city}>
				<KickoffTabs region={region} code={code} />
			</EventHeader>
			<main className="wrap" ref={board}>
				{shared === null ? (
					<BrokenShare id={id} />
				) : (
					<>
						{!shared && <OffSeasonCallout region={region} />}
						<Places
							label="Vagas no Masters Seul"
							places={placesWithFinalists(
								places,
								series.find(({ key }) => key === "gf"),
								teams,
								"Já tem vaga no Masters Seul",
							)}
						/>

						{shared ? (
							<SharedToolbar
								id={id}
								ownPicks={Object.keys(draft.picks).length}
								onUse={() => adoptShared(shared.picks)}
							/>
						) : (
							<div className="toolbar">
								<p>
									<strong>
										{decided}/{series.length}
									</strong>
								</p>
								<div className="toolbar-actions">
									<PickLegend />
									<ShareSimulation
										id={id}
										link={linkOptions({
											to: "/simulacoes/kickoff",
											search: {
												...regionSearch,
												palpite: shareKickoff(region, series),
											},
										})}
										places={places}
										disabled={!Object.keys(picks).length}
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
										disabled={!Object.keys(picks).length}
										onClick={() => draft.change({}, picks)}
									>
										<RotateCcw size={15} aria-hidden="true" /> Reiniciar
									</button>
									<button
										type="button"
										className="btn btn-primary"
										disabled={decided === series.length}
										onClick={simulateRest}
									>
										<Dices size={15} aria-hidden="true" /> Simular restantes
									</button>
								</div>
							</div>
						)}

						{draft.storageError && <StorageNotice />}
						<UnplacedNotice count={official.unplaced} />

						<TeamPicker
							teams={official.teams}
							selected={traced}
							onSelect={trace}
						>
							{traced && (
								<>
									<strong>{teams.get(traced)?.name}:</strong>{" "}
									{trajectory(series, traced)}
								</>
							)}
						</TeamPicker>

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

						<TeamPathArea series={series} team={traced}>
							{lanes.map(({ id, name, brackets }) => {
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
										</header>
										<SeriesRounds
											series={inLane}
											renderCard={(match) => (
												<SeriesCard
													series={match}
													label={seriesLabel(match.key)}
													waiting={(side) =>
														slotLabel(slots.get(match.key)?.[side])
													}
													teams={teams}
													scheduled={
														shared ? undefined : official.scheduled[match.key]
													}
													locked={Boolean(shared)}
													traced={traced}
													onPick={(score) => pick(match.key, score)}
												/>
											)}
										/>
									</section>
								);
							})}
						</TeamPathArea>
					</>
				)}
				<ResultsStatus
					failed={results.isError || results.data?.storageAvailable === false}
					collectedAt={snapshot?.collectedAt}
					pollInterval={kickoffPollInterval}
				/>
			</main>
		</>
	);
}
