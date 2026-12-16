import { useState } from "react";

type Draft<Picks> = { picks: Picks; past: readonly Picks[] };

/** Picks kept in this browser, with undo. `parse` must accept missing data. */
export function usePicksDraft<Picks>(
	storageKey: string,
	parse: (value: unknown) => Picks,
) {
	const [draft, setDraft] = useState<Draft<Picks>>(() => {
		try {
			const stored = localStorage.getItem(storageKey);
			return { picks: parse(JSON.parse(stored ?? "{}")), past: [] };
		} catch {
			return { picks: parse({}), past: [] };
		}
	});
	const [storageError, setStorageError] = useState(false);

	function commit(next: Draft<Picks>) {
		setDraft(next);
		try {
			localStorage.setItem(storageKey, JSON.stringify(next.picks));
			setStorageError(false);
		} catch {
			setStorageError(true);
		}
	}
	return {
		picks: draft.picks,
		canUndo: draft.past.length > 0,
		storageError,
		change: (next: Picks, current: Picks) =>
			commit({ picks: next, past: [...draft.past, current] }),
		restore: (picks: Picks) => commit({ picks, past: draft.past }),
		undo() {
			const previous = draft.past.at(-1);
			if (previous) commit({ picks: previous, past: draft.past.slice(0, -1) });
		},
	};
}
