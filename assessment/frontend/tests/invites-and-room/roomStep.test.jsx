import { describe, expect, it } from "vitest";
import { canStartExamFromRoom, canStartRoomScan } from "../../src/room-and-invites/RoomStep";

describe("Step 5 workspace scan prerequisite", () => {
  it("blocks starting or saving the 10s scan until phone/room camera is connected", () => {
    expect(
      canStartRoomScan({
        hasFaceStream: true,
        roomReady: false,
        busy: false,
        scanDone: false,
      }),
    ).toBe(false);
  });

  it("allows starting the 10s scan once phone/room camera is live and face camera is on", () => {
    expect(
      canStartRoomScan({
        hasFaceStream: true,
        roomReady: true,
        busy: false,
        scanDone: false,
      }),
    ).toBe(true);
  });

  it("prevents re-running while recording, when face camera is off, or after scan saves", () => {
    expect(
      canStartRoomScan({
        hasFaceStream: false,
        roomReady: true,
        busy: false,
        scanDone: false,
      }),
    ).toBe(false);
    expect(
      canStartRoomScan({
        hasFaceStream: true,
        roomReady: true,
        busy: true,
        scanDone: false,
      }),
    ).toBe(false);
    expect(
      canStartRoomScan({
        hasFaceStream: true,
        roomReady: true,
        busy: false,
        scanDone: true,
      }),
    ).toBe(false);
  });
});

describe("Step 5 exam start readiness", () => {
  it("requires pre-shared entire screen before launching exam when screen share is enforced", () => {
    expect(
      canStartExamFromRoom({
        roomReady: true,
        scanDone: true,
        hasScanBlob: true,
        hasSession: true,
        requireScreenShare: true,
        screenShared: false,
      }),
    ).toBe(false);
    expect(
      canStartExamFromRoom({
        roomReady: true,
        scanDone: true,
        hasScanBlob: true,
        hasSession: true,
        requireScreenShare: true,
        screenShared: true,
      }),
    ).toBe(true);
  });

  it("allows starting without screen share when not enforced (desktop/practice)", () => {
    expect(
      canStartExamFromRoom({
        roomReady: true,
        scanDone: true,
        hasScanBlob: true,
        hasSession: true,
        requireScreenShare: false,
        screenShared: false,
      }),
    ).toBe(true);
  });
});
