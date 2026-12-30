import { schema, t, type SchemaType } from "@colyseus/schema";
import { ENE_CONSTANTS } from "@ene/shared-types";

export const PlayerState = schema(
  {
    sessionId: t.string().default(""),
    playerId: t.string().default(""),
    displayName: t.string().default("Guest"),
    characterId: t.string().default("vivek"),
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
    voiceJoined: t.boolean().default(false),
    voiceMuted: t.boolean().default(true),
    voiceSpeaking: t.boolean().default(false),
    lastInputSeq: t.uint32().default(0),
  },
  "PlayerState"
);

export type PlayerState = SchemaType<typeof PlayerState>;

export const MissionState = schema(
  {
    missionId: t.string().default(""),
    roomId: t.string().default(""),
    status: t.string().default("idle"),
    variantId: t.string().default(""),
    mode: t.string().default("default"),
    phaseDetail: t.string().default(""),
    observeSecondsLeft: t.uint16().default(0),
    timerSeconds: t.uint16().default(0),
    progress: t.uint8().default(0),
    maxProgress: t.uint8().default(0),
    rolesJson: t.string().default("{}"),
    assignedPlayersJson: t.string().default("[]"),
    clueReward: t.string().default(""),
    funnyEventText: t.string().default(""),
    foundIdsJson: t.string().default("[]"),
    twistTriggered: t.boolean().default(false),
    twistText: t.string().default(""),
    currentStepIndex: t.uint8().default(0),
    currentClueText: t.string().default(""),
    mistakes: t.uint16().default(0),
    contributionsJson: t.string().default("{}"),
  },
  "MissionState"
);

export type MissionState = SchemaType<typeof MissionState>;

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
    unlockedCluesJson: t.string().default("[]"),
    gardenPropsJson: t.string().default("[]"),
    surpriseEventJson: t.string().default("null"),
    finaleJson: t.string().default("{}"),
    players: t.map(PlayerState),
    missions: t.map(MissionState),
  },
  "VillaState"
);

export type VillaState = SchemaType<typeof VillaState>;
