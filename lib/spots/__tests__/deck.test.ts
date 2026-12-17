import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { swipeDecision, updateDeck } from "../deck";

describe("recommendation deck", () => {
  it("commits long drags and directional flicks, but cancels short drags", () => {
    assert.equal(swipeDecision(100, 0, 400), "save");
    assert.equal(swipeDecision(-120, 0, 400), "skip");
    assert.equal(swipeDecision(-40, -1, 400), "skip");
    assert.equal(swipeDecision(-40, 1, 400), null);
    assert.equal(swipeDecision(10, 2, 400), null);
  });

  it("undoes skips and saves in reverse order", () => {
    const first = updateDeck([], [], { id: "a", save: true });
    const next = updateDeck(first.history, first.savedIds, { id: "b", save: false });
    assert.deepEqual(next.savedIds, ["a"]);
    assert.deepEqual(updateDeck(next.history, next.savedIds, "undo"), first);
    assert.deepEqual(updateDeck(first.history, first.savedIds, "undo"), { history: [], savedIds: [] });
  });

  it("preserves earlier saves across repeated decks", () => {
    for (const save of [true, false]) {
      const result = updateDeck([], ["a"], { id: "a", save });
      assert.deepEqual(result.savedIds, ["a"]);
      assert.deepEqual(updateDeck(result.history, result.savedIds, "undo").savedIds, ["a"]);
    }
  });
});
