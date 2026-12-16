import { createFileRoute } from "@tanstack/react-router";
import { LecSimulator } from "@/components/lec-simulator";

export const Route = createFileRoute("/simulacoes/lec")({
	component: LecPage,
	validateSearch: (
		search: Record<string, unknown>,
	): { etapa?: "playoffs"; palpite?: string } => ({
		...(search.etapa === "playoffs" && { etapa: "playoffs" }),
		...(search.palpite !== undefined && { palpite: String(search.palpite) }),
	}),
	head: () => ({ meta: [{ title: "Simulador LEC Winter 2027 · bracket" }] }),
});

function LecPage() {
	const { etapa, palpite } = Route.useSearch();
	return <LecSimulator stage={etapa ?? "regular"} code={palpite} />;
}
