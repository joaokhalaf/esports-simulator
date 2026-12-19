import { createFileRoute } from "@tanstack/react-router";
import { CblolSimulator } from "@/components/cblol-simulator";

export const Route = createFileRoute("/simulacoes/cblol")({
	component: CblolPage,
	validateSearch: (
		search: Record<string, unknown>,
	): { etapa?: "playoffs"; palpite?: string } => ({
		...(search.etapa === "playoffs" && { etapa: "playoffs" }),
		...(search.palpite !== undefined && { palpite: String(search.palpite) }),
	}),
	head: () => ({ meta: [{ title: "Simulador Copa CBLOL 2027 · bracket" }] }),
});

function CblolPage() {
	const { etapa, palpite } = Route.useSearch();
	return <CblolSimulator stage={etapa ?? "regular"} code={palpite} />;
}
