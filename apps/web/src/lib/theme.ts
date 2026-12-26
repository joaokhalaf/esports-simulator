import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

/** Shared with the script in index.html, which paints the theme before React. */
const storageKey = "bracket-theme";
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

function readChoice(): Theme | null {
	try {
		const stored = localStorage.getItem(storageKey);
		return stored === "light" || stored === "dark" ? stored : null;
	} catch {
		return null;
	}
}

let choice = readChoice();
const currentTheme = (): Theme =>
	choice ?? (systemDark.matches ? "dark" : "light");

function apply() {
	const theme = currentTheme();
	const root = document.documentElement;
	const freeze = document.createElement("style");
	freeze.textContent = "*,*::before,*::after{transition:none!important}";
	document.head.append(freeze);
	root.classList.toggle("dark", theme === "dark");
	root.style.colorScheme = theme;
	getComputedStyle(document.body).color;
	setTimeout(() => freeze.remove(), 1);
	for (const listener of listeners) listener();
}

function onStorage({ key }: StorageEvent) {
	if (key !== null && key !== storageKey) return;
	choice = readChoice();
	apply();
}

function subscribe(listener: () => void) {
	if (!listeners.size) {
		systemDark.addEventListener("change", apply);
		window.addEventListener("storage", onStorage);
		const painted = document.documentElement.classList.contains("dark");
		if (painted !== (currentTheme() === "dark")) apply();
	}
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
		if (listeners.size) return;
		systemDark.removeEventListener("change", apply);
		window.removeEventListener("storage", onStorage);
	};
}

export const useTheme = () => useSyncExternalStore(subscribe, currentTheme);

export function toggleTheme() {
	choice = currentTheme() === "dark" ? "light" : "dark";
	try {
		localStorage.setItem(storageKey, choice);
	} catch {
		// Storage can be blocked; the choice then lasts until the page closes.
	}
	apply();
}
