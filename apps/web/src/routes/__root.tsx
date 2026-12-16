import { Toaster } from "@esports-simulator/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
} from "@tanstack/react-router";

import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { ThemeProvider } from "@/components/theme-provider";
import type { orpc } from "@/utils/orpc";

import "../index.css";

export interface RouterAppContext {
	orpc: typeof orpc;
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
	component: RootComponent,
	head: () => ({
		meta: [
			{
				title: "bracket · Simulador de campeonatos de LoL e Valorant",
			},
			{
				name: "description",
				content:
					"Escolha quem vence e veja a tabela e a chave mudarem. LEC, VCT Kickoff, Worlds e classificatórias.",
			},
		],
		links: [
			{
				rel: "icon",
				type: "image/svg+xml",
				href: "/favicon.svg",
			},
		],
	}),
});

function RootComponent() {
	return (
		<>
			<HeadContent />
			<ThemeProvider
				attribute="class"
				defaultTheme="system"
				enableSystem
				disableTransitionOnChange
				storageKey="bracket-theme"
			>
				<div className="flex min-h-svh flex-col">
					<SiteHeader />
					<div className="flex-1">
						<Outlet />
					</div>
					<SiteFooter />
				</div>
				<Toaster richColors />
			</ThemeProvider>
		</>
	);
}
