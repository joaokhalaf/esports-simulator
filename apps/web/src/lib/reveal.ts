/** Centers an item inside its horizontal scroller without moving the page. */
export function revealInRow(item: Element | null | undefined) {
	const row = item?.closest("ul, [role=tablist], fieldset, nav");
	if (!item || !row) return;
	const box = item.getBoundingClientRect();
	const view = row.getBoundingClientRect();
	row.scrollLeft += box.left - view.left - (view.width - box.width) / 2;
}
