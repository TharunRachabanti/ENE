import { describe, expect, it } from "vitest";
import { SPATIAL_AUDIO_CONSTANTS, computeSpatialAudio } from "./spatial.js";

describe("Spatial Proximity Voice Math", () => {
  it("plays at 100% volume and centered when right next to a friend in the same room", () => {
    const res = computeSpatialAudio({
      listenerX: 500,
      listenerY: 400,
      listenerRoom: "living_room",
      speakerX: 540,
      speakerY: 400,
      speakerRoom: "living_room",
      intercomActive: false,
      locallyMuted: false,
    });
    expect(res.gain).toBe(1);
    expect(res.pan).toBeGreaterThan(0);
    expect(res.pan).toBeLessThan(0.2);
  });

  it("attenuates smoothly with distance down to the same-room floor (0.18) and clamps stereo pan", () => {
    const mid = computeSpatialAudio({
      listenerX: 300,
      listenerY: 400,
      listenerRoom: "living_room",
      speakerX: 630, // 330px right (midpoint between 140 and 520)
      speakerY: 400,
      speakerRoom: "living_room",
      intercomActive: false,
      locallyMuted: false,
    });
    expect(mid.gain).toBeCloseTo(0.59, 1);
    expect(mid.pan).toBeCloseTo(0.75, 2); // clamped max right pan

    const farLeft = computeSpatialAudio({
      listenerX: 900,
      listenerY: 400,
      listenerRoom: "living_room",
      speakerX: 120,
      speakerY: 400,
      speakerRoom: "living_room",
      intercomActive: false,
      locallyMuted: false,
    });
    expect(farLeft.gain).toBe(SPATIAL_AUDIO_CONSTANTS.MIN_SAME_ROOM_GAIN);
    expect(farLeft.pan).toBe(-SPATIAL_AUDIO_CONSTANTS.MAX_PAN);
  });

  it("silences peers in different rooms for natural room privacy", () => {
    const res = computeSpatialAudio({
      listenerX: 500,
      listenerY: 400,
      listenerRoom: "kitchen",
      speakerX: 500,
      speakerY: 400,
      speakerRoom: "bedroom",
      intercomActive: false,
      locallyMuted: false,
    });
    expect(res).toEqual({ gain: 0, pan: 0 });
  });

  it("overrides room isolation during All-Villa Intercom or Finale", () => {
    const res = computeSpatialAudio({
      listenerX: 100,
      listenerY: 400,
      listenerRoom: "kitchen",
      speakerX: 900,
      speakerY: 400,
      speakerRoom: "garden",
      intercomActive: true,
      locallyMuted: false,
    });
    expect(res).toEqual({ gain: 1, pan: 0 });
  });

  it("always respects the local Safety Mute/Block list even during Intercom", () => {
    const res = computeSpatialAudio({
      listenerX: 500,
      listenerY: 400,
      listenerRoom: "living_room",
      speakerX: 500,
      speakerY: 400,
      speakerRoom: "living_room",
      intercomActive: true,
      locallyMuted: true,
    });
    expect(res).toEqual({ gain: 0, pan: 0 });
  });
});
