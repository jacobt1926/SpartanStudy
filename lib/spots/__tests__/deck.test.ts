import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { swipeDecision, toggleBookmark, updateDeck } from "../deck";

describe("recommendation deck", () => {
  it("commits long drags and directional flicks, but cancels short drags", () => {
    assert.equal(swipeDecision(100, 0, 400), "go");
    assert.equal(swipeDecision(-120, 0, 400), "skip");
    assert.equal(swipeDecision(-40, -1, 400), "skip");
    assert.equal(swipeDecision(-40, 1, 400), null);
    assert.equal(swipeDecision(10, 2, 400), null);
  });

  it("keeps the destination until the user resumes browsing", () => {
    const start = { index: 0, navigating: false };
    const next = updateDeck(start, "skip");
    assert.deepEqual(next, { index: 1, navigating: false });
    const pinned = updateDeck(next, "go");
    assert.deepEqual(pinned, { index: 1, navigating: true });
    assert.deepEqual(updateDeck(pinned, "skip"), { index: 2, navigating: false });
    assert.deepEqual(updateDeck(next, "undo"), start);
    assert.deepEqual(updateDeck(start, "undo"), start);
  });

  it("toggles bookmarks independently of the deck", () => {
    const ids = toggleBookmark(["a"], "b");
    assert.deepEqual(ids, ["a", "b"]);
    assert.deepEqual(toggleBookmark(ids, "a"), ["b"]);
  });
});
