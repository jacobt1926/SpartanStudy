import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { studyspots } from "../../../data/spots";
import { spotShareMessage } from "../discovery";
import { getExplorerCondition } from "../observations";
import { evaluateStudyWindow } from "../schedule";

describe("MSU listings", () => {
  const rooms = studyspots.filter(spot => !spot.isSampleData && spot.bookingUrl);
  const lab = rooms.find(spot => spot.id === "msu-library-w201k")!;
  const library = rooms.find(spot => spot.id === "msu-library-e102")!;
  const at = (spot: typeof lab, time: string) => evaluateStudyWindow(spot, Date.parse(time));

  it("links directly to each room and keeps sample conditions separate", () => {
    assert.deepEqual(rooms.map(spot => [spot.maxGroupSize, spot.bookingUrl?.split("/").pop()]), [
      [6, "118515"], [3, "20663"], [5, "20668"], [10, "158821"],
    ]);
    for (const room of rooms) {
      assert.equal(room.verificationStatus, "source_checked");
      assert.equal(room.capacity.seats, null);
      assert.equal(room.accessibility.stepFreeRoute, "unknown");
      assert.equal(getExplorerCondition(room, [], [], Date.now()).source, undefined);
      assert.ok(spotShareMessage(room).includes(room.bookingUrl!));
      assert.ok(!spotShareMessage(room).includes("Sample"));
    }
  });

  it("keeps lab hours separate from the building and respects breaks and finals", () => {
    for (const room of [lab, library]) {
      assert.equal(at(room, "2026-12-25T12:00:00-05:00").status, "closed");
      assert.equal(at(room, "2027-01-18T12:00:00-05:00").status, "closed");
      assert.equal(at(room, "2027-05-09T12:00:00-04:00").status, "unknown");
    }
    assert.equal(at(lab, "2027-01-04T08:30:00-05:00").status, "closed");
    assert.equal(at(library, "2027-01-04T08:30:00-05:00").status, "open");
    assert.equal(at(lab, "2027-01-25T22:30:00-05:00").studyMinutes, 30);
    assert.equal(at(library, "2027-01-25T22:30:00-05:00").studyMinutes, 120);
    assert.equal(at(library, "2027-03-05T17:00:00-05:00").status, "closed");
    assert.equal(at(library, "2027-05-01T23:00:00-04:00").studyMinutes, 120);
    assert.equal(at(lab, "2027-05-01T23:00:00-04:00").status, "closed");
  });
});
