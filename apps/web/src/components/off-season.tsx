import type { KickoffRegion } from "@esports-simulator/api/vct/kickoff";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Lock } from "lucide-react";
import {
	offSeasonCheckedAt,
	offSeasonEvents,
	offSeasonHighlights,
} from "@/lib/off-season";
import { KickoffTabs } from "./kickoff-tabs";
import { TeamLogo } from "./simulator-parts";
import { PageHeader } from "./site-shell";

const regions = [...new Set(offSeasonEvents.map(({ region }) => region))];

export function OffSeasonCallout({ region }: { region: KickoffRegion }) {
	const { champions, text } = offSeasonHighlights[region];
	return (
		<Link to="/simulacoes/off-season" className="season-callout">
			<span className="season-champions">
				{champions.map((team) => (
					<TeamLogo key={team.name} team={team} />
				))}
			</span>
			<span className="season-text">
				<strong>Como foi a off-season</strong>
				<span>{text}</span>
			</span>
			<span className="season-action">
				Ver resumo <ArrowRight size={15} aria-hidden="true" />
			</span>
		</Link>
	);
}

export function OffSeason() {
	return (
		<>
			<PageHeader
				name="Off-season 2026"
				facts={[
					"Valorant",
					"5 a 20 dez. de 2026",
					`${offSeasonEvents.length} campeonatos`,
				]}
				mark="VCT"
			>
				<KickoffTabs />
			</PageHeader>
			<main className="wrap">
				{regions.map((region) => (
					<section key={region} aria-label={region} className="season-region">
						<h2 className="section-title">{region}</h2>
						<div>
							{offSeasonEvents
								.filter((event) => event.region === region)
								.map((event) => (
									<SeasonEvent key={event.name} event={event} />
								))}
						</div>
					</section>
				))}
				<footer className="sources">
					<p>
						Atualizado em {offSeasonCheckedAt}. Só entram campeonatos com times
						do VCT.
					</p>
				</footer>
			</main>
		</>
	);
}

function SeasonEvent({ event }: { event: (typeof offSeasonEvents)[number] }) {
	const { name, dates, place, final, summary, source } = event;
	const [won, lost] = final.score;
	return (
		<article className="season-event" aria-label={name}>
			<div className="season-final">
				<p>
					<TeamLogo team={final.winner} />
					<span>{final.winner.name}</span>
					<Lock size={12} aria-label="Resultado oficial" />
					<strong>{won}</strong>
				</p>
				<p>
					<TeamLogo team={final.loser} />
					<span>{final.loser.name}</span>
					<strong>{lost}</strong>
				</p>
			</div>
			<div>
				<h3>{name}</h3>
				<p className="season-when">
					{dates} · {place}
				</p>
				<p className="season-summary">{summary}</p>
				<a href={source.url} target="_blank" rel="noreferrer" className="link">
					Fonte: {source.name}
				</a>
			</div>
		</article>
	);
}
