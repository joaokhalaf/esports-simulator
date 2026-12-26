import type { SimMatch } from "@esports-simulator/api/worlds/engine";
import type { Score, Team } from "@esports-simulator/api/worlds/model";
import { Lock } from "lucide-react";
import { useId, useState } from "react";
import { RoundNavigation, useRoundNavigation } from "./round-navigation";
import { TeamLogo } from "./simulator-parts";

export function MatchCard({
	match,
	teams,
	onPick,
	placeholders,
}: {
	match: Pick<SimMatch, "teams" | "bestOf" | "score" | "origin">;
	teams: Map<string, Team>;
	onPick?: (score: Score | null) => void;
	placeholders?: [string, string];
}) {
	const target = Math.ceil(match.bestOf / 2);
	const ready = match.teams.every(Boolean);
	const locked = match.origin === "real";
	const [side, setSide] = useState<0 | 1 | null>(null);
	const [loserScore, setLoserScore] = useState(
		match.score ? Math.min(...match.score) : 0,
	);
	const [editing, setEditing] = useState(false);
	const winner = match.score ? (match.score[0] > match.score[1] ? 0 : 1) : null;
	function choose(index: 0 | 1) {
		setSide(index);
		setEditing(true);
	}
	function confirm() {
		if (side === null) return;
		onPick?.(side === 0 ? [target, loserScore] : [loserScore, target]);
		setEditing(false);
		setSide(null);
	}
	return (
		<article
			className={`match-card ${match.origin === "simulated" ? "is-simulated" : ""} ${editing ? "is-editing" : ""}`}
			aria-label={`Confronto ${teams.get(match.teams[0] ?? "")?.code ?? "a definir"} contra ${teams.get(match.teams[1] ?? "")?.code ?? "a definir"}`}
		>
			<div className="match-rows">
				{([0, 1] as const).map((index) => {
					const team = teams.get(match.teams[index] ?? "");
					const selected = editing ? side === index : winner === index;
					return (
						<button
							type="button"
							key={index === 0 ? "home" : "away"}
							className={`team-choice ${selected ? "chosen" : ""}`}
							disabled={!ready || locked}
							onClick={() => choose(index)}
							aria-label={`Escolher ${team?.code ?? "equipe a definir"}`}
							aria-pressed={selected}
						>
							{team?.image && <TeamLogo key={team.image} team={team} />}
							<span className="team-details" title={team?.name}>
								<span className={team ? "team-code" : "team-waiting"}>
									{team?.code ?? placeholders?.[index]}
								</span>
								{team && team.name !== team.code && <small>{team.name}</small>}
							</span>
							{locked && winner === index && (
								<Lock size={12} aria-hidden="true" />
							)}
							<strong className="match-score">
								{match.score?.[index] ?? ""}
							</strong>
						</button>
					);
				})}
			</div>
			{editing && (
				<div className="score-editor">
					<fieldset className="score-options" aria-label="Placar da série">
						{[0, 1, 2]
							.filter((score) => score < target)
							.map((score) => (
								<button
									type="button"
									key={`score-${target}-${score}`}
									className={loserScore === score ? "selected" : ""}
									aria-pressed={loserScore === score}
									onClick={() => setLoserScore(score)}
								>
									{target} - {score}
								</button>
							))}
					</fieldset>
					<button type="button" className="confirm-pick" onClick={confirm}>
						Confirmar
					</button>
					<button
						type="button"
						className="cancel-pick"
						onClick={() => {
							setEditing(false);
							setSide(null);
						}}
					>
						Cancelar
					</button>
				</div>
			)}
			{!editing && (
				<span className="sr-only">
					{locked
						? "Resultado real"
						: match.score
							? "Seu palpite"
							: ready
								? "Aberta para palpite"
								: "Aguardando classificação"}
				</span>
			)}
		</article>
	);
}

export function TournamentBracket({
	matches,
	teams,
	onPick,
	champion,
}: {
	matches: SimMatch[];
	teams: Map<string, Team>;
	onPick: (match: SimMatch, score: Score | null) => void;
	champion?: Team;
}) {
	const columns = [
		{ phase: "quarter", name: "Quartas de final" },
		{ phase: "semi", name: "Semifinais" },
		{ phase: "final", name: "Grande final" },
	] as const;
	const id = useId();
	const preferred =
		matches.find((match) => !match.score && match.teams.every(Boolean))
			?.phase ??
		matches.find((match) => !match.score)?.phase ??
		"final";
	const navigation = useRoundNavigation(preferred, 744);
	return (
		<div className="bracket-workspace" ref={navigation.ref}>
			<RoundNavigation
				id={id}
				label="Rodadas dos playoffs"
				active={navigation.active}
				onChange={navigation.select}
				items={[
					{ id: "all", label: "Chave completa" },
					...columns.map((column) => ({
						id: column.phase,
						label: column.name,
						count: `${matches.filter((match) => match.phase === column.phase && match.score).length}/${matches.filter((match) => match.phase === column.phase).length}`,
					})),
				]}
			/>
			<section
				className="bracket-scroll"
				aria-label="Chave dos playoffs"
				id={`${id}-panel`}
				role="tabpanel"
				aria-labelledby={`${id}-${navigation.active}`}
			>
				<div
					className={`bracket-board ${navigation.active === "all" ? "" : "is-focused"}`}
				>
					{columns
						.filter(
							(column) =>
								navigation.active === "all" ||
								navigation.active === column.phase,
						)
						.map((column) => (
							<section
								className={`bracket-stage stage-${column.phase}`}
								key={column.phase}
							>
								<div className="bracket-stage-heading">
									<h2>{column.name}</h2>
									<span>MD5</span>
								</div>
								<div className="bracket-stage-matches">
									{column.phase === "final" && champion && (
										<p className="champion-heading">
											Campeão: <strong>{champion.name}</strong>
										</p>
									)}
									{matches
										.filter((match) => match.phase === column.phase)
										.map((match, index) => (
											<div className="bracket-slot" key={match.id}>
												<MatchCard
													key={`${match.id}:${match.teams.join(":")}:${match.score?.join(":")}`}
													placeholders={
														column.phase === "semi"
															? ([0, 1].map((side) => {
																	const source = matches.filter(
																		(item) => item.phase === "quarter",
																	)[index * 2 + side];
																	const codes = source?.teams
																		.map((id) => teams.get(id ?? "")?.code)
																		.filter(Boolean);
																	return codes?.length === 2
																		? `Vencedor ${codes.join(" / ")}`
																		: `Vencedor das quartas ${index * 2 + side + 1}`;
																}) as [string, string])
															: column.phase === "final"
																? [
																		"Vencedor da semifinal 1",
																		"Vencedor da semifinal 2",
																	]
																: ["Vaga do suíço", "Vaga do suíço"]
													}
													match={match}
													teams={teams}
													onPick={(score) => onPick(match, score)}
												/>
											</div>
										))}
								</div>
								{navigation.active === "all" && column.phase !== "final" && (
									<svg
										className="bracket-connectors"
										viewBox="0 0 32 800"
										preserveAspectRatio="none"
										aria-hidden="true"
									>
										{column.phase === "quarter" ? (
											<path d="M0 100 H16 V300 H0 M16 200 H32 M0 500 H16 V700 H0 M16 600 H32" />
										) : (
											<path d="M0 200 H16 V600 H0 M16 400 H32" />
										)}
									</svg>
								)}
							</section>
						))}
				</div>
			</section>
		</div>
	);
}
