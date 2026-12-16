import {
	type KickoffRegion,
	kickoffs,
} from "@esports-simulator/api/vct/kickoff";
import { createFileRoute } from "@tanstack/react-router";
import { KickoffSimulator } from "@/components/kickoff-simulator";

export const Route = createFileRoute("/simulacoes/kickoff")({
	component: KickoffPage,
	validateSearch: (
		search: Record<string, unknown>,
	): { region?: "emea"; palpite?: string } => ({
		...(search.region === "emea" && { region: "emea" }),
		...(search.palpite !== undefined && { palpite: String(search.palpite) }),
	}),
	head: () => ({ meta: [{ title: "Simulador VCT Kickoff 2027 · bracket" }] }),
});

function KickoffPage() {
	const { region: chosen, palpite } = Route.useSearch();
	const region: KickoffRegion = chosen ?? "americas";
	return (
		<KickoffSimulator
			key={region}
			region={region}
			info={kickoffs[region]}
			code={palpite}
		/>
	);
}
