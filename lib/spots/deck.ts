export type DeckPosition = { index: number; navigating: boolean };

export function updateDeck({ index }: DeckPosition, action: "go" | "skip" | "undo"): DeckPosition {
  if (action === "go") return { index, navigating: true };
  return { index: Math.max(0, index + (action === "skip" ? 1 : -1)), navigating: false };
}

export function toggleBookmark(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(saved => saved !== id) : [...ids, id];
}

export function swipeDecision(dx: number, vx: number, width: number) {
  if (Math.abs(dx) >= width * 0.25 || (Math.abs(dx) > 28 && vx * Math.sign(dx) > 0.65)) {
    return dx > 0 ? "go" : "skip";
  }
  return null;
}
