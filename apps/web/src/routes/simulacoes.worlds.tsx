import { createFileRoute } from "@tanstack/react-router";
import { WorldsSimulator } from "@/components/worlds-simulator";

export const Route = createFileRoute("/simulacoes/worlds")({
	component: WorldsSimulator,
	head: () => ({ meta: [{ title: "bracket. · Simulador Worlds 2026" }] }),
});
