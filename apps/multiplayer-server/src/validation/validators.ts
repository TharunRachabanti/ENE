import {
  ACCESSORY_LABELS,
  CHARACTER_BY_ID,
  EMOTE_BY_ID,
  OUTFIT_LABELS,
  QUICK_MESSAGE_BY_ID,
  ROOM_LAYOUTS,
} from "@ene/mission-configs";
import type {
  AccessoryId,
  CharacterId,
  EmoteId,
  OutfitId,
  QuickMessageId,
  VillaRoomId,
} from "@ene/shared-types";

export function isValidVillaRoomId(value: unknown): value is VillaRoomId {
  return typeof value === "string" && value in ROOM_LAYOUTS;
}

export function isValidCharacterId(value: unknown): value is CharacterId {
  return typeof value === "string" && value in CHARACTER_BY_ID;
}

export function isValidOutfitId(value: unknown): value is OutfitId {
  return typeof value === "string" && value in OUTFIT_LABELS;
}

export function isValidAccessoryId(value: unknown): value is AccessoryId {
  return typeof value === "string" && value in ACCESSORY_LABELS;
}

export function isValidEmoteId(value: unknown): value is EmoteId {
  return typeof value === "string" && value in EMOTE_BY_ID;
}

export function isValidQuickMessageId(value: unknown): value is QuickMessageId {
  return typeof value === "string" && value in QUICK_MESSAGE_BY_ID;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
