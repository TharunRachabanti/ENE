export type VillaRoomId =
  | "living_room"
  | "kitchen"
  | "bedroom"
  | "garden"
  | "mystery_room";

export type CharacterId =
  | "vivek"
  | "kaushik"
  | "karthik"
  | "uppi"
  | "shirley"
  | "rishi";

export const DEFAULT_CHARACTER_ID: CharacterId = "vivek";

const LEGACY_CHARACTER_ID_MAP: Record<string, CharacterId> = {
  fox: "vivek",
  panda: "kaushik",
  rabbit: "karthik",
  cat: "uppi",
  bear: "shirley",
  monkey: "rishi",
  dog: "karthik",
  penguin: "rishi",
};

const VALID_CHARACTER_IDS = new Set<string>([
  "vivek",
  "kaushik",
  "karthik",
  "uppi",
  "shirley",
  "rishi",
]);

/** Safely maps both current ENE crew IDs and legacy animal IDs to a valid CharacterId. */
export function normalizeCharacterId(value: unknown): CharacterId {
  if (typeof value === "string") {
    if (VALID_CHARACTER_IDS.has(value)) return value as CharacterId;
    if (value in LEGACY_CHARACTER_ID_MAP) return LEGACY_CHARACTER_ID_MAP[value];
  }
  return DEFAULT_CHARACTER_ID;
}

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
  voiceJoined?: boolean;
  voiceMuted?: boolean;
  voiceSpeaking?: boolean;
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

// ------------------------------------------------------------------
// Phase 3: Mission Framework & Cooperative Mini-Games
// ------------------------------------------------------------------
export type MissionId =
  | "kitchen_impossible_dinner"
  | "bedroom_phantom_photo"
  | "garden_living_drawings";

export type MissionStatus = "idle" | "briefing" | "active" | "success" | "failed";

export type MissionRole =
  | "recipe_reader"
  | "ingredient_collector"
  | "detective"
  | "artist"
  | "guesser"
  | "solo_all";

export interface MissionIngredient {
  id: string;
  label: string;
  symbol: string;
  color: string;
}

export interface CookingStep {
  id: string;
  clue: string;
  ingredientId: string;
}

export interface CookingVariant {
  id: string;
  title: string;
  twistAtStep: number;
  twistMessage: string;
  ingredients: MissionIngredient[];
  steps: CookingStep[];
}

export interface MemoryHotspot {
  id: string;
  label: string;
  x: number; // normalized 0..100 inside photo frame
  y: number; // normalized 0..100 inside photo frame
  radius: number;
  changeKind: "missing" | "color" | "moved" | "swapped";
  hint: string;
}

export interface MemoryVariant {
  id: string;
  title: string;
  observeSeconds: number;
  hotspots: MemoryHotspot[];
}

export interface DrawingPromptItem {
  id: string;
  prompt: string;
  aliases: string[];
  hint: string;
  propType: "cat_chef" | "elephant_umbrella" | "monkey_bike" | "dancing_uncle" | "dino_tea" | "penguin_skate";
}

export interface ShadowRoundItem {
  id: string;
  silhouette: "elephant_umbrella" | "cat_chef" | "monkey_bike" | "dino_tea";
  options: string[];
  correctAnswer: string;
  propType: DrawingPromptItem["propType"];
}

export interface DrawingVariant {
  id: string;
  title: string;
  rounds: DrawingPromptItem[];
  shadowRounds: ShadowRoundItem[];
}

export interface MissionDefinition {
  id: MissionId;
  roomId: VillaRoomId;
  title: string;
  subtitle: string;
  description: string;
  instructions: string[];
  durationSeconds: number;
  clueRewardId: string;
  clueRewardTitle: string;
  clueRewardDescription: string;
  roleLabels: Record<string, string>;
}

export interface MissionStateSnapshot {
  missionId: MissionId;
  roomId: VillaRoomId;
  status: MissionStatus;
  variantId: string;
  mode: "default" | "alt";
  phaseDetail: string; // e.g. "observe" | "spot" for bedroom
  observeSecondsLeft: number;
  timerSeconds: number;
  progress: number;
  maxProgress: number;
  roles: Record<string, MissionRole>; // sessionId -> role
  assignedPlayers: string[]; // sessionIds
  clueReward: string;
  funnyEventText: string;
  foundIds: string[]; // found hotspots / completed steps / guessed rounds
  twistTriggered: boolean;
  twistText: string;
  currentStepIndex: number;
  mistakes: number;
  contributions: Record<string, number>;
}

