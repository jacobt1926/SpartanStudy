export type Swipe = { id: string; added: boolean };

export function updateDeck(
  history: Swipe[],
  savedIds: string[],
  action: { id: string; save: boolean } | "undo",
) {
  if (action === "undo") {
    const last = history[history.length - 1];
    return {
      history: history.slice(0, -1),
      savedIds: last?.added ? savedIds.filter(id => id !== last.id) : savedIds,
    };
  }
  const added = action.save && !savedIds.includes(action.id);
  return {
    history: [...history, { id: action.id, added }],
    savedIds: added ? [...savedIds, action.id] : savedIds,
  };
}

export function swipeDecision(dx: number, vx: number, width: number) {
  if (Math.abs(dx) >= width * 0.25 || (Math.abs(dx) > 28 && vx * Math.sign(dx) > 0.65)) {
    return dx > 0 ? "save" : "skip";
  }
  return null;
}
