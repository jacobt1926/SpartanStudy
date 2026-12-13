import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  handleOverlayWheel,
  isAtScrollBoundary,
} from "../overlayScrollLock";

describe("isAtScrollBoundary", () => {
  it("treats non-overflowing containers as bounded for non-zero scroll deltas", () => {
    const nonScrollable = {
      scrollTop: 0,
      scrollHeight: 400,
      clientHeight: 400,
    };
    assert.equal(isAtScrollBoundary(nonScrollable, 0), false);
    assert.equal(isAtScrollBoundary(nonScrollable, 12), true);
    assert.equal(isAtScrollBoundary(nonScrollable, -12), true);
  });

  it("blocks only boundary-crossing directions when content overflows", () => {
    const atTop = { scrollTop: 0, scrollHeight: 800, clientHeight: 400 };
    assert.equal(isAtScrollBoundary(atTop, -10), true);
    assert.equal(isAtScrollBoundary(atTop, 10), false);

    const inMiddle = { scrollTop: 150, scrollHeight: 800, clientHeight: 400 };
    assert.equal(isAtScrollBoundary(inMiddle, -10), false);
    assert.equal(isAtScrollBoundary(inMiddle, 10), false);

    const atBottom = { scrollTop: 400, scrollHeight: 800, clientHeight: 400 };
    assert.equal(isAtScrollBoundary(atBottom, 10), true);
    assert.equal(isAtScrollBoundary(atBottom, -10), false);
  });
});

describe("handleOverlayWheel", () => {
  function makeMockEvent(
    deltaY: number,
    target: unknown,
    deltaX = 0,
  ): {
    event: WheelEvent;
    stopped: () => boolean;
    prevented: () => boolean;
  } {
    let isStopped = false;
    let isPrevented = false;
    const event = {
      deltaX,
      deltaY,
      target,
      stopPropagation() {
        isStopped = true;
      },
      preventDefault() {
        isPrevented = true;
      },
    } as unknown as WheelEvent;

    return {
      event,
      stopped: () => isStopped,
      prevented: () => isPrevented,
    };
  }

  it("prevents wheel scrolling when sheet cannot scroll or target is outside scroll area", () => {
    const insideNode = {};
    const outsideNode = {};
    const scrollEl = {
      scrollTop: 100,
      scrollHeight: 800,
      clientHeight: 400,
      contains: (node: Node | null) => node === insideNode,
    } as unknown as HTMLElement;

    const lockedSheet = makeMockEvent(-24, insideNode);
    handleOverlayWheel(lockedSheet.event, scrollEl, false);
    assert.equal(lockedSheet.stopped(), true);
    assert.equal(lockedSheet.prevented(), true);

    const backdropWheel = makeMockEvent(24, outsideNode);
    handleOverlayWheel(backdropWheel.event, scrollEl, true);
    assert.equal(backdropWheel.stopped(), true);
    assert.equal(backdropWheel.prevented(), true);
  });

  it("allows wheel scrolling inside scrollable body away from boundaries and blocks at boundaries", () => {
    const insideNode = {};
    const scrollEl = {
      scrollTop: 100,
      scrollHeight: 800,
      clientHeight: 400,
      contains: (node: Node | null) => node === insideNode,
    } as unknown as HTMLElement;

    const midDown = makeMockEvent(20, insideNode);
    handleOverlayWheel(midDown.event, scrollEl, true);
    assert.equal(midDown.stopped(), true);
    assert.equal(midDown.prevented(), false);

    const atTopScrollUp = makeMockEvent(-20, insideNode);
    scrollEl.scrollTop = 0;
    handleOverlayWheel(atTopScrollUp.event, scrollEl, true);
    assert.equal(atTopScrollUp.stopped(), true);
    assert.equal(atTopScrollUp.prevented(), true);
  });
});
