export type VillaRoomId =
  | "living_room"
  | "kitchen"
  | "bedroom"
  | "garden"
  | "mystery_room";

export type CharacterId =
  | "fox"
  | "panda"
  | "rabbit"
  | "cat"
  | "bear"
  | "monkey"
  | "dog"
  | "penguin";

export type OutfitId = "classic" | "cozy_sweater" | "adventure_vest" | "party_jacket";

export type AccessoryId = "none" | "beret" | "sunhat" | "beanie" | "party_hat" | "glasses" | "bow";

export type CharacterAnimationState =
  | "idle"
  | "walk"
  | "sit"
  | "wave"
  | "laugh"
  | "dance"
  | "cry"
  | "surprise";

export type EmoteId =
  | "wave"
  | "laugh"
  | "cry"
  | "angry"
  | "dance"
  | "surprise"
  | "heart"
  | "sleep";

export type GamePhase =
  | "lobby"
  | "intro"
  | "exploring"
  | "mission_briefing"
  | "mission_active"
  | "mission_results"
  | "finale"
  | "final_results";

export type QuickMessageId =
  | "come_here"
  | "wait"
  | "found_something"
  | "help_me"
  | "look_behind"
  | "lets_go"
  | "not_correct"
  | "lol";

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  accentColor: string;
}

export interface QuickMessageDefinition {
  id: QuickMessageId;
  text: string;
  icon: string;
}

export interface EmoteDefinition {
  id: EmoteId;
  label: string;
  symbol: string;
  animation: CharacterAnimationState;
  durationMs: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DoorPortal {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  targetRoom: VillaRoomId;
  targetX: number;
  targetY: number;
  promptText: string;
}

export interface InteractableObject {
  id: string;
  label: string;
  roomId: VillaRoomId;
  x: number;
  y: number;
  width: number;
  height: number;
  action: "sit" | "tv" | "radio" | "photos" | "phone" | "door" | "inspect" | "lamp" | "stove";
  targetRoom?: VillaRoomId;
  targetX?: number;
  targetY?: number;
  seatX?: number;
  seatY?: number;
  promptText: string;
  flavorText?: string;
}

export interface RoomLayoutConfig {
  id: VillaRoomId;
  name: string;
  shortName: string;
  accentColor: string;
  width: number;
  height: number;
  spawnPoints: Array<{ x: number; y: number }>;
  walkBounds: Rect;
  colliders: Rect[];
  doors: DoorPortal[];
  interactables: InteractableObject[];
}

export interface PlayerSnapshot {
  sessionId: string;
  playerId: string;
  displayName: string;
  characterId: CharacterId;
  outfitId: OutfitId;
  accessoryId: AccessoryId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: "left" | "right";
  anim: CharacterAnimationState;
  currentRoom: VillaRoomId;
  isReady: boolean;
  isOwner: boolean;
  isConnected: boolean;
  activeEmote: EmoteId | "";
  emoteUntil: number;
  seatedAtId: string;
}

export interface ChatMessagePayload {
  id: string;
  sessionId: string;
  senderName: string;
  characterId: CharacterId;
  text: string;
  kind: "chat" | "quick" | "system";
  timestamp: number;
}

export interface MoveInputMessage {
  dx: number;
  dy: number;
  seq: number;
  x?: number;
  y?: number;
}

export interface SelectProfileMessage {
  displayName: string;
  characterId: CharacterId;
  outfitId?: OutfitId;
  accessoryId?: AccessoryId;
}

export interface EmoteMessage {
  emoteId: EmoteId;
}

export interface ChatSendMessage {
  text: string;
  kind?: "chat" | "quick";
  quickId?: QuickMessageId;
}

export interface InteractMessage {
  objectId: string;
}

export interface EnterDoorMessage {
  doorId: string;
}

export interface RoomTransitionEvent {
  sessionId: string;
  fromRoom: VillaRoomId;
  toRoom: VillaRoomId;
  x: number;
  y: number;
  doorId: string;
}

export interface RoomLookupResponse {
  exists: boolean;
  roomId?: string;
  roomCode?: string;
  playerCount?: number;
  maxPlayers?: number;
  phase?: GamePhase;
  error?: string;
}

export interface CreateRoomResponse {
  roomId: string;
  roomCode: string;
  maxPlayers: number;
}

export const ENE_CONSTANTS = {
  MAX_PLAYERS: 6,
  MIN_PLAYERS_FULL_ADVENTURE: 4,
  WORLD_WIDTH: 1280,
  WORLD_HEIGHT: 720,
  PLAYER_SPEED: 225,
  PLAYER_RADIUS: 22,
  CHAT_MAX_LENGTH: 160,
  DISPLAY_NAME_MAX_LENGTH: 18,
  ROOM_CODE_LENGTH: 6,
  RECONNECTION_SECONDS: 45,
  START_COUNTDOWN_SECONDS: 3,
} as const;
