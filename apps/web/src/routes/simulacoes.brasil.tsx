import {
	brazilPlayed,
	brazilResults,
	brazilSnapshot,
} from "@esports-simulator/api/vct/brazil";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Places } from "@/components/simulator-parts";
import { EventHeader } from "@/components/site-shell";
import { MatchCard } from "@/components/tournament-bracket";

export const Route = createFileRoute("/simulacoes/brasil")({
	component: BrazilQualifier,
	head: () => ({
		meta: [{ title: "Qualificatório brasileiro VCT 2027 · bracket" }],
	}),
});

const tabs = [
	{ id: "swiss", label: "Fase suíça" },
	{ id: "playoffs", label: "Playoffs" },
	{ id: "results", label: "Resultados das seletivas" },
	{ id: "teams", label: "Participantes" },
] as const;

function BrazilQualifier() {
	const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("swiss");
	const result = brazilPlayed;
	const phase = tab === "swiss" || tab === "playoffs" ? tab : null;
	const matches = result.matches.filter((match) => match.stage === phase);
	const rounds = [...new Set(matches.map((match) => match.round))];
	const name = (id: string) => result.teams.get(id)?.name ?? id;

	return (
		<>
			<EventHeader id="brasil">
				<nav className="tabs" aria-label="Etapas do qualificatório brasileiro">
					{tabs.map((item) => (
						<button
							key={item.id}
							type="button"
							onClick={() => setTab(item.id)}
							aria-pressed={tab === item.id}
						>
							{item.label}
						</button>
					))}
				</nav>
			</EventHeader>
			<main className="wrap">
				{phase && (
					<>
						<Places
							official
							label="Vagas brasileiras"
							places={[
								{
									title: "Campeão",
									detail: "Vaga direta no Kickoff",
									team: result.teams.get(result.champion ?? ""),
								},
								{
									title: "Vice",
									detail: "Jogou o Americas LCQ",
									team: result.teams.get(result.runnerUp ?? ""),
								},
							]}
						/>
						<div className="toolbar">
							<div className="toolbar-actions">
								<p>
									{phase === "swiss"
										? "Duas vitórias classificaram, duas derrotas eliminaram. Séries MD3."
										: "Oito times em dupla eliminação. O vice foi para o LCQ."}
								</p>
							</div>
						</div>
						<div className={phase === "swiss" ? "stage-split" : undefined}>
							<div className={phase === "swiss" ? "rounds" : "rounds is-wide"}>
								{rounds.map((round) => (
									<section key={round} aria-label={round}>
										<h3>{round}</h3>
										<div>
											{matches
												.filter((match) => match.round === round)
												.map((match) => (
													<MatchCard
														key={`${match.id}:${match.teams.join(":")}`}
														match={match}
														teams={result.teams}
													/>
												))}
										</div>
									</section>
								))}
							</div>
							{phase === "swiss" && (
								<section aria-label="Classificação brasileira">
									<h2 className="section-title">Classificação final</h2>
									<table className="stat-table">
										<thead>
											<tr>
												<th className="start">Equipe</th>
												<th>V</th>
												<th>D</th>
												<th>Situação</th>
											</tr>
										</thead>
										<tbody>
											{result.standings.map((team) => (
												<tr key={team.team}>
													<th>{name(team.team)}</th>
													<td>{team.wins}</td>
													<td>{team.losses}</td>
													<td>
														{team.wins === 2 ? "Classificada" : "Eliminada"}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</section>
							)}
						</div>
					</>
				)}

				{tab === "results" && (
					<section className="mt-7" aria-label="Resultados reais das seletivas">
						<h2 className="section-title">
							Resultados reais · seletivas encerradas
						</h2>
						<p className="section-note mt-1 max-w-3xl">
							Recorte confirmado das séries decisivas; não é a chave completa
							das seletivas. Piranhas do Caribe também avançou pela repescagem
							da seletiva 1 por W.O., sem placar de mapas atribuído.
						</p>
						<div className="result-grid">
							{brazilResults.map((match) => (
								<article
									key={match.id}
									aria-label={`${match.stage}: ${match.teams.join(" contra ")}`}
									className="result-card"
								>
									<p className="section-note">
										{match.stage} · {match.label}
									</p>
									<p className="mt-1 font-bold">
										{match.teams[0]}{" "}
										<span className="text-fg-muted font-normal">×</span>{" "}
										{match.teams[1]}
									</p>
									<p className="mt-1 font-bold">
										{match.outcome.kind === "played"
											? match.outcome.score.join(" – ")
											: `W.O. · ${match.outcome.winner} avança`}
									</p>
									<p className="section-note mt-2">
										Resultado real · não editável
									</p>
								</article>
							))}
						</div>
					</section>
				)}

				{tab === "teams" && (
					<section className="mt-7" aria-label="Participantes brasileiros">
						<h2 className="section-title">16 participantes da fase suíça</h2>
						<p className="section-note mt-1 max-w-3xl">
							Seis pela primeira seletiva, quatro pela segunda e seis
							convidados. A ordem desta lista não é o seed oficial.
						</p>
						<div className="result-grid">
							{[
								{
									label: "Seletiva 1 · 6 classificados",
									names: brazilSnapshot.open1,
								},
								{
									label: "Seletiva 2 · 4 classificados",
									names: brazilSnapshot.open2,
								},
								{ label: "6 convidados", names: brazilSnapshot.invited },
							].map((group) => (
								<div key={group.label} className="result-card">
									<h3 className="font-bold">{group.label}</h3>
									<ul className="mt-3 space-y-2 text-sm">
										{group.names.map((team) => (
											<li key={team}>{team}</li>
										))}
									</ul>
								</div>
							))}
						</div>
					</section>
				)}

				<footer className="sources">
					<p>Base curada consultada em {brazilSnapshot.checkedAt}.</p>
					{brazilSnapshot.sources.map((source) => (
						<a key={source.url} href={source.url} className="link">
							{source.label}
						</a>
					))}
				</footer>
			</main>
		</>
	);
}
