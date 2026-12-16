import { createFileRoute } from "@tanstack/react-router";
import { LecSimulator } from "@/components/lec-simulator";

export const Route = createFileRoute("/simulacoes/lec")({
	component: LecPage,
	validateSearch: (search: Record<string, unknown>): { etapa?: "playoffs" } =>
		search.etapa === "playoffs" ? { etapa: "playoffs" } : {},
	head: () => ({ meta: [{ title: "bracket. · Simulador LEC Winter 2027" }] }),
});

function LecPage() {
	return <LecSimulator stage={Route.useSearch().etapa ?? "regular"} />;
}
