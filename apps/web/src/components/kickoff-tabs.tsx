import type { KickoffRegion } from "@esports-simulator/api/vct/kickoff";
import { Link } from "@tanstack/react-router";

export function KickoffTabs({
	region,
	code,
}: {
	region?: KickoffRegion;
	code?: string;
}) {
	return (
		<nav className="tabs" aria-label="Kickoff">
			<Link
				to="/simulacoes/kickoff"
				search={region === "americas" ? { palpite: code } : {}}
				activeOptions={{ exact: true }}
			>
				Americas
			</Link>
			<Link
				to="/simulacoes/kickoff"
				search={{
					region: "emea",
					palpite: region === "emea" ? code : undefined,
				}}
				activeOptions={{ exact: true }}
			>
				EMEA
			</Link>
			<Link to="/simulacoes/off-season">Off-season 2026</Link>
		</nav>
	);
}