export interface MissionBriefingMessage {
  missionId: MissionId;
}

export interface MissionStartMessage {
  missionId: MissionId;
  mode?: "default" | "alt";
}

export interface MissionActionMessage {
  missionId: MissionId;
  actionType:
    | "pick_ingredient"
    | "ready_to_spot"
    | "spot_difference"
    | "submit_guess"
    | "shadow_answer"
    | "skip_prompt";
  value: string;
}

export interface DrawStrokePayload {
  points: Array<{ x: number; y: number }>; // normalized 0..1
  color: string;
  size: number;
  isClear?: boolean;
  isUndo?: boolean;
}

export interface MissionDrawStrokeMessage {
  missionId: MissionId;
  stroke: DrawStrokePayload;
}

export interface MissionEventPayload {
  missionId: MissionId;
  roomId: VillaRoomId;
  kind: "funny" | "correct" | "twist" | "clue" | "complete" | "failed";
  text: string;
  actorName?: string;
}

export interface GardenLivingProp {
  id: string;
  propType: DrawingPromptItem["propType"];
  label: string;
  x: number;
  y: number;
}

// ------------------------------------------------------------------
// Phase 4: Story Episode 1 ("The Seventh Guest"), Surprise Events & Finale
// ------------------------------------------------------------------
export type SurpriseEventId =
  | "power_outage"
  | "mystery_phone"
  | "robot_visitor"
  | "random_dance"
  | "silly_transform";

export interface SurpriseEventSnapshot {
  id: SurpriseEventId;
  title: string;
  message: string;
  symbol: string;
  endsAt: number;
}

export type KeySymbol = "moon" | "star" | "diamond" | "flower" | "lightning" | "sun";

export type EndingChoice = "take_treasure" | "open_tomorrow";

export type AchievementId =
  | "master_chef"
  | "detective"
  | "artist"
  | "team_hero"
  | "laughing_legend"
  | "explorer"
  | "best_communicator";

export interface AchievementAward {
  id: AchievementId;
  title: string;
  symbol: string;
  description: string;
  winnerSessionId: string;
  winnerName: string;
}

export type EpisodeStage =
  | "lobby"
  | "intro"
  | "exploring"
  | "finale_intro"
  | "finale_keys"
  | "final_vote"
  | "final_results";

export interface KeyStationSnapshot {
  index: number;
  ownerSessionId: string;
  ownerName: string;
  activated: boolean;
  selectedSymbol: KeySymbol | "";
}

export interface FinaleStateSnapshot {
  stage: "idle" | "chest_reveal" | "six_keys" | "vote" | "results";
  timerSeconds: number;
  stations: KeyStationSnapshot[];
  feedbackText: string;
  mistakes: number;
  votes: Record<string, EndingChoice>;
  winningEnding: EndingChoice | "";
  achievements: AchievementAward[];
  completedAt: number;
}

export interface CrossTeamClueInfo {
  clueId: string;
  sourceMissionId: MissionId;
  title: string;
  summary: string;
  targetMissionId: MissionId;
  crossTeamHint: string;
}

export interface PlayerActivityStats {
  sessionId: string;
  displayName: string;
  roomsVisited: string[];
  chatCount: number;
  emoteCount: number;
  laughCount: number;
  kitchenScore: number;
  bedroomScore: number;
  gardenScore: number;
  finaleScore: number;
}

// ------------------------------------------------------------------
// Phase 5: Persistence, Player History & Post-Session Feedback
// ------------------------------------------------------------------
export interface PlayerPreferences {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  volume: number;
}

export interface PersistentAchievementRecord {
  achievementType: AchievementId;
  sessionId: string;
  unlockedAt: string;
}

export interface SessionHistorySummary {
  sessionId: string;
  episodeId: string;
  roomCode: string;
  endingChoice: EndingChoice | null;
  status: string;
  startedAt: string;
  completedAt: string | null;
  cluesUnlocked: number;
  playerNames: string[];
}

