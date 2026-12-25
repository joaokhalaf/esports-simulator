import { createFileRoute } from "@tanstack/react-router";
import { OffSeason } from "@/components/off-season";

export const Route = createFileRoute("/simulacoes/off-season")({
	component: OffSeason,
	head: () => ({ meta: [{ title: "Off-season 2026 do VCT · bracket" }] }),
});
