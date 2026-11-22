import { createFileRoute } from "@tanstack/react-router";
import { TournamentHome } from "@/components/tournament-home";

export const Route = createFileRoute("/")({ component: TournamentHome });
