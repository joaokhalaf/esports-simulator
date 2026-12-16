import type { Team } from "@esports-simulator/api/worlds/model";
import { TeamLogo } from "./simulator-parts";

export function ChampionBanner({ team }: { team: Team }) {
	return (
		<section className="champion-banner" aria-label={`Campeão: ${team.name}`}>
			<TeamLogo team={team} />
			<div role="status">
				<p>Campeão do Worlds 2026 na sua simulação</p>
				<h2>{team.name}</h2>
			</div>
		</section>
	);
}
