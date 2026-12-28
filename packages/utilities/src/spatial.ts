import { clamp } from "./index.js";

export interface SpatialAudioInput {
  listenerX: number;
  listenerY: number;
  listenerRoom: string;
  speakerX: number;
  speakerY: number;
  speakerRoom: string;
  intercomActive: boolean;
  locallyMuted: boolean;
}

export interface SpatialAudioResult {
  gain: number;
  pan: number;
}

export const SPATIAL_AUDIO_CONSTANTS = {
  FULL_VOLUME_RADIUS: 140,
  MAX_FALLOFF_RADIUS: 520,
  MIN_SAME_ROOM_GAIN: 0.18,
  PAN_DISTANCE_SCALE: 380,
  MAX_PAN: 0.75,
} as const;

/**
 * Computes natural room-aware spatial proximity volume and stereo pan.
 *  - Locally muted/blocked peers are always silenced (gain = 0).
 *  - Intercom / Finale override keeps all peers centered at 100% volume.
 *  - Peers in a different room are muted for natural room privacy.
 *  - Peers in the same room smoothly attenuate from 1.0 (<=140px) down to 0.18 (>=520px).
 */
export function computeSpatialAudio(input: SpatialAudioInput): SpatialAudioResult {
  if (input.locallyMuted) {
    return { gain: 0, pan: 0 };
  }
  if (input.intercomActive) {
    return { gain: 1, pan: 0 };
  }
  if (input.listenerRoom !== input.speakerRoom) {
    return { gain: 0, pan: 0 };
  }

  const dx = input.speakerX - input.listenerX;
  const dy = input.speakerY - input.listenerY;
  const dist = Math.hypot(dx, dy);

  let gain = 1;
  if (dist > SPATIAL_AUDIO_CONSTANTS.FULL_VOLUME_RADIUS) {
    const t = clamp(
      (dist - SPATIAL_AUDIO_CONSTANTS.FULL_VOLUME_RADIUS) /
        (SPATIAL_AUDIO_CONSTANTS.MAX_FALLOFF_RADIUS - SPATIAL_AUDIO_CONSTANTS.FULL_VOLUME_RADIUS),
      0,
      1
    );
    gain = 1 - t * (1 - SPATIAL_AUDIO_CONSTANTS.MIN_SAME_ROOM_GAIN);
  }

  const pan = clamp(
    dx / SPATIAL_AUDIO_CONSTANTS.PAN_DISTANCE_SCALE,
    -SPATIAL_AUDIO_CONSTANTS.MAX_PAN,
    SPATIAL_AUDIO_CONSTANTS.MAX_PAN
  );

  return {
    gain: Math.round(gain * 1000) / 1000,
    pan: Math.round(pan * 1000) / 1000,
  };
}