export interface PlayerHistoryResponse {
  mode: "supabase" | "local";
  playerId: string;
  achievements: PersistentAchievementRecord[];
  sessions: SessionHistorySummary[];
}

export interface SessionFeedbackSubmission {
  sessionId?: string;
  playerId: string;
  favouriteActivity: string;
  mostBoringActivity: string;
  everyoneInvolved: string;
  easyToUnderstand: string;
  wouldPlayAgain: string;
  suggestions: string;
}

// ------------------------------------------------------------------
// Phase 7: Safety Reports & Moderation
// ------------------------------------------------------------------
export interface PlayerReportSubmission {
  reporterId: string;
  reportedPlayerId: string;
  reportedName: string;
  roomCode?: string;
  reason: string;
  details?: string;
}

// ------------------------------------------------------------------
// Die-Cut ENE Reaction Sticker System
// ------------------------------------------------------------------
export type StickerId =
  | "em_chestunnam"
  | "evaru_nuvvu"
  | "cool_ra"
  | "ayyoo"
  | "navvu_osthundi"
  | "chill_ra"
  | "serious_ga"
  | "hello_cheppandi"
  | "life_moments"
  | "hyderabad_feel"
  | "good_vibes"
  | "malli_kaluddam";

export interface StickerDefinition {
  id: StickerId;
  caption: string;
  mood: string;
  bgColor: string;
  accentColor: string;
  tiltDeg: number;
}

export interface StickerBroadcastPayload {
  id: string;
  sessionId: string;
  playerId: string;
  playerName: string;
  stickerId: StickerId;
  timestamp: number;
}

export const STICKER_DEFINITIONS: StickerDefinition[] = [
  { id: "em_chestunnam", caption: "Em chestunnam ra...?", mood: "confused", bgColor: "#FCE5B6", accentColor: "#DF6442", tiltDeg: -3 },
  { id: "evaru_nuvvu", caption: "Evaru nuvvu?", mood: "curious", bgColor: "#DDECF6", accentColor: "#3D6C9B", tiltDeg: 3 },
  { id: "cool_ra", caption: "Cool ra...", mood: "swagger", bgColor: "#D8EFEA", accentColor: "#266D69", tiltDeg: -2 },
  { id: "ayyoo", caption: "Ayyoo...", mood: "dramatic", bgColor: "#F9D6D2", accentColor: "#B33D32", tiltDeg: 4 },
  { id: "navvu_osthundi", caption: "Navvu osthundi ra...", mood: "laughing", bgColor: "#FFF0B8", accentColor: "#C77D16", tiltDeg: -3 },
  { id: "chill_ra", caption: "Chill ra...", mood: "relaxed", bgColor: "#DFF2DF", accentColor: "#397D54", tiltDeg: 2 },
  { id: "serious_ga", caption: "Serious ga cheptunna...", mood: "intense", bgColor: "#E4DDF2", accentColor: "#4F3B78", tiltDeg: -2 },
  { id: "hello_cheppandi", caption: "Hello... cheppandi...", mood: "phone", bgColor: "#FDE2CC", accentColor: "#B85928", tiltDeg: 3 },
  { id: "life_moments", caption: "Life lo ilanti moments kavali...", mood: "wholesome", bgColor: "#FCE0E8", accentColor: "#B34B6B", tiltDeg: -2 },
  { id: "hyderabad_feel", caption: "Hyderabad feel", mood: "sunset", bgColor: "#FFD7A8", accentColor: "#9E462D", tiltDeg: 2 },
  { id: "good_vibes", caption: "Good vibes!", mood: "celebrate", bgColor: "#DDF6E7", accentColor: "#2B7A54", tiltDeg: -3 },
  { id: "malli_kaluddam", caption: "Malli Kaluddam...", mood: "farewell", bgColor: "#E8E2F4", accentColor: "#504473", tiltDeg: 2 },
];

export const STICKER_BY_ID: Record<StickerId, StickerDefinition> = STICKER_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<StickerId, StickerDefinition>
);

export function isValidStickerId(value: unknown): value is StickerId {
  return typeof value === "string" && value in STICKER_BY_ID;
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
