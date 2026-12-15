import {
	type KickoffRegion,
	kickoffs,
} from "@esports-simulator/api/vct/kickoff";
import { createFileRoute } from "@tanstack/react-router";
import { KickoffSimulator } from "@/components/kickoff-simulator";

export const Route = createFileRoute("/simulacoes/kickoff")({
	component: KickoffPage,
	validateSearch: (search: Record<string, unknown>): { region?: "emea" } =>
		search.region === "emea" ? { region: "emea" } : {},
	head: () => ({ meta: [{ title: "bracket. · Simulador VCT Kickoff 2027" }] }),
});

function KickoffPage() {
	const region: KickoffRegion = Route.useSearch().region ?? "americas";
	return (
		<KickoffSimulator key={region} region={region} info={kickoffs[region]} />
	);
}
