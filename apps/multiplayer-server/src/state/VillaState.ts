import { schema, t, type SchemaType } from "@colyseus/schema";
import { ENE_CONSTANTS } from "@ene/shared-types";

export const PlayerState = schema(
  {
    sessionId: t.string().default(""),
    playerId: t.string().default(""),
    displayName: t.string().default("Guest"),
    characterId: t.string().default("fox"),
    outfitId: t.string().default("classic"),
    accessoryId: t.string().default("none"),
    x: t.float32().default(640),
    y: t.float32().default(475),
    vx: t.float32().default(0),
    vy: t.float32().default(0),
    facing: t.string().default("right"),
    anim: t.string().default("idle"),
    currentRoom: t.string().default("living_room"),
    isReady: t.boolean().default(false),
    isOwner: t.boolean().default(false),
    isConnected: t.boolean().default(true),
    activeEmote: t.string().default(""),
    emoteUntil: t.float64().default(0),
    seatedAtId: t.string().default(""),
    lastInputSeq: t.uint32().default(0),
  },
  "PlayerState"
);

export type PlayerState = SchemaType<typeof PlayerState>;

export const VillaState = schema(
  {
    roomCode: t.string().default(""),
    ownerSessionId: t.string().default(""),
    phase: t.string().default("lobby"),
    maxPlayers: t.uint8().default(ENE_CONSTANTS.MAX_PLAYERS),
    countdownRemaining: t.float32().default(0),
    tvChannel: t.uint8().default(0),
    bedroomLampOn: t.boolean().default(true),
    stoveBubbling: t.boolean().default(true),
    musicPlaying: t.boolean().default(false),
    players: t.map(PlayerState),
  },
  "VillaState"
);

export type VillaState = SchemaType<typeof VillaState>;
